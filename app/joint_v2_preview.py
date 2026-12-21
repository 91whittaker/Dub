"""Optional Dub v2 rhythm preview. Reads checked numeric arrays, never pickle."""
from functools import lru_cache
from io import BytesIO
from threading import Lock

import numpy as np
from scipy.signal import butter, correlate, find_peaks, sosfilt

METERS = ("5/4","5/8","6/8","7/4","7/8","9/8","11/8","12/8")
DIGEST = "d4c1d1aec3b6aa8a4a1de11ef1fe797d85e812d5f6131b2b539d7d9f449e7f4b"
KEY = f"experimental/joint-extra-trees/v2/preview-{DIGEST}.npz"
lock = Lock()

def decode(blob):
    names = [f"t{i}" for i in range(32)]
    with np.load(BytesIO(blob), allow_pickle=False) as f:
        if set(f.files) != set(names): raise ValueError("invalid tree inventory")
        arrays = [f[n] for n in names]
    for t in arrays:
        if t.ndim != 2 or t.shape[1] != 5 or len(t) > 30000 or not np.isfinite(t).all():
            raise ValueError("invalid tree shape")
        node = np.arange(len(t))
        split = t[:,0] != -1
        if ((t[split,:2] <= node[split,None]).any() or (t[split,:2] >= len(t)).any()
            or (t[split,:3] != np.floor(t[split,:3])).any()
            or (t[split,2] < 0).any() or (t[split,2] >= 177).any()
            or (t[:,4]<0).any() or (t[:,4]>1).any()):
            raise ValueError("invalid tree topology")
    return tuple(arrays)

@lru_cache(maxsize=1)
def trees():
    from learning.checkpoint_store import from_environment
    return decode(from_environment()._get(KEY, 2*1024*1024, DIGEST))

def extract(x):
    x = x.astype(float) / 32768
    cs = []
    hop, sr = 40,8000
    for lo,hi in ((35,150),(150,1200),(1200,3500)):
        filtered=sosfilt(butter(3,(lo,hi),fs=sr,btype="bandpass",output="sos"),x)
        a=filtered[:len(filtered)//hop*hop].reshape(-1,hop)
        e=np.sqrt(np.mean(a*a,axis=1))
        z=np.maximum(0,np.diff(e,prepend=0))
        z-=z.mean()
        c=correlate(z,z,method="fft")[len(z)-1:]
        cs.append(c/max(c[0],1e-9))
    cand=[]
    peaks=[]
    for c in cs:
        p=find_peaks(c)[0]
        p=p[(p>=18)&(p<=240)]
        peaks.extend(sorted(p,key=lambda j:c[j],reverse=True)[:10])
    for p in peaks:
        for d in (1,2,3,4,6):
            b=60*sr/hop/p/d
            if 50<=b<=220 and all(abs(b/q-1)>.012 for q in cand):cand.append(b)
    X=[]
    pairs=[]
    flags=np.eye(len(METERS)).tolist()
    for b in cand:
        f=[]
        for c in cs:
            for d in (2,3):
                t=60/b/d*sr/hop
                for k in range(1,29):
                    q,w=int(k*t),max(2,int(.07*t))
                    f.append(max(c[max(0,q-w):q+w+1],default=0))
        for j,m in enumerate(METERS):
            X.append(f+[b/150]+flags[j])
            pairs.append((b,m))
    return np.asarray(X,dtype=np.float32),pairs

def probs(X, model):
    s=np.zeros(len(X), float)
    for t in model:
        nodes=np.zeros(len(X),int)
        while True:
            ix=np.flatnonzero(t[nodes,0] != -1)
            if not len(ix):break
            r=t[nodes[ix]]
            branch=(X[ix,r[:,2].astype(int)]>r[:,3]).astype(int)
            nodes[ix]=r[np.arange(len(ix)),branch].astype(int)
        s+=t[nodes,4]
    return s/len(model)

def predict(x, model=None):
    if x.ndim!=1 or x.dtype!=np.dtype("int16") or len(x)<4*8000 or len(x)>60*8000:
        return {"bpm":None,"meter":None,"reason":"unsupported_clip"}
    if float(np.std(x))<32:
        return {"bpm":None,"meter":None,"reason":"too_quiet"}
    X,pairs=extract(x)
    if not pairs:
        return {"bpm":None,"meter":None,"reason":"no_candidates"}
    if model is None:
        with lock: model=trees()
    p=probs(X,model)
    b,m=pairs[int(np.argmax(p))]
    return {"bpm":round(float(b),1),"meter":m,"reason":None}
