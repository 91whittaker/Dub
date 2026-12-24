"""Decode and convert a bounded user-uploaded media file, without network inputs."""
import asyncio
import json
import math
import os
import shutil
import subprocess
import tempfile
import threading
from pathlib import Path

from fastapi import HTTPException, Request
from starlette.background import BackgroundTask
from starlette.concurrency import run_in_threadpool
from fastapi.responses import FileResponse, JSONResponse

from .frequency import analyze_source
from .beat_bars import estimate as estimate_bars
from .tempo import detect_bpm_readings

BYTE_CAP = 25 * 1024**2
TIME_CAP = 300
GATE = threading.BoundedSemaphore(1)
DEMUX = "wav,mp3,flac,mov,aac,aiff,ogg,matroska,webm"
INPUT = ["-protocol_whitelist", "file", "-format_whitelist", DEMUX]

PROBE_PACKET_CAP = 150_000
INVALID_MEDIA = "Choose a supported, playable audio or video file."


def _finite_number(value):
    try:
        n = float(value)
    except (TypeError, ValueError):
        return None
    return n if math.isfinite(n) else None


def _webm_packet_duration(path, media_indexes):
    """Bounded fallback for streaming WebM that has no container duration."""
    if not media_indexes:
        raise HTTPException(422, INVALID_MEDIA)
    args = [
        "ffprobe", "-v", "error", *INPUT, "-read_intervals",
        f"%+#{PROBE_PACKET_CAP + 1}", "-show_packets", "-show_entries",
        "packet=stream_index,pts_time,dts_time,duration_time",
        "-of", "compact=p=0:nk=0", str(path),
    ]
    try:
        result = subprocess.run(args, capture_output=True, check=True, timeout=8)
    except (subprocess.SubprocessError, OSError):
        raise HTTPException(422, INVALID_MEDIA) from None
    first, last, count = math.inf, -math.inf, 0
    for line in result.stdout.decode("ascii", errors="replace").splitlines():
        if not line.startswith("stream_index="):
            continue
        count += 1
        if count > PROBE_PACKET_CAP:
            raise HTTPException(422, "Dub couldn’t measure this file within its analysis limits.")
        packet = dict(field.split("=", 1) for field in line.split("|") if "=" in field)
        if packet.get("stream_index") not in media_indexes:
            continue
        ts = _finite_number(packet.get("pts_time"))
        if ts is None:
            ts = _finite_number(packet.get("dts_time"))
        if ts is None:
            continue
        duration = _finite_number(packet.get("duration_time")) or 0
        first, last = min(first, ts), max(last, ts + max(0, duration))
        if last - first > TIME_CAP:
            raise HTTPException(413, "Files must be five minutes or shorter.")
    if not math.isfinite(last - first) or last <= first:
        raise HTTPException(422, "Dub couldn’t read this file’s duration.")
    return last - first


def probe(path):
    args = ["ffprobe", "-v", "error", *INPUT, "-show_entries",
            "format=format_name,duration:stream=index,codec_type,width,height:stream_disposition=attached_pic",
            "-of", "json", str(path)]
    try:
        r = subprocess.run(args, capture_output=True, check=True, timeout=8)
        data = json.loads(r.stdout)
        info = data.get("format") or {}
        streams = data["streams"]
    except (ValueError, KeyError, subprocess.SubprocessError, OSError):
        raise HTTPException(422, INVALID_MEDIA) from None
    video = [s for s in streams if s.get("codec_type") == "video" and
             not s.get("disposition", {}).get("attached_pic")]
    if any(s.get("width", 0) > 4096 or s.get("height", 0) > 4096 for s in video):
        raise HTTPException(422, "Video up to 4K is supported.")
    audio = [s for s in streams if s.get("codec_type") == "audio"]
    value = info.get("duration")
    raw = _finite_number(value)
    if raw is None and value in (None, "", "N/A") and "webm" in info.get("format_name", "").split(","):
        raw = _webm_packet_duration(path, {str(s["index"]) for s in audio + video if "index" in s})
    if raw is None or raw <= 0:
        raise HTTPException(422, "Dub couldn’t read this file’s duration.")
    if raw > TIME_CAP:
        raise HTTPException(413, "Files must be five minutes or shorter.")
    return raw, bool(audio), bool(video)

