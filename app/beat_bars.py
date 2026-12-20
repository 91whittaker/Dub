"""Estimate the repeating bar length at the tempo displayed by Find BPM."""
import wave

import numpy as np
from scipy.ndimage import gaussian_filter1d

from .frequency import RATE

FRAMES_PER_SECOND = 100
STEPS_PER_BEAT = 12  # Sample both straight and triplet subdivisions.
WINDOW = 2048
BAND_STARTS = (30, 94, 172, 300, 530, 950, 1600, 2900, 5000, 9000)


def estimate(source, tempos):
    """Use only the primary BPM. Four beats at double time are two here."""
    if not tempos or not tempos[0] or not 42 <= tempos[0] <= 235:
        return None
    with wave.open(str(source), "rb") as wav:
        if (wav.getnchannels(), wav.getsampwidth(), wav.getframerate()) != (1, 2, RATE):
            return None
        pcm = wav.readframes(60 * RATE)
    if len(pcm) < 8 * RATE * 2:
        return None
    samples = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768
    return _grouping(_envelopes(samples), tempos[0])


def _envelopes(samples):
    """Keep dynamics between beats, including quieter offbeat accents."""
    frames = np.lib.stride_tricks.sliding_window_view(samples, WINDOW)[::RATE // FRAMES_PER_SECOND]
    window = np.hanning(WINDOW).astype(np.float32)
    bins = np.searchsorted(np.fft.rfftfreq(WINDOW, 1 / RATE), BAND_STARTS)
    power = np.empty((len(frames), len(bins)), dtype=np.float32)
    # Bound scratch space independently of the length of the excerpt.
    for i in range(0, len(frames), 128):
        spectrum = np.fft.rfft(frames[i:i+128] * window, axis=1)
        power[i:i+len(spectrum)] = np.add.reduceat(np.abs(spectrum)**2, bins, axis=1)
    energy = np.sqrt(power)
    scale = np.percentile(energy, 97, axis=0)
    active = scale > max(.001, scale.max() * .008)
    if active.sum() < 2:
        return None
    envelope = np.log1p(5 * energy[:, active] / scale[active])
    return gaussian_filter1d(envelope, 1.8, axis=0)


def _agreement(patterns, lag):
    a, b = patterns[:-lag], patterns[lag:]
    return 2 * np.sum(a * b) / (np.sum(a*a + b*b) + 1e-8)


def _measure(bars):
    """Measure repetition left after removing shorter, shared patterns."""
    if bars.shape[1] == 4:
        # A repeating pair by itself cannot establish a four-beat bar.
        accents = (bars[:, :2] - bars[:, 2:]) / 2
    else:
        accents = bars - bars.mean(axis=1, keepdims=True)
    contrast = np.sqrt(np.mean(accents**2) / (np.mean(bars**2) + 1e-10))
    # Sum dot products of distinct bars in linear time. Subtract the
    # self-products so even a single loud transient cannot vote for itself.
    energy = np.sum(accents**2)
    shared = (np.sum(accents.sum(axis=0)**2) - energy) / ((len(bars)-1) * energy + 1e-8)
    one = _agreement(accents, 1)
    two = _agreement(accents, 2)
    score = .55 * shared + .25 * one + .20 * two
    consistent = contrast > .055 and shared > .10 and min(one, two) > .04
    return score, consistent


def _grouping(envelopes, bpm):
    if envelopes is None:
        return None
    frames_per_beat = 60 * FRAMES_PER_SECOND / bpm
    count = int((len(envelopes) - 1) / frames_per_beat)
    if count < 15:
        return None
    # Fractional positions avoid accumulating a timing error over many bars.
    times = np.arange(count * STEPS_PER_BEAT) * (frames_per_beat / STEPS_PER_BEAT)
    i = times.astype(int)
    sampled = envelopes[i] + (envelopes[i+1] - envelopes[i]) * (times-i)[:, None]
    beats = sampled.reshape(count, -1)
    results = []
    for size in (3, 4, 5):
        repeats = count // size
        if repeats >= 5:
            bars = beats[:repeats*size].reshape(repeats, size, -1)
            score, consistent = _measure(bars)
            results.append((score, size, consistent))

    results.sort(reverse=True)
    best, size, consistent = results[0]
    second = results[1][0] if len(results) > 1 else 0
    # These are evidence thresholds, not calibrated probabilities.
    if consistent and best > .15 and best - second > .10:
        return size
    return None
