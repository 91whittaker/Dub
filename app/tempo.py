"""Estimate a steady musical tempo from a bounded mono excerpt."""
import logging
import os
import subprocess
from pathlib import Path

import numpy as np

RATE = 8000
HOP = 40
FRAMES_PER_SECOND = RATE // HOP
WINDOW = 256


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

def _max_window(x, radius):
    return np.lib.stride_tricks.sliding_window_view(np.pad(x, radius), 2*radius+1).max(axis=1)

def _normalize(x, cap):
    return np.minimum(x / (np.percentile(x, 98)+1e-9), cap)

def _bar_reading(low, mid, high, primary):
    candidate = primary*3
    if not (60 <= candidate <= 200):
        return None
    period = 60*FRAMES_PER_SECOND/candidate
    low_n, mid_n, high_n = [_normalize(x, 1.5) for x in (low, mid, high)]
    e = _max_window(.62*low_n+.38*mid_n, 6)
    l = _max_window(low_n, 6)
    # Third check A: balanced intervening beats plus a recurring bar accent.
    for phase in np.linspace(0,period,40,endpoint=False):
        k = np.rint(np.arange(phase,len(e)-1,period)).astype(int)
        k = k[(k>=14)&(k<len(e)-14)]
        for shift in range(3):
            j = np.roll(k,-shift)[:len(k)//3*3].reshape(-1,3)
            if len(j)<4: continue
            fill = np.min((e[j]>=.29).mean(axis=0))
            accent = l[j[:,0]].mean()-np.max(l[j[:,1:]].mean(axis=0))
            if fill>=.75 and accent>=.30 and .40*fill+.60*accent>=.60:
                return round(candidate,1)
    # Third check B: sparse 3/4, kick on 1 and snare on 2 across three sections.
    # Reject triplets on hats alone and require a consistent three-beat grid.
    l, md, h = [_max_window(_normalize(x,2),5) for x in (low,mid,high)]
    for phase in np.linspace(0,3*period,96,endpoint=False):
        k=np.rint(np.arange(phase,len(l)-3*period,period)).astype(int)
        k=k[:len(k)//3*3].reshape(-1,3)
        if len(k)<4:continue
        for j in np.array_split(k,3):
            a,b,c=l[j],md[j],h[j]
            if (a[:,0].mean()-np.max(a[:,1:].mean(axis=0)) < .65 or
                b[:,1].mean()-b[:,2].mean() < .95 or
                (c>=.25).mean(axis=0).min()<.90): break
        else:
            return round(candidate,1)
    return None

def estimate_bpm_details(pcm: bytes) -> tuple[float, float | None, float | None] | None:
    samples = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768
    if len(samples) < RATE * 8 or np.max(np.abs(samples)) < 0.001:
        return None

    # Sum positive spectral changes, including treble percussion and bass hits.
    # Small batches keep peak memory low even with two simultaneous conversions.
    frames = np.lib.stride_tricks.sliding_window_view(samples, WINDOW)[::HOP]
    window = np.hanning(WINDOW).astype(np.float32)
    flux = np.empty(len(frames), dtype=np.float32)
    low_flux = np.empty_like(flux)
    raw_low = np.empty_like(flux)
    mid_flux = np.empty_like(flux)
    high_flux = np.empty_like(flux)
    prev = np.zeros(WINDOW // 2 + 1, dtype=np.float32)
    for i in range(0, len(frames), 256):
        mag = np.abs(np.fft.rfft(frames[i:i + 256] * window, axis=1))
        spectrum = np.log1p(mag)
        rise = np.diff(spectrum, axis=0, prepend=prev[None, :])
        # Give low-frequency transients weight comparable to broad-band snares.
        rise = np.maximum(rise, 0)
        low_flux[i:i + len(mag)] = rise[:, 1:5].sum(axis=1)
        raw_low[i:i + len(mag)] = rise[:, 1:6].sum(axis=1)
        mid_flux[i:i + len(mag)] = rise[:, 5:43].sum(axis=1)
        high_flux[i:i + len(mag)] = rise[:, 45:].sum(axis=1)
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
        gl, gm = _normalize(raw_low,1.5), _normalize(mid_flux,1.5)
        onsets = (.62*gl+.38*gm, gl)
        main_grid, _ = _count_grid(*onsets, primary)
        rival_grid, details = _count_grid(*onsets, rival)
        if details and details[2] >= 0.90 and rival_grid - main_grid >= 0.14:
            primary = rival
            if alternate is not None and min(abs(alternate / primary - r) for r in (.5, 2)) > .04:
                alternate = None
    # Half/double-time: when a faster reading wins only narrowly, prefer the
    # beat-level tempo if the low end supports it. Hip-hop and other backbeat
    # grooves are often counted at the slower pulse, not the hat subdivision.
    if alternate is not None and primary >= 150 and 70 <= alternate <= 120 and abs(primary / alternate - 2) <= 0.06:
        best = int(np.argmin(np.abs(tempos - primary)))
        half = int(np.argmin(np.abs(tempos - alternate)))
        if low_corr is not None:
            low_half = float(np.interp(60 * FRAMES_PER_SECOND / alternate, np.arange(len(low_corr)), low_corr))
            low_full = float(np.interp(60 * FRAMES_PER_SECOND / primary, np.arange(len(low_corr)), low_corr))
            if low_half >= 0.22 and low_half + 0.02 >= low_full and score[best] - score[half] <= 0.08:
                primary, alternate = alternate, primary
        elif score[best] - score[half] <= 0.04:
            primary, alternate = alternate, primary
    bar = _bar_reading(raw_low, mid_flux, high_flux, primary)
    return primary, alternate, bar


def estimate_bpm_pair(pcm: bytes) -> tuple[float, float | None] | None:
    result = estimate_bpm_details(pcm)
    return result[:2] if result is not None else None


def estimate_bpm(pcm: bytes) -> float | None:
    estimate = estimate_bpm_pair(pcm)
    return estimate[0] if estimate else None


def _consensus_blank(pcm: bytes) -> float | None:
    """Frozen Anchor + Golden + accent consensus for stock abstentions only."""
    from .anchor_r7 import predict as predict_anchor
    from .golden_tempo_preview import predict as predict_golden
    from scipy.signal import butter, sosfilt

    samples = np.frombuffer(pcm, dtype="<i2")[:RATE * 30]
    if len(samples) < RATE * 4:
        return None
    g = predict_golden(samples[:RATE * 24])
    if g is None:
        return None
    a = predict_anchor(samples)["bpm"]
    if not (a and np.isfinite(a) and np.isfinite(g) and g > 0 and abs(a / g - 1) <= .04):
        return None

    x = samples.astype(float)
    env = []
    for low, high in [(35, 150), (150, 1200), (1200, 3500)]:
        y = sosfilt(butter(3, (low, high), fs=RATE, btype="bandpass", output="sos"), x)
        rms = np.sqrt(np.mean(y[:len(y) // HOP * HOP].reshape(-1, HOP) ** 2, axis=1))
        rise = np.maximum(0, np.diff(np.log1p(rms), prepend=0))
        env.append(np.minimum(rise / (np.percentile(rise, 97) + 1e-9), 1.6))
    z = .42 * env[0] + .43 * env[1] + .15 * env[2]
    hit = _max_window(z, 5)
    period = 60 * FRAMES_PER_SECOND / a
    best_score, best_floor = -1., 0.
    for phase in np.linspace(0, period, 48, endpoint=False):
        slots = np.rint(np.arange(phase, len(z) - 6, period)).astype(int)
        values = hit[slots[slots >= 6]]
        if len(values) < 12:
            continue
        thirds = np.array_split(values, 3)
        floor = min(float(np.mean(part >= .36)) for part in thirds)
        score = .65 * float(np.clip(values, 0, 1).mean()) + .35 * floor
        if score > best_score:
            best_score, best_floor = score, floor
    return float(a) if best_floor >= .50 else None


def estimate_pcm_readings(pcm: bytes, *, allow_consensus: bool = True):
    """Analyze existing 8 kHz signed-16 mono PCM without decoding it again."""
    stock = estimate_bpm_details(pcm)
    if stock is not None or not allow_consensus or os.environ.get("DUB_TEMPO_CONSENSUS") == "0":
        return stock, None
    return None, _consensus_blank(pcm)


def detect_bpm_readings(
    source: Path, duration: float, *, allow_consensus: bool = True,
) -> tuple[tuple[float, float | None, float | None] | None, float | None]:
    """Keep the stock result separate so experimental BPM cannot infer meter."""
    try:
        start = min(30, max(0, (duration - 60) / 2))
        result = subprocess.run(
            ["ffmpeg", "-v", "error", "-nostdin", "-threads", "1", "-ss", str(start),
             "-i", str(source), "-t", "60", "-map", "0:a:0", "-vn", "-ac", "1",
             "-ar", str(RATE), "-f", "s16le", "pipe:1"],
            capture_output=True, timeout=20, check=True,
        )
        return estimate_pcm_readings(result.stdout, allow_consensus=allow_consensus)
    except Exception as exc:
        logging.getLogger("uvicorn.error").info("dub tempo failure=%s", type(exc).__name__)
        return None, None


def detect_bpm_details(source: Path, duration: float) -> tuple[float, float | None, float | None] | None:
    """The unmodified stock detector for internal callers."""
    return detect_bpm_readings(source, duration, allow_consensus=False)[0]


def detect_bpm_pair(source: Path, duration: float) -> tuple[float, float | None] | None:
    result = detect_bpm_details(source, duration)
    return result[:2] if result is not None else None


def detect_bpm(source: Path, duration: float) -> float | None:
    estimate = detect_bpm_pair(source, duration)
    return estimate[0] if estimate else None
