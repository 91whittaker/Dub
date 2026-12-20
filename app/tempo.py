"""Estimate a steady musical tempo from a bounded mono excerpt."""
import logging
import subprocess
from pathlib import Path

import numpy as np

RATE = 8000
HOP = 40
FRAMES_PER_SECOND = RATE // HOP
WINDOW = 256


def _grid_onsets(pcm):
 x=np.frombuffer(pcm,dtype='<i2').astype('float32')/32768
 frames=np.lib.stride_tricks.sliding_window_view(x,256)[::40]
 fft=np.abs(np.fft.rfft(frames*np.hanning(256),axis=1))
 d=np.maximum(np.diff(np.log1p(fft),axis=0,prepend=0),0)
 low=d[:,1:6].sum(axis=1); mid=d[:,5:43].sum(axis=1)
 def norm(x):return np.minimum(x/(np.percentile(x,98)+1e-9),1.5)
 return .62*norm(low)+.38*norm(mid), norm(low)
def _count_grid(env,low,bpm):
 period=12000/bpm
 maxenv=np.lib.stride_tricks.sliding_window_view(np.pad(env,6),13).max(axis=1)
 maxlow=np.lib.stride_tricks.sliding_window_view(np.pad(low,6),13).max(axis=1)
 best=(-1,None)
 for phase in np.linspace(0,period,40,endpoint=False):
  k=np.rint(np.arange(phase,len(env)-1,period)).astype(int)
  k=k[(k>=14)&(k<len(env)-14)]
  hit=maxenv[k]
  if len(hit)<10: continue
  sections=np.array_split(hit,3)
  fill=np.mean(hit>=.29)
  floor=min(np.mean(v>=.29) for v in sections)
  accent=max(float(np.mean(maxlow[k[shift::m]])-np.mean(maxlow[k])) for m in (3,4) for shift in range(m))
  # Check the same grid across all windows, not just the loudest bar.
  value=.55*fill+.35*floor+.10*min(accent,1)
  if value>best[0]:best=(value,(phase,fill,floor,accent))
 return best

