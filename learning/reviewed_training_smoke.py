import hashlib,json, pathlib, subprocess, sys
from reviewed_training import run,read_corrections
import os, tempfile
worker = str(pathlib.Path(__file__).resolve().with_name('reviewed_training.py'))
workdir = tempfile.TemporaryDirectory()
os.chdir(workdir.name)
def h(x): return hashlib.sha256(x.encode()).hexdigest()
def dump(p,rows): pathlib.Path(p).write_text("".join(json.dumps(x)+"\n" for x in rows))
def row(key,n):
    a=[dict(features=[1+i/100, .3],correct=True) for i in range(n)]
    return [dict(recording_id=h(f"{key}/{i}"),group=h(key),permitted=True,baseline_index=0,
                 candidates=[{"features":[-1,.2],"correct":False},c]) for i,c in enumerate(a)]
for split in ("replay","calibration","validation"):
    dump(split+".jsonl",row(split,8))
for head, labels in (("bpm",(100,50)),("meter",("6/8","4/4"))):
    schema=head+"-fixture"
    c=dict(recording_id=h("new"),group=h("new-group"),schema=schema,head=head,opt_in=True,
           review_receipt=h("synthetic-proof"),verification_source="licensed_annotation",
           reference=labels[0],candidates=[dict(label=labels[1],features=[-.9,1.7]),dict(label=labels[0],features=[.8,2.9])],baseline_index=0)
    dump("corrections.jsonl",[c])
    base=[sys.executable,worker,"--schema",schema,"--head",head,"--validate","validation.jsonl"]
    output="fixture."+head+".json"
    subprocess.run(base+["--replay","replay.jsonl","--calibration","calibration.jsonl","--corrections","corrections.jsonl","--output",output],check=True)
    subprocess.run(base+["--verify",output],check=True)
    artifact=json.loads(pathlib.Path(output).read_bytes())
    assert artifact["changed_weights"]>0 and artifact["production_approved"] is False
    tests=((dict(c,opt_in=False),read_corrections),(dict(c,verification_source="self_guess"),read_corrections),(dict(c,audio="forbidden"),read_corrections))
    for bad, f in tests:
        dump("bad.jsonl",[bad])
        try: f("bad.jsonl",head,schema)
        except ValueError: pass
        else: raise AssertionError("bad data accepted")
    dump("bad.jsonl",[dict(c,group=h("validation"))])
    try: run("replay.jsonl","bad.jsonl","calibration.jsonl","validation.jsonl",head,schema)
    except ValueError as e: assert "leakage" in str(e)
    else: raise AssertionError("leakage accepted")
print("Both heads: save/reload, opt-in, rejected self-guess, rejected audio, rejected group leakage passed")
