"""Offline selective challenger. Explicit baseline_index: null means abstain.
Train, calibrate and evaluate on three disjoint recording/source groups.
No automatic promotion. Run from learning/ with train_ranker.py.
"""
import argparse, json, pathlib
import numpy as np
from train_ranker import load, train

def scores(model, row):
    x=np.asarray([c["features"] for c in row["candidates"]],float)
    s=((x-model["mean"])/model["scale"])@np.asarray(model["weights"])
    if not np.isfinite(s).all(): raise ValueError("nonfinite score")
    order=np.argsort(-s,kind="stable")
    i=int(order[0])
    return i,float(s[i]),float(s[i]-s[order[1]]) if len(order)>1 else 0.

def baseline(row):
    i=row["baseline_index"]
    if i is not None and (type(i) is not int or not 0<=i<len(row["candidates"])):
        raise ValueError("invalid baseline index")
    return i

def choose(model,row,gate):
    b=baseline(row)
    if gate is None: return b
    i,s,m=scores(model,row)
    return i if s>=gate["score"] and m>=gate["margin"] and m>0 else b

def outcome(row,i):
    return "blank" if i is None else ("correct" if row["candidates"][i]["correct"] else "wrong")

def evaluate(model,rows,gate):
    a=dict(correct=0,wrong=0,blank=0); b=a.copy()
    fixes=regressions=changes=0
    for r in rows:
        old=baseline(r); new=choose(model,r,gate)
        x,y=outcome(r,old),outcome(r,new)
        a[x]+=1; b[y]+=1
        changes+=old!=new
        fixes+=x!="correct" and y=="correct"
        regressions+=x=="correct" and y!="correct"
    return dict(baseline=a,challenger=b,fixes=fixes,regressions=regressions,changes=changes)

def calibrate(model,rows):
    vals=[scores(model,r) for r in rows]
    best=None; gain=0
    for s in np.quantile([v[1] for v in vals],np.linspace(0,1,11)):
        for m in np.quantile([v[2] for v in vals],np.linspace(0,1,11)):
            g=dict(score=float(s),margin=float(m))
            e=evaluate(model,rows,g)
            if e["regressions"]==0 and e["challenger"]["wrong"]<=e["baseline"]["wrong"] and e["fixes"]>gain:
                best,gain=g,e["fixes"]
    return best

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for n in ("train","calibration","validation","output"): p.add_argument(n)
    p.add_argument("--schema",required=True)
    a=p.parse_args()
    splits=[load(getattr(a,n)) for n in ("train","calibration","validation")]
    for rows,_ in splits:
        if not rows: raise ValueError("empty split")
        for r in rows: baseline(r)
    for key in ("group","recording_id"):
        seen=set()
        for rows,_ in splits:
            ids={r[key] for r in rows}
            if seen&ids: raise ValueError("split leakage: "+key)
            seen|=ids
    tr,ca,va=[r for r,_ in splits]
    model=train(tr); gate=calibrate(model,ca)
    report=evaluate(model,va,gate)
    passed=gate is not None and report["fixes"]>0 and report["regressions"]==0 and report["challenger"]["wrong"]<=report["baseline"]["wrong"]
    artifact=dict(model=model,gate=gate,schema=a.schema,hashes=[h for _,h in splits],calibration=evaluate(model,ca,gate),validation=report,development_pass=passed,production_approved=False)
    with pathlib.Path(a.output).open("x") as f: json.dump(artifact,f,allow_nan=False,indent=2)
    print(json.dumps(artifact["validation"]))
if __name__=="__main__": main()
