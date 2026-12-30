"""Opt-in fixed native VST3 offline QA fixture; never executes a browser insert."""
from __future__ import annotations
import asyncio
import base64
import hashlib
import json
import math
import os
from pathlib import Path
import re
import struct
import subprocess
import tempfile
import time
from collections import deque
from urllib.parse import urlsplit
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse

PREFIX="/mix-stage/api/vst3-test"
RUNTIME=Path(__file__).resolve().parent.parent/"tools/vst3-pilot/runtime"
HOST=RUNTIME/"dub-vst3-player"
FIXTURE=RUNTIME/"Dub QA.vst3"
FIXTURE_SO=FIXTURE/"Contents/x86_64-linux/Dub QA.so"
DYNAMICS=RUNTIME/"Dub Dynamics.vst3"
DYNAMICS_SO=DYNAMICS/"Contents/x86_64-linux/Dub Dynamics.so"
DYNAMICS_HASH="591268928469ac0d9ec8dc843a7ed50fbf2beb17967a3a86e15ed3e81af80eac"
FRAMES=24000
RATE=48000

def policy(req: Request):
    """Default off. Local stays loopback-only; hosted requires exact explicit HTTPS origin."""
    setting=os.getenv("DUB_VST3_TEST_PILOT","")
    if setting in {"1","local"}:
        if req.client and req.client.host in {"127.0.0.1","::1"} and req.url.hostname in {"127.0.0.1","localhost","::1"}:
            return "local",str(req.base_url).rstrip("/")
    elif setting=="hosted":
        configured=os.getenv("DUB_VST3_TEST_ORIGIN","")
        try:
            u=urlsplit(configured)
            if (u.scheme=="https" and u.hostname and not u.username and not u.password
                and not u.path and not u.query and not u.fragment
                and configured=="https://"+u.netloc and req.headers.get("host","").lower()==u.netloc.lower()):
                return "hosted",configured
        except ValueError:pass
    return None,None

def response(value):
    return JSONResponse(value,headers={"Cache-Control":"private, no-store"})

def hashes():
    manifest=RUNTIME/"manifest.json"
    if not manifest.is_file() or manifest.stat().st_size>1024:raise ValueError("Native artifact manifest unavailable.")
    data=json.loads(manifest.read_text())
    if not isinstance(data,dict) or set(data)!={"version","host","fixture"} or data["version"]!=1:
        raise ValueError("Unexpected native artifact manifest.")
    expected={HOST:data["host"],FIXTURE_SO:data["fixture"]}
    for path,digest in expected.items():
        if not isinstance(digest,str) or not re.fullmatch(r"[0-9a-f]{64}",digest) or not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest()!=digest:
            raise ValueError("Pinned native VST3 artifact unavailable or changed.")
    return expected

def wav_header(n=FRAMES):
    return b"RIFF"+struct.pack("<I",36+n*8)+b"WAVEfmt "+struct.pack("<IHHIIHH",16,3,2,RATE,RATE*8,8,32)+b"data"+struct.pack("<I",n*8)

def synthetic():
    return struct.pack("<"+"f"*(FRAMES*2),*(v for i in range(FRAMES) for v in (.25*math.sin(2*math.pi*1000*i/RATE),.1*math.sin(2*math.pi*1000*i/RATE))))

