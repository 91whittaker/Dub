"""Estimate a steady musical tempo from a bounded mono excerpt."""
import logging
import subprocess
from pathlib import Path

import numpy as np

RATE = 8000
HOP = 40
FRAMES_PER_SECOND = RATE // HOP
WINDOW = 256


def estimate_bpm(pcm: bytes) -> float | None:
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
    best = int(np.argmax(score))
    if score[best] < 0.18 or support[best] < 0.2:
        return None
    return float(tempos[best])


def detect_bpm(source: Path, duration: float) -> float | None:
    """BPM is optional. A failed analysis must never cost a user their file."""
    try:
        start = min(30, max(0, (duration - 60) / 2))
        result = subprocess.run(
            ["ffmpeg", "-v", "error", "-nostdin", "-threads", "1", "-ss", str(start),
             "-i", str(source), "-t", "60", "-map", "0:a:0", "-vn", "-ac", "1",
             "-ar", str(RATE), "-f", "s16le", "pipe:1"],
            capture_output=True, timeout=20, check=True,
        )
        return estimate_bpm(result.stdout)
    except Exception as exc:
        logging.getLogger("uvicorn.error").info("dub tempo failure=%s", type(exc).__name__)
        return None
