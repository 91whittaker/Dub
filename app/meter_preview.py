"""Opt-in subdivision confirmation, never changes the default pick."""
import wave
import numpy as np
from scipy.signal import resample_poly, fftconvolve, find_peaks
from scipy.ndimage import maximum_filter1d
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


def candidate_tempos(e):
  flux=.53*e[0]+.30*e[1]+.12*e[2]+.05*e[3]
  full=.30*e[0]+.28*e[1]+.27*e[2]+.15*e[3]
  ac=[]
  for k,v in enumerate((flux,full, e[0],e[1])):
    v=maximum_filter1d(v,5)
    v=v-v.mean()
    a=fftconvolve(v, v[::-1],mode='full')[len(v)-1:]
    a=a/max(a[0],1e-8)
    ac.append(a)
  a=np.mean(ac,axis=0)
  t=np.arange(round(FPS*60/245),round(FPS*60/50)+1)
  score=.61*a[t]+.24*a[t*2]+.10*a[t*3]+.05*a[t*4]
  peaks=list(find_peaks(score,distance=4)[0]);peaks+= [int(np.argmax(score))]
  best=[]
  for i in sorted(set(peaks),key=lambda i:score[i],reverse=True):
    left=score[max(0,i-1)];right=score[min(len(score)-1,i+1)]
    shift=.5*(left-right)/(left-2*score[i]+right) if (left-2*score[i]+right)<-1e-8 else 0.
    bpm=FPS*60/(t[i]+np.clip(shift,-.5,.5))
    if all(abs(bpm/p-1)>=.045 for p in best):best.append(float(bpm))
    if len(best)>=7:break
  return best
def held_grid(env,bpm):
    """Fit phase in the first third and score two later thirds."""
    period = FPS*60/bpm
    phase = np.arange(32)*period/32
    cut = len(env)//3
    t = phase[:,None]+np.arange(int(len(env)/period)+2)*period
    # Reward nearby onsets but smoothly penalize timing residual.
    local = np.max(np.stack([np.roll(env,k)*np.exp(-.5*(k/3)**2)
                            for k in range(-7,8)]),axis=0)
    j = np.abs(np.rint(t).astype(int)).clip(0,len(env)-1)
    off = np.rint(t+period/2).astype(int).clip(0,len(env)-1)
    def window(lo,hi):
        keep = (t>=lo+8)&(t+period/2<hi-8)
        n = keep.sum(axis=1)
        contrast = (keep*(local[j]-local[off])).sum(axis=1)/np.maximum(1,n)
        coverage = (keep*(local[j]>.18)).sum(axis=1)/np.maximum(1,n)
        return np.where(n>=4,.7*contrast+.3*coverage,-1)
    best=int(np.argmax(window(0,cut)))
    return tuple(float(window(lo,hi)[best]) for lo,hi in ((cut,2*cut),(2*cut,len(env))))

def analyze(path, bpm, grouping):
    result = {"bpm": None, "meter": None}
    with wave.open(str(path), "rb") as w:
        if (w.getframerate(), w.getnchannels(), w.getsampwidth()) != (48000, 1, 2):
            return result
        pcm=np.frombuffer(w.readframes(min(w.getnframes(),18*48000)), dtype="<i2")
    if len(pcm)<48000*12:
        return result
    x=bands(resample_poly(pcm.astype(float),1,6))
    env=.41*x[0]+.37*x[1]+.18*x[2]+.04*x[3]
    if float(np.max(env,initial=0)) < .08:
        return result
    ranked=sorted(((min(held_grid(env,c)),c) for c in candidate_tempos(x)),reverse=True)
    if not ranked or ranked[0][0] < .18 or (len(ranked)>1 and ranked[0][0]-ranked[1][0]<.08):
        return result
    result["bpm"]=ranked[0][1]
    sub,_=subdivision(x,result["bpm"])
    if sub=="simple" and grouping in (3,4,5) and bpm and abs(result["bpm"]/bpm-1)<=.04:
        result["meter"]=str(grouping)+"/4"
    # Group of two with ternary feel does not establish a written 6/8 by itself.
    return result