def run_native(mode):
    pinned=hashes()
    # Exact fixed commands and paths. No request audio or binary, no persisted output.
    with tempfile.TemporaryDirectory(prefix="dub-vst3-probe-") as work:
        env={"PATH":"/usr/bin:/bin","LANG":"C","LC_ALL":"C","HOME":work}
        def invoke(action,plugin,*args):
            result=subprocess.run([str(HOST),action,str(plugin),*map(str,args)],cwd=work,env=env,
                                  capture_output=True,timeout=4,check=True,text=True)
            return result.stdout
        if "0  Dub QA half-gain  [Audio Module Class]" not in invoke("list",FIXTURE).splitlines():
            raise ValueError("Unexpected native audio factory.")
        raw=synthetic()
        src=Path(work)/"fixed-input.wav";src.write_bytes(wav_header()+raw)
        dst=Path(work)/"native-output.wav"
        out=invoke("render",FIXTURE,src,dst,0)
        if f"Wrote {FRAMES} frames at {RATE} Hz." not in out or dst.stat().st_size!=44+FRAMES*8:
            raise ValueError("Unexpected native render length.")
        rendered=dst.read_bytes()
        if rendered[:44]!=wav_header():raise ValueError("Unexpected native WAV format.")
        input_samples=struct.unpack("<"+"f"*(FRAMES*2),raw)
        output_samples=struct.unpack("<"+"f"*(FRAMES*2),rendered[44:])
        err=max(abs(b-a*.5) for a,b in zip(input_samples,output_samples))
        peaks=[max(abs(x) for x in output_samples[c::2]) for c in (0,1)]
        if not all(math.isfinite(x) for x in output_samples) or err>1e-7:raise ValueError("Native fixed gain did not match reference.")
        reports=[{"factory":"Dub QA half-gain","classIndex":0,"sampleRate":RATE,"frames":FRAMES,
                  "inputPeak":[max(abs(x) for x in input_samples[c::2]) for c in (0,1)],"outputPeak":peaks,
                  "expectedPeak":[.125,.05],"sampleMaxError":err,"binarySha256":pinned[FIXTURE_SO]}]
        # Optional richer previously pinned first-party plugin available only in local mode.
        if mode=="local" and os.getenv("DUB_VST3_LOCAL_DYNAMICS")=="1":
            if not DYNAMICS_SO.is_file() or hashlib.sha256(DYNAMICS_SO.read_bytes()).hexdigest()!=DYNAMICS_HASH:raise ValueError("Local Dynamics binary unavailable.")
            if "0  Dub Dynamics  [Audio Module Class]" not in invoke("list",DYNAMICS).splitlines():raise ValueError("Unexpected local Dynamics factory.")
            stdout=invoke("probe",DYNAMICS)
            m=re.search(r"Audio processing completed at 48 kHz\. Peak L/R ([0-9.]+) / ([0-9.]+)",stdout)
            if not m:raise ValueError("Local Dynamics result unavailable.")
            measured=[float(v) for v in m.groups()]
            if any(abs(a-b)>2e-5 for a,b in zip(measured,[.276844,.110737])):raise ValueError("Local Dynamics reference mismatch.")
            reports.append({"factory":"Dub Dynamics","classIndex":0,"sampleRate":RATE,"frames":FRAMES,
                             "inputPeak":[.25,.1],"outputPeak":measured,"expectedPeak":[.276844,.110737],"binarySha256":DYNAMICS_HASH})
        return {"engine":"Native Linux x86-64 VST3 factory; offline test only","mode":mode,"hostSha256":pinned[HOST],
                "status":"passed","reports":reports,"audioWavBase64":base64.b64encode(rendered).decode("ascii")}

def mount_vst3_pilot(app: FastAPI):
    lock=asyncio.Lock();recent=deque()
    @app.get(PREFIX+"/state",include_in_schema=False)
    async def state(req:Request):
        mode,_=policy(req)
        return response({"available":mode is not None,"mode":mode})
    @app.post(PREFIX+"/run",include_in_schema=False)
    async def run(req:Request):
        mode,origin=policy(req)
        if not mode:raise HTTPException(404,"VST3 tester is disabled.")
        if req.headers.get("origin")!=origin or req.headers.get("x-dub-vst3-test")!="1":
            raise HTTPException(403,"Same-origin explicit test required.")
        if req.headers.get("content-length","0")!="0" or req.headers.get("transfer-encoding"):
            raise HTTPException(415,"This fixed synthetic test does not accept uploaded audio or files.")
        try:
            async with asyncio.timeout(.5):
                async for chunk in req.stream():
                    if chunk:raise HTTPException(415,"This fixed synthetic test does not accept uploaded audio or files.")
        except TimeoutError:raise HTTPException(408,"Empty test request timed out.") from None
        if lock.locked():raise HTTPException(429,"A test is already running.")
        now=time.monotonic()
        while recent and now-recent[0]>=60:recent.popleft()
        if len(recent)>=3:raise HTTPException(429,"Three tests per minute. Try again later.")
        recent.append(now)
        async with lock:
            task=asyncio.create_task(asyncio.to_thread(run_native,mode))
            try:value=await asyncio.shield(task)
            except asyncio.CancelledError:
                # Do not free the sole permit while the bounded native job still runs.
                try:await task
                except Exception:pass
                raise
            except (OSError,ValueError,struct.error,subprocess.SubprocessError):
                raise HTTPException(503,"Pinned native VST3 test failed or is unavailable. No browser effect was inserted.") from None
        return response(value)
