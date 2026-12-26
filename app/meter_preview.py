"""Experimental meter inference; never changes the primary BPM."""
import wave
import numpy as np
from scipy.signal import resample_poly, find_peaks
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
def infer(x, bpm):
    t = 60 * FPS / bpm
    n = x.shape[1]
    pulse = .53*x[0]+.37*x[1]+.10*x[2]
    hats = .12*x[1]+.30*x[2]+.58*x[3]
    axis = np.arange(n)
    scores = {m: [] for m in ('3/4','4/4','5/4','6/8','7/8')}
    compound_windows=0
    for start in np.arange(0, n-12*t, 12*t):
        end = min(n, start+24*t)
        phases = np.arange(48)*t/48
        grids = start+phases[:,None]+t*np.arange(int((end-start)/t)-1)
        def sample(signal, grid, width=.045):
            width = min(.14, max(width, 10/t)) if signal is pulse or width==.045 else width
            return np.maximum.reduce([np.interp(grid+d*t,axis,signal) for d in np.linspace(-width,width,7)])
        p = sample(pulse, grids)
        k = int(np.argmax((p-.45*sample(pulse,grids+.5*t)).mean(1)))
        g = grids[k]
        if len(g)<12 or p[k].mean()<.08: continue
        # Align individual beats to nearby onsets, penalizing timing displacement.
        offsets=np.linspace(-min(.12*t,12),min(.12*t,12),13)
        local=np.interp(g[:,None]+offsets,axis,pulse)-.18*np.abs(offsets)/max(1,np.max(np.abs(offsets)))
        g=g+offsets[np.argmax(local,axis=1)]
        a,b,c = [sample(hats,g+f*t,.055) for f in (1/3,.5,2/3)]
        active = np.maximum.reduce([a,b,c])>.06
        triple = float(np.mean((np.minimum(a,c)>=.72*np.maximum(b,.035))[active])) if active.sum()>=4 else 0.0
        simple = float(np.mean((b>=1.17*np.maximum(np.minimum(a,c),.035))[active])) if active.sum()>=4 else 0.0
        compound = triple>=.64 and simple<=.24
        compound_windows += int(compound)
        feat = np.stack([sample(ch,g) for ch in x[:3]],axis=1)
        for m,count in [('3/4',3),('4/4',4),('5/4',5),('6/8',2),('7/8',7)]:
            if m=='6/8':
                if not compound: continue
            if m=='7/8' and compound: continue
            # Swung simple meters can also contain triplet subdivisions.
            total=len(feat)//count
            if total<3: continue
            rows=feat[:total*count].reshape(total,count,3)
            rows=rows-rows.mean(axis=1,keepdims=True)
            if count==4: rows=.5*(rows-np.roll(rows,2,axis=1))
            template=rows[:total//2].mean(0)
            norm=np.linalg.norm(template)
            if norm<.08: continue
            hold=rows[total//2:]
            agreement=np.einsum('bij,ij->b',hold,template)/(np.maximum(.08,np.linalg.norm(hold,axis=(1,2)))*norm)
            # Subdivision is supporting evidence, not a mandatory binary cue.
            # Require stronger recurrence when the subdivision is not explicit.
            penalty = .06 if m not in {"6/8","7/8"} and not (simple>=.58 and triple<=.36) else 0.0
            if compound and m!="6/8": penalty += .08
            if m=="7/8": penalty += .04
            scores[m].append(float(np.mean(agreement))-penalty)
    ranked=sorted(((float(np.median(v)),m) for m,v in scores.items() if len(v)>=1),reverse=True)
    # Uniform kick/snare beats can leave no per-beat accent template even
    # when the whole onset pattern repeats every bar. Bar-period
    # autocorrelation of the pulse envelope is independent evidence for
    # the grouping; it only rescues an otherwise unclear simple meter.
    periodic=None
    if compound_windows<2 and n>16*t:
        seg=pulse-pulse.mean()
        ac=np.correlate(seg,seg,'full')[len(seg)-1:]
        if ac[0]>0:
            ac=ac/ac[0]
            bar_scores=[]
            for m,count in [('3/4',3),('4/4',4),('5/4',5),('7/8',7)]:
                lag=int(round(count*t))
                if lag+2<len(ac): bar_scores.append((float(ac[lag-2:lag+3].max()),m))
            bar_scores.sort(reverse=True)
            if bar_scores and bar_scores[0][0]>=.45 and (len(bar_scores)==1 or bar_scores[0][0]-bar_scores[1][0]>=.08):
                periodic=bar_scores[0][1]
    if not ranked or ranked[0][0]<.35:
        return (periodic,'estimated_grouping') if periodic else (None,'insufficient_consistent_grouping')
    margin=ranked[0][0]-ranked[1][0] if len(ranked)>1 else ranked[0][0]
    if margin<.07:
        return (periodic,'estimated_grouping') if periodic else (None,'ambiguous_grouping')
    m=ranked[0][1]
    strong=ranked[0][0]>=.55 and margin>=.16 and len(scores[m])>=2
    if m=='6/8' and (not strong or compound_windows<2):
        return None,'ambiguous_compound_meter'
    return m,'consistent_grouping' if strong else 'estimated_grouping'

def sparse_accent_meter(pcm,bpm):
    # Dedicated evidence path for isolated, regularly spaced accented clicks.
    hop=240
    a=pcm[:len(pcm)//hop*hop].reshape(-1,hop)
    env=np.sqrt(np.einsum('ij,ij->i',a,a,dtype=np.float64)/hop)
    peak=float(env.max())
    if peak<=0 or np.mean(env<.03*peak)<.85: return None
    t=60*200/bpm
    p,_=find_peaks(np.r_[0,env,0],height=.12*peak,distance=max(1,int(.7*t)))
    p=p-1
    if len(p)<12 or np.max(np.abs(np.diff(p)-t))>.035*t: return None
    v=env[p]
    for m in (3,4,5):
        if len(v)<4*m: continue
        for phase in range(m):
            mask=np.arange(len(v))%m==phase
            hi,lo=v[mask],v[~mask]
            if np.min(hi)>1.25*np.max(lo) and np.std(hi)/np.mean(hi)<.10 and np.std(lo)/np.mean(lo)<.10:
                return f'{m}/4'
    return None

def analyze(path,bpm,grouping):
    result={'bpm':bpm,'meter':None,'reason':'invalid_bpm'}
    if bpm is None or not 35<=bpm<=300: return result
    try:
        with wave.open(str(path),'rb') as w:
            if (w.getframerate(),w.getnchannels(),w.getsampwidth())!=(48000,1,2):
                result['reason']='unsupported_pcm'; return result
            pcm=np.frombuffer(w.readframes(min(w.getnframes(),60*48000)),dtype='<i2')
        return analyze_pcm(pcm,bpm,grouping)
    except (ValueError,OSError,wave.Error):
        result['reason']='analysis_error'
    return result


def analyze_pcm(source,bpm,grouping):
    """Use existing native-width 48 kHz mono PCM for the meter preview."""
    result={'bpm':bpm,'meter':None,'reason':'invalid_bpm'}
    if bpm is None or not 35<=bpm<=300: return result
    try:
        pcm=np.frombuffer(source,dtype='<i2',count=min(len(source)//2,60*48000)) if not isinstance(source,np.ndarray) else source
        if len(pcm)<48000*4:
            result['reason']='short_audio'; return result
        accent=sparse_accent_meter(pcm,bpm)
        if accent:
            return {'bpm':bpm,'meter':accent,'reason':'consistent_accent_pattern','confidence':'estimated'}
        result['meter'],result['reason']=infer(bands(resample_poly(pcm.astype(float),1,6)),bpm)
        result['confidence']='high' if result['reason']=='consistent_grouping' else 'estimated' if result['meter'] else None
    except (ValueError,OSError,wave.Error):
        result['reason']='analysis_error'
    return result
