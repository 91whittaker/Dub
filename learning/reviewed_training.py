"""Operator-only correction-to-checkpoint run. Never accepts audio or promotes a model."""
import argparse
import json
import math
from pathlib import Path

from checkpoint_store import from_environment, json_bytes, sha, valid_name, HEX, NAME
from selective_ranker import baseline, calibrate, evaluate
from train_ranker import load, train

METERS = {"2/4","3/4","4/4","5/4","6/4","7/4","3/8","5/8","6/8","7/8","9/8","12/8"}

def read_corrections(path, head, schema):
    raw = Path(path).read_bytes()
    if not raw or len(raw) > 8_000_000:
        raise ValueError("invalid correction manifest size")
    records = []
    for line in raw.splitlines():
        x = json.loads(line)
        expected = {"recording_id","group","schema","head","opt_in",
                    "review_receipt","verification_source","reference","candidates","baseline_index"}
        if set(x) != expected or x["head"] != head or x["schema"] != schema or x["opt_in"] is not True:
            raise ValueError("invalid correction schema or absent opt-in")
        valid_name(x["recording_id"], HEX)
        valid_name(x["group"], HEX)
        valid_name(x["review_receipt"], HEX)
        if x["verification_source"] not in ("human_review", "licensed_annotation"):
            raise ValueError("independent verification required")
        def check_label(y):
            good = (type(y) in (int,float) and math.isfinite(y) and 20 <= y <= 400) if head == "bpm" else (isinstance(y,str) and y in METERS)
            if not good: raise ValueError("invalid meter or BPM")
        ref = x["reference"]
        check_label(ref)
        if not isinstance(x["candidates"], list) or not 2 <= len(x["candidates"]) <= 64:
            raise ValueError("invalid candidate list")
        out = []
        labels = set()
        for c in x["candidates"]:
            if set(c) != {"label","features"}: raise ValueError("unexpected candidate field")
            label = c["label"]
            check_label(label)
            if label in labels: raise ValueError("duplicate candidate")
            labels.add(label)
            f = c["features"]
            if not isinstance(f,list) or not 1 <= len(f) <= 512 or any(type(v) not in (int,float) or not math.isfinite(v) or abs(v)>1e9 for v in f):
                raise ValueError("invalid features")
            out.append(dict(features=f, correct=(abs(label-ref) <= .04*ref if head=="bpm" else label==ref)))
        if not any(c["correct"] for c in out) or all(c["correct"] for c in out):
            raise ValueError("correction needs both a supported candidate and a rival")
        row = dict(recording_id=x["recording_id"],group=x["group"],permitted=True,
                   candidates=out,baseline_index=x["baseline_index"])
        baseline(row)
        records.append(row)
    return records, sha(raw)

def predict_report(artifact, head, rows):
    return evaluate(artifact["model"],rows,artifact["gate"])

def run(replay, corrections, calibration, validation, head, schema, previous=None):
    old, rh = load(replay)
    new, ch = read_corrections(corrections, head, schema)
    cal, ah = load(calibration)
    val, vh = load(validation)
    for rows in (old,new,cal,val):
        if not rows: raise ValueError("empty replay, corrections, calibration or validation")
        for row in rows: baseline(row)
    for key, splits in (("recording_id",(old,new,cal,val)),("group",(old+new,cal,val))):
        seen = set()
        for rows in splits:
            ids = {row[key] for row in rows}
            if seen & ids or (key=="recording_id" and len(ids)!=len(rows)):
                raise ValueError("duplicate or split leakage: "+key)
            seen |= ids
    widths = {len(c["features"]) for rows in (old,new,cal,val) for row in rows for c in row["candidates"]}
    if len(widths) != 1 or not 1 <= next(iter(widths)) <= 512:
        raise ValueError("feature dimensions differ across splits")
    model = train(old+new)
    gate = calibrate(model,cal)
    metrics = evaluate(model,val,gate)
    old_weights = train(old)["weights"]
    return dict(head=head,schema=schema,model=model,gate=gate,replay_of=previous,
                manifest=dict(replay=rh,corrections=ch,calibration=ah,validation=vh),
                rows=dict(replay=len(old),corrections=len(new),calibration=len(cal),validation=len(val)),
                changed_weights=sum(a!=b for a,b in zip(model["weights"],old_weights)),
                validation=metrics, development_pass=gate is not None and metrics["fixes"]>0 and metrics["regressions"]==0 and metrics["challenger"]["wrong"]<=metrics["baseline"]["wrong"],
                production_approved=False)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--validate",required=True)
    p.add_argument("--head",choices=("bpm","meter"),required=True)
    p.add_argument("--schema",required=True)
    p.add_argument("--replay")
    p.add_argument("--corrections")
    p.add_argument("--calibration")
    p.add_argument("--previous-checkpoint")
    p.add_argument("--output")
    p.add_argument("--verify")
    p.add_argument("--save-r2",action="store_true")
    a=p.parse_args()
    valid_name(a.schema, NAME)
    if a.verify:
        if a.save_r2: p.error("cannot save during verification")
        blob=Path(a.verify).read_bytes()
        artifact=json.loads(blob)
        rows,vh=load(a.validate)
        if (artifact["head"]!=a.head or artifact["schema"]!=a.schema or artifact["production_approved"] is not False or
            vh!=artifact["manifest"]["validation"] or predict_report(artifact,a.head,rows)!=artifact["validation"]):
            raise ValueError("checkpoint did not reproduce validation")
        print(json.dumps(dict(verified=True,sha256=sha(blob),validation=artifact["validation"])))
        return
    if not all((a.replay,a.corrections,a.calibration,a.output)): p.error("training requires replay, corrections, calibration and output")
    if a.previous_checkpoint: valid_name(a.previous_checkpoint,HEX)
    artifact=run(a.replay,a.corrections,a.calibration,a.validate,a.head,a.schema,a.previous_checkpoint)
    blob=json_bytes(artifact)
    with Path(a.output).open("xb") as out: out.write(blob)
    if a.save_r2:
        store=from_environment()
        family="reviewed-"+a.head
        record=store.save_experimental(blob,family,"v1","json",schema=a.schema,
            dataset_sha256=sha(json_bytes(artifact["manifest"])),replay_of=a.previous_checkpoint,
            validation_sha256=artifact["manifest"]["validation"])
        if store.load_experimental(family,"v1",record["sha256"],"json")!=blob:
            raise ValueError("private checkpoint did not round trip")
    print(json.dumps(dict(sha256=sha(blob),rows=artifact["rows"],changed_weights=artifact["changed_weights"],
                          development_pass=artifact["development_pass"],validation=artifact["validation"],saved_to_r2=a.save_r2)))

if __name__=="__main__": main()