def ffmpeg(args, timeout):
    try:
        subprocess.run(["ffmpeg","-hide_banner","-v","error","-nostdin","-y",
                        "-threads","1", "-filter_threads","1", *args],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        raise HTTPException(422, "This file took too long to process. Try a shorter clip.") from None
    except (subprocess.CalledProcessError, OSError):
        raise HTTPException(422, "Dub couldn’t process this file.") from None

def analyze_path(src, duration, has_audio, preview=False):
    if not has_audio:
        raise HTTPException(422, "This file has no audio track to analyze.")
    wav = src.parent / "analysis.wav"
    start = min(30, max(0, (duration-60)/2))
    ffmpeg([*INPUT,"-ss",str(start),"-i",str(src),"-t","60","-map","0:a:0",
            "-vn","-ac","1","-ar","48000","-map_metadata","-1","-c:a","pcm_s16le",str(wav)], 14)
    seconds = min(60,max(0,duration-start))
    stock, consensus = detect_bpm_readings(wav, seconds)
    tempos = stock or (None, None, None)
    try:
        bands = analyze_source(wav, seconds, tempos)
    except Exception:
        bands = None
    try:
        beats_per_bar = estimate_bars(wav, tempos)
    except Exception:
        beats_per_bar = None
    result = dict(zip(("bpm","alternate_bpm","bar_bpm"),stock or (consensus, None, None)),
                  frequency_analysis=bands, beats_per_bar=beats_per_bar)
    if preview:
        from .meter_preview import analyze
        result["experimental_preview"] = analyze(wav, tempos[0], beats_per_bar)
        result["analysis_revision"] = os.environ.get("RENDER_GIT_COMMIT", "")
    return result

def analyze_v2_path(src, duration, has_audio):
    if not has_audio:
        raise HTTPException(422, "This file has no audio track to analyze.")
    from scipy.io.wavfile import read
    from .joint_v2_preview import predict
    wav = src.parent / "joint-v2.wav"
    start = min(30, max(0, (duration-60)/2))
    ffmpeg([*INPUT,"-ss",str(start),"-i",str(src),"-t","60","-map","0:a:0",
            "-vn","-ac","1","-ar","8000","-map_metadata","-1","-c:a","pcm_s16le",str(wav)], 14)
    rate, samples = read(wav)
    if rate != 8000:
        raise HTTPException(422, "Could not normalize this clip.")
    try:
        result = predict(samples)
    except Exception:
        raise HTTPException(503, "The experimental model is not available. Standard Dub is still available.") from None
    return dict(result, model="dub-joint-v2-experimental")


def analyze_golden_path(src, duration, has_audio):
    if not has_audio:
        raise HTTPException(422, "This file has no audio track to analyze.")
    from scipy.io.wavfile import read
    from .golden_tempo_preview import predict
    wav = src.parent / "golden.wav"
    ffmpeg([*INPUT, "-i", str(src), "-t", "24", "-map", "0:a:0", "-vn",
            "-ac", "1", "-ar", "8000", "-map_metadata", "-1", "-c:a", "pcm_s16le", str(wav)], 14)
    rate, samples = read(wav)
    if rate != 8000:
        raise HTTPException(422, "Could not normalize this clip.")
    bpm = predict(samples)
    # Retain the exact historical v2 preprocessing and model for meter only.
    try:
        meter = analyze_v2_path(src, duration, has_audio).get("meter")
    except HTTPException:
        meter = None
    return {"bpm": bpm, "meter": meter, "model": "dub-golden-tempo-preview",
            "tempo_model": "golden-69-groove-v1", "meter_model": "dub-joint-v2-experimental",
            "beat_timestamps": None, "downbeat_timestamps": None}


def analyze_anchor_r7_path(src, duration, has_audio):
    if not has_audio:
        raise HTTPException(422, "This file has no audio track to analyze.")
    from scipy.io.wavfile import read
    from .anchor_r7 import predict
    wav = src.parent / "anchor-r7.wav"
    ffmpeg([*INPUT,"-i",str(src),"-t","24","-map","0:a:0",
            "-vn","-ac","1","-ar","8000","-map_metadata","-1","-c:a","pcm_s16le",str(wav)], 14)
    rate, samples = read(wav)
    if rate != 8000:
        raise HTTPException(422, "Could not normalize this clip.")
    return predict(samples)


def convert_path(src, out, fmt, quality, has_audio, has_video):
    from .main import convert_audio
    if fmt == "mp4":
        if not has_video:
            raise HTTPException(422, "MP4 video needs a file with a video track. Choose M4A for audio-only MP4.")
        height = 1080 if quality == "best" else int(quality)
        ffmpeg([*INPUT,"-i",str(src),"-t",str(TIME_CAP),"-map","0:V:0","-map","0:a:0?",
                "-map_metadata","-1","-vf",f"scale=-2:min({height}\\,trunc(ih/2)*2)",
                "-c:v","libx264","-threads","1","-preset","ultrafast","-pix_fmt","yuv420p",
                "-c:a","aac","-movflags","+faststart",str(out)], 75)
    else:
        if not has_audio:
            raise HTTPException(422, "This file has no audio track to convert.")
        try:
            convert_audio(src,out,fmt,quality,{},local_options=INPUT,local_limit=TIME_CAP)
        except RuntimeError:
            raise HTTPException(422, "Dub couldn’t convert this file. Try another format or a shorter clip.") from None
    if not out.is_file() or not out.stat().st_size:
        raise HTTPException(422, "No output file was produced.")

async def execute(request: Request, operation: str, fmt: str = "", quality: str = "", filename: str = ""):
    from .main import MEDIA_TYPES, QUALITIES, WORK_DIR, check_rate, safe_name
    if request.headers.get("content-type") != "application/octet-stream":
        raise HTTPException(415, "Choose a file in Dub before submitting.")
    try:
        length = int(request.headers.get("content-length","0"))
    except ValueError:
        raise HTTPException(400,"Invalid file size.") from None
    if length < 0 or length > BYTE_CAP:
        raise HTTPException(413,"Choose a file under 25 MB.")
    if operation == "convert" and quality not in QUALITIES.get(fmt, set()):
        raise HTTPException(400,"Choose a supported output format and quality.")
    check_rate(request,"local_files",12)
    if not GATE.acquire(blocking=False):
        raise HTTPException(503,"Dub is processing another file. Try again shortly.")
    folder = None
    handoff = False
    try:
        root = WORK_DIR / "file-uploads"
        root.mkdir(mode=0o700, exist_ok=True)
        folder = Path(tempfile.mkdtemp(prefix="dub-upload-",dir=root))
        src = folder/"source"
        total = 0
        try:
            async with asyncio.timeout(35):
                with src.open("wb") as f:
                    async for chunk in request.stream():
                        total += len(chunk)
                        if total > BYTE_CAP:
                            raise HTTPException(413,"Choose a file under 25 MB.")
                        f.write(chunk)
        except TimeoutError:
            raise HTTPException(408,"Upload took too long. Try a smaller file.") from None
        if not total:
            raise HTTPException(400,"Choose a nonempty file.")
        d,a,v = await run_in_threadpool(probe,src)
        if operation == "bpm" and request.query_params.get("preview") == "anchor-r7":
            result = await run_in_threadpool(analyze_anchor_r7_path,src,d,a)
            return JSONResponse(result, headers={"Cache-Control":"no-store"})
        if operation == "bpm" and request.query_params.get("preview") == "golden":
            result = await run_in_threadpool(analyze_golden_path,src,d,a)
            return JSONResponse(result, headers={"Cache-Control":"no-store"})
        if operation == "bpm" and request.query_params.get("preview") == "joint-v2":
            result = await run_in_threadpool(analyze_v2_path,src,d,a)
            return JSONResponse(result, headers={"Cache-Control":"no-store"})
        if operation == "bpm":
            result = await run_in_threadpool(analyze_path,src,d,a,request.query_params.get("preview") == "meter")
            return JSONResponse(result, headers={"Cache-Control":"no-store"})
        out = folder/f"converted.{fmt}"
        await run_in_threadpool(convert_path,src,out,fmt,quality,a,v)
        src.unlink(missing_ok=True)
        name = safe_name(filename.rsplit(".",1)[0] if filename else "dub")
        # Delete the output immediately after the response body has been delivered.
        response = FileResponse(out,media_type=MEDIA_TYPES[fmt],filename=f"{name}.{fmt}",
                                headers={"Cache-Control":"no-store"},background=BackgroundTask(shutil.rmtree,folder,True))
        handoff = True
        return response
    finally:
        GATE.release()
        if folder is not None and not handoff:
            shutil.rmtree(folder,ignore_errors=True)
