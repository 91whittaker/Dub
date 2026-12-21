"""Opt-in Anchor R7 tempo and beat grid. Meter and downbeats are not inferred."""
import numpy as np
from scipy.signal import butter, correlate, sosfilt

MODEL = "dub-anchor-r7-experimental"

def predict(samples):
    x = np.asarray(samples[:192000], dtype=float)
    empty = dict(model=MODEL, bpm=None, beat_timestamps=[], meter=None, downbeat_timestamps=None)
    if len(x) < 32000 or np.max(np.abs(x)) < 2:
        return empty
    bands = []
    for lo, hi in [(35, 150), (150, 1200), (1200, 3500)]:
        y = sosfilt(butter(3, (lo, hi), fs=8000, btype="bandpass", output="sos"), x)
        a = np.sqrt(np.mean(y[:len(y)//40*40].reshape(-1,40)**2, axis=1))
        a = np.maximum(0, np.diff(np.log1p(a), prepend=0))
        bands.append(np.minimum(a / (np.percentile(a,95) + 1e-9), 3))
    e = np.array(bands)
    if np.any(e.sum(axis=1) < 1e-9):
        return empty
    t = np.arange(e.shape[1])
    c = np.array([correlate(a-a.mean(), a-a.mean(), method="fft")[len(a)-1:] for a in e])
    c /= c[:,0,None] + 1e-9
    c = c.mean(0)
    weights = e.sum(axis=1)
    def score(bpm):
        step = 12000/bpm
        rec = np.mean([np.interp(step*k,t,c) for k in (1,2,4,8,12)])
        v = np.sum(e*np.exp(2j*np.pi*t/step),axis=1)/weights
        return rec+np.abs(v).mean(),bpm
    _,bpm = max(map(score,np.arange(50,220.01,.25)))
    period=60/bpm
    t=t/200
    phase=max(np.arange(512)/128,key=lambda j:np.sum(e[0]*np.exp(-.5*((((t/period-j+2)%4)-2)/.13)**2)))
    beats=np.arange(phase%1*period,len(t)/200,period)
    return dict(empty,bpm=float(bpm),beat_timestamps=np.round(beats,3).tolist())
