"""Offline candidate ranker. No upload collection or production activation.
JSONL: one row per recording: recording_id, group, permitted=true,
candidates: [{features: [finite floats], correct: bool}].
Use separate manifests for BPM and meter; feature order fixed by schema.
"""
import argparse, hashlib, json, pathlib
import numpy as np

def load(path):
    raw=pathlib.Path(path).read_bytes()
    rows=[json.loads(l) for l in raw.splitlines() if l.strip()]
    ids=set()
    for r in rows:
        if r.get("permitted") is not True or not r.get("group") or not r.get("recording_id"):
            raise ValueError("missing permission or provenance")
        if r["recording_id"] in ids: raise ValueError("duplicate recording")
        ids.add(r["recording_id"])
        if not r["candidates"]: raise ValueError("empty candidates")
        for c in r["candidates"]:
            if not isinstance(c["correct"],bool): raise ValueError("invalid label")
            if not np.isfinite(np.asarray(c["features"],float)).all(): raise ValueError("invalid features")
    return rows,hashlib.sha256(raw).hexdigest()

def matrix(rows):
    return np.asarray([c["features"] for r in rows for c in r["candidates"]],float)

def train(rows, epochs=300, lr=.03):
    x=matrix(rows)
    mean=x.mean(0); scale=np.maximum(x.std(0),1e-6)
    pairs=[]
    for r in rows:
        pos=[np.asarray(c["features"],float) for c in r["candidates"] if c["correct"]]
        neg=[np.asarray(c["features"],float) for c in r["candidates"] if not c["correct"]]
        if pos and neg:
            pairs.append(np.asarray([(p-n)/scale for p in pos for n in neg]))
    if not pairs: raise ValueError("no labeled positive-negative pairs")
    w=np.zeros(x.shape[1])
    for _ in range(epochs):
        grad=np.mean([(-d/(1+np.exp(np.clip(d@w,-50,50)))[:,None]).mean(0) for d in pairs],axis=0)
        w-=lr*(grad+.01*w)
    return {"weights":w.tolist(),"mean":mean.tolist(),"scale":scale.tolist()}

def predict(model, candidates):
    x=np.asarray([c["features"] for c in candidates],float)
    scores=((x-model["mean"])/model["scale"])@np.asarray(model["weights"])
    return int(np.argmax(scores))

def evaluate(model, rows):
    base=learned=fix=regress=coverage=0
    for r in rows:
        c=r["candidates"]; a=c[0]["correct"]; b=c[predict(model,c)]["correct"]
        base+=a; learned+=b; fix+=not a and b; regress+=a and not b
        coverage+=any(z["correct"] for z in c)
    return dict(n=len(rows),baseline=base,learned=learned,fixes=fix,regressions=regress,oracle=coverage)

def main():
    p=argparse.ArgumentParser()
    p.add_argument("train"); p.add_argument("validation"); p.add_argument("output")
    p.add_argument("--schema",required=True)
    a=p.parse_args()
    tr,th=load(a.train); va,vh=load(a.validation)
    if not tr or not va: raise ValueError("empty split")
    if {r["group"] for r in tr}&{r["group"] for r in va}: raise ValueError("group leakage")
    if {r["recording_id"] for r in tr}&{r["recording_id"] for r in va}: raise ValueError("recording leakage")
    model=train(tr); model.update(schema=a.schema,train_sha256=th,validation_sha256=vh,metrics=evaluate(model,va))
    out=pathlib.Path(a.output)
    with out.open("x") as f: json.dump(model,f,indent=2)
    reloaded=json.loads(out.read_text())
    assert evaluate(reloaded,va)==model["metrics"]
    print(json.dumps(model["metrics"]))
if __name__=="__main__": main()