def estimate_bpm_pair(pcm: bytes) -> tuple[float, float | None] | None:
    samples = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768
    if len(samples) < RATE * 8 or np.max(np.abs(samples)) < 0.001:
        return None

    # Sum positive spectral changes, including treble percussion and bass hits.
    # Small batches keep peak memory low even with two simultaneous conversions.
    frames = np.lib.stride_tricks.sliding_window_view(samples, WINDOW)[::HOP]
    window = np.hanning(WINDOW).astype(np.float32)
    flux = np.empty(len(frames), dtype=np.float32)
    low_flux = np.empty_like(flux)
    prev = np.zeros(WINDOW // 2 + 1, dtype=np.float32)
    for i in range(0, len(frames), 256):
        mag = np.abs(np.fft.rfft(frames[i:i + 256] * window, axis=1))
        spectrum = np.log1p(mag)
        rise = np.diff(spectrum, axis=0, prepend=prev[None, :])
        # Give low-frequency transients weight comparable to broad-band snares.
        rise = np.maximum(rise, 0)
        low_flux[i:i + len(mag)] = rise[:, 1:5].sum(axis=1)
        flux[i:i + len(mag)] = rise.sum(axis=1) + 4 * rise[:, :7].sum(axis=1)
        prev = spectrum[-1]

    def autocorrelation(onsets):
        onsets[:4] = 0
        envelope = np.maximum(onsets - np.convolve(onsets, np.ones(41) / 41, mode="same"), 0)
        level = np.percentile(envelope, 99)
        if level < 0.02:
            return None
        envelope = np.convolve(np.sqrt(np.minimum(envelope, level * 2)), [0.25, 0.5, 0.25], mode="same")
        envelope -= envelope.mean()
        n = len(envelope)
        size = 1 << (2 * n - 1).bit_length()
        power = np.abs(np.fft.rfft(envelope, size)) ** 2
        corr = np.fft.irfft(power, size)[:4 * FRAMES_PER_SECOND + 2]
        if corr[0] <= 1e-8:
            return None
        corr /= corr[0]
        corr *= n / (n - np.arange(len(corr)))
        return corr

    tempos = np.arange(600, 2001) / 10
    lag = 60 * FRAMES_PER_SECOND / tempos

    def rhythm_scores(corr):
        def at(multiplier):
            return np.interp(lag * multiplier, np.arange(len(corr)), corr)
        one, two, three, four = (at(k) for k in range(1, 5))
        score = 0.4 * one + 0.28 * two + 0.17 * three + 0.15 * four
        score -= 0.20 * np.maximum(0, at(0.5)) + 0.17 * np.maximum(0, at(1 / 3))
        return score, np.maximum(one, two), one

    corr = autocorrelation(flux)
    if corr is None:
        return None
    score, support, _ = rhythm_scores(corr)
    low_corr = autocorrelation(low_flux)
    if low_corr is not None:
        low_score, low_support, low_one = rhythm_scores(low_corr)
        # Prefer a coherent bass pulse over louder subdivisions, but keep the
        # full-band estimate for tracks without a regular low-frequency pulse.
        if low_one.max() >= 0.30:
            score = 0.24 * score + 0.76 * low_score
            support = np.maximum(support, low_support)
    # Compare plausible beat grids against the repeating low-end accent at
    # the start of a bar. Keep this a tie-breaker, not a fixed meter assumption.
    if low_corr is not None:
        peaks = np.flatnonzero((score[1:-1] > score[:-2]) & (score[1:-1] >= score[2:])) + 1
        peaks = np.unique(np.r_[peaks, np.argmax(score)])
        strongest = peaks[np.argsort(score[peaks])[-10:]]
        plausible = strongest[score[strongest] >= score.max() - 0.20]
        bass = np.maximum(low_flux - np.convolve(low_flux, np.ones(25) / 25, mode="same"), 0)
        onset = np.flatnonzero((bass[1:-1] >= bass[:-2]) & (bass[1:-1] > bass[2:])) + 1
        onset = onset[bass[onset] >= np.percentile(bass, 97)]
        if len(onset) >= 10 and bass[onset].sum() > 0:
            amp = bass[onset]
            for i in plausible:
                hints = []
                for meter in (3, 4):
                    period = lag[i] * meter
                    if len(bass) < 4 * period:
                        continue
                    # Fold strong bass onsets across bars. The template peaks
                    # only if the accent recurs at the same bar phase.
                    bins = meter * 16
                    phase = np.mod(np.rint(onset / period * bins).astype(int), bins)
                    profile = np.bincount(phase, weights=amp, minlength=bins)
                    profile = (profile + np.roll(profile, 1) + np.roll(profile, -1)) / amp.sum()
                    starts = np.arange(16)
                    on_grid = sum(profile[starts + beat * 16] for beat in range(meter))
                    off_grid = sum(profile[(starts + beat * 16 + 8) % bins] for beat in range(meter))
                    for beat in range(meter):
                        down = profile[starts + beat * 16]
                        other = (on_grid - down) / (meter - 1)
                        # Don't call each bar a beat: intervening on-beats must
                        # also carry evidence, not just one repeated impact.
                        value = np.maximum(down - other, 0) * np.minimum(1, other * 9)
                        value *= np.maximum(on_grid - off_grid, 0)
                        hints.append(float(value.max()))
                if hints:
                    score[i] += 0.14 * max(hints)
    best = int(np.argmax(score))
    if score[best] < 0.18 or support[best] < 0.2:
        return None
    primary = float(tempos[best])
    alternates = []
    for target in (primary / 2, primary * 2):
        if not tempos[0] <= target <= tempos[-1]:
            continue
        close = np.flatnonzero(np.abs(tempos - target) <= target * 0.025)
        i = close[np.argmax(score[close])]
        if not (0 < i < len(score) - 1 and score[i] >= score[i-1] and score[i] >= score[i+1]):
            continue
        margin = score[best] - score[i]
        if margin <= 0.12 and score[i] >= 0.18 and support[i] >= 0.2:
            alternates.append((score[i], float(tempos[i])))
    alternate = max(alternates)[1] if alternates else None
    # Check the best independent reading only if the first pass is a near tie.
    related = np.logical_or.reduce([np.abs(tempos / primary - r) <= 0.025 * r
                                  for r in (1/3, 1/2, 1, 2, 3)])
    competing = np.where(related, -np.inf, score)
    contender = int(np.argmax(competing))
    if score[contender] >= 0.18 and support[contender] >= 0.2 and score[best] - score[contender] < 0.02:
        rival = float(tempos[contender])
        onsets = _grid_onsets(pcm)
        main_grid, _ = _count_grid(*onsets, primary)
        rival_grid, details = _count_grid(*onsets, rival)
        if details and details[2] >= 0.90 and rival_grid - main_grid >= 0.14:
            primary = rival
            if alternate is not None and min(abs(alternate / primary - r) for r in (.5, 2)) > .04:
                alternate = None
    return primary, alternate


def estimate_bpm(pcm: bytes) -> float | None:
    estimate = estimate_bpm_pair(pcm)
    return estimate[0] if estimate else None


def detect_bpm_pair(source: Path, duration: float) -> tuple[float, float | None] | None:
    """BPM is optional. A failed analysis must never cost a user their file."""
    try:
        start = min(30, max(0, (duration - 60) / 2))
        result = subprocess.run(
            ["ffmpeg", "-v", "error", "-nostdin", "-threads", "1", "-ss", str(start),
             "-i", str(source), "-t", "60", "-map", "0:a:0", "-vn", "-ac", "1",
             "-ar", str(RATE), "-f", "s16le", "pipe:1"],
            capture_output=True, timeout=20, check=True,
        )
        return estimate_bpm_pair(result.stdout)
    except Exception as exc:
        logging.getLogger("uvicorn.error").info("dub tempo failure=%s", type(exc).__name__)
        return None



def detect_bpm(source: Path, duration: float) -> float | None:
    estimate = detect_bpm_pair(source, duration)
    return estimate[0] if estimate else None
