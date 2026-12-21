"""Opt-in subdivision confirmation, never changes the default pick."""
import wave
import numpy as np
from scipy.signal import resample_poly
FPS=200
HOP=40
def bands(pcm):
 x=pcm.astype(float)/32768
 width=256; blocks=np.lib.stride_tricks.sliding_window_view(x,width)[::HOP]
 s=np.abs(np.fft.rfft(blocks*np.hanning(width),axis=1))
 e=[]
 for lo,hi in [(2,5),(5,14),(14,40),(40,115)]:
  f=np.log1p(s[:,lo:hi]).mean(1)
  d=np.maximum(np.diff(f,prepend=f[0]),0)
  e.append(np.clip(d/max(1e-5,np.percentile(d,96)),0,3))
 return np.array(e)
def subdivision(x, bpm):
    n=x.shape[1]; t=60*FPS/bpm
    pulse=.53*x[0]+.37*x[1]+.10*x[2]
    hats=.12*x[1]+.30*x[2]+.58*x[3]
    phase=np.arange(36)*t/36
    anchor=None; results=[]
    for lo,hi in zip(np.arange(0,n-5*t,5*t),np.arange(5*t,n,5*t)):
        grid=phase[:,None]+t*(np.arange(9)+int(lo/t)-1)
        ok=(grid>=lo+.1*t)&(grid<=hi-.9*t)
        v=np.interp(grid,np.arange(n),pulse)
        half=np.interp(grid+.5*t,np.arange(n),pulse)
        score=np.sum((v-.48*half)*ok,axis=1)/np.maximum(ok.sum(axis=1),1)
        if anchor is not None:
            d=np.abs((phase-anchor+t/2)%t-t/2)
            score=score-.45*d/t
        k=int(np.argmax(score));anchor=phase[k];g=grid[k,ok[k]]
        if len(g)<4:continue
        def foot(a,b):
            h=np.interp(g[:,None]+np.linspace(a,b,9)*t,np.arange(n),hats)
            return np.max(h,axis=1)
        a,b,c=(foot(*p) for p in [(.28,.39),(.44,.57),(.61,.72)])
        # Relative odds, per beat; not an absolute amplitude difference.
        loud=np.maximum(np.maximum(a,b),c)
        active=loud>.025
        if active.sum()<3:continue
        results.append((float(np.mean((np.minimum(a,c)>=.72*np.maximum(b,.035))[active])),
                        float(np.mean((b>=1.17*np.maximum(np.minimum(a,c),.035))[active]))))
    if len(results)<2:return None,results
    a,b=np.median(results,axis=0)
    return ('triple' if a>=.64 and b<=.24 else 'simple' if b>=.58 and a<=.36 else None),results


def analyze(path, bpm, grouping):
    result = {"bpm": bpm, "meter": None}
    if bpm is None or not 35 <= bpm <= 300 or grouping not in (3, 4, 5):
        return result
    with wave.open(str(path), "rb") as w:
        if (w.getframerate(), w.getnchannels(), w.getsampwidth()) != (48000, 1, 2):
            return result
        pcm=np.frombuffer(w.readframes(min(w.getnframes(),18*48000)), dtype="<i2")
    if len(pcm)<48000*4:
        return result
    sub,_=subdivision(bands(resample_poly(pcm.astype(float),1,6)),bpm)
    if sub=="simple":
        result["meter"]=str(grouping)+"/4"
    return result
