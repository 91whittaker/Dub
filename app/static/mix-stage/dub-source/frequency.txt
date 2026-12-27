"""Bounded, full-band timing diagnostics. Never changes the chosen tempo."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path
import subprocess

import numpy as np
from scipy.signal import ShortTimeFFT, windows

RATE = 48000
HOP = 240
SECONDS = 20
BANDS = (
    ("sub_bass", 28, 90, 8192),
    ("bass", 90, 250, 4096),
    ("midrange", 250, 2500, 2048),
    ("treble", 4000, 12000, 1024),
)

def extract(pcm: bytes) -> dict:
    x = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768
    if len(x) < RATE:
        return {}
    result = {}
    for name, low, high, size in BANDS:
        spec = ShortTimeFFT(windows.hann(size, sym=False), HOP, RATE, scale_to="magnitude")
        mask = (spec.f >= low) & (spec.f < high)
        stop = (len(x) + HOP - 1) // HOP
        # Tile the FFT so analysis remains bounded on the shared web instance.
        energy = np.concatenate([
            np.linalg.norm(spec.stft(x, p0=i, p1=min(stop, i+96))[mask], axis=0)
            for i in range(0, stop, 96)
        ])
        flux = np.maximum(0, np.diff(np.log1p(300 * energy), prepend=0))
        times = np.arange(stop)*HOP/RATE
        keep = (times >= 0.12) & (times <= len(x)/RATE - .12)
        result[name] = (times[keep], energy[keep], flux[keep])
    return result

def _support(times, flux, bpm):
    if len(flux) == 0 or flux.max(initial=0) < .012:
        return None
    # Compare the timing of attacks, not average amplitude. Reference phase is fit early.
    cycle = np.exp(2j*np.pi*times*bpm/60)
    inds = np.array_split(np.arange(len(times)), 3)
    z = [np.sum(cycle[i]*flux[i])/max(1e-9,np.sum(flux[i])) for i in inds]
    phase = np.conj(z[0])/max(abs(z[0]), 1e-9)
    return round(float(max(0, min(abs(z[0]), (z[1]*phase).real, (z[2]*phase).real))), 3)

def analyze_source(source: Path, duration: float, tempos: tuple) -> dict | None:
    if not any(b is not None for b in tempos):
        return None
    start = min(30, max(0, (duration-60)/2))
    try:
        run = subprocess.run(
            ["ffmpeg", "-v", "error", "-nostdin", "-threads", "1", "-ss", str(start),
             "-i", str(source), "-t", str(SECONDS), "-map", "0:a:0", "-vn", "-ac", "1",
             "-ar", str(RATE), "-f", "s16le", "pipe:1"],
            capture_output=True, check=True, timeout=8,
        )
        return analyze_pcm(run.stdout, tempos)
    except (OSError, subprocess.SubprocessError, ValueError, FloatingPointError):
        return None

def analyze_pcm(pcm: bytes, tempos: tuple) -> dict | None:
    """Measure the same 20-second full-band profile from decoded 48 kHz PCM."""
    if not any(b is not None for b in tempos):
        return None
    bands = extract(memoryview(pcm)[:SECONDS * RATE * 2])
    if not bands:
        return None
    return {
        "sample_rate_hz": RATE,
        "bands": {
            name: {
                "peak_dbfs_relative": round(float(20*np.log10(max(1e-6, energy.max(initial=0)))), 1),
                "timing_support": [_support(times, flux, b) if b and b > 0 else None for b in tempos],
            }
            for name, (times, energy, flux) in bands.items()
        },
    }


@lru_cache(maxsize=1)
def self_check() -> bool:
    t = np.arange(RATE*2)/RATE
    hits = .45*np.sin(2*np.pi*52*t)*np.exp(-.5*((t-.4)/.065)**2)
    hits += .45*np.sin(2*np.pi*7200*t)*np.exp(-.5*((t-1.31)/.008)**2)
    bands = extract((32767 * hits).astype("<i2").tobytes())
    a, b = (bands["sub_bass"], bands["treble"])
    return bool(abs(a[0][np.argmax(a[1])]-.4) < .015 and abs(b[0][np.argmax(b[1])]-1.31) < .015)
