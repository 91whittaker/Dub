"""Low-end analysis windows must react to kick-like attacks quickly."""
import re
import unittest
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / "app/static/index.html").read_text()


def _window_rise_ms(fft_size, sample_rate, smoothing, attack_s=0.012):
    """Time for a Hann-windowed FFT magnitude to reach halfway after a kick."""
    n = int(sample_rate * 0.45)
    t = np.arange(n) / sample_rate
    kick_at = 0.18
    env = np.exp(-0.5 * ((t - kick_at) / attack_s) ** 2)
    x = 0.7 * np.sin(2 * np.pi * 55 * t) * env
    hop = max(64, fft_size // 8)
    window = np.hanning(fft_size)
    prev = 0.0
    times, levels = [], []
    for start in range(0, n - fft_size, hop):
        mag = np.abs(np.fft.rfft(x[start:start + fft_size] * window))
        hz = np.fft.rfftfreq(fft_size, 1 / sample_rate)
        band = mag[(hz >= 40) & (hz <= 80)].max(initial=0)
        # Web Audio smoothingTimeConstant is a one-pole coefficient per render quantum.
        coeff = smoothing
        prev = coeff * prev + (1 - coeff) * band
        times.append((start + fft_size / 2) / sample_rate)
        levels.append(prev)
    times = np.array(times)
    levels = np.array(levels)
    after = times >= kick_at
    if not after.any() or levels[after].max() <= 0:
        return 1e9
    peak = levels[after].max()
    half = 0.5 * peak
    hit = np.flatnonzero(after & (levels >= half))
    return float((times[hit[0]] - kick_at) * 1000) if len(hit) else 1e9


class LowEndResponseTests(unittest.TestCase):
    def test_split_taps_use_short_bass_windows_and_fast_attack_tap(self):
        self.assertIn("a.fftSize=2048;a.smoothingTimeConstant=0", HTML)
        self.assertIn("const lowFFT=8192", HTML)
        self.assertIn("[[lowFFT,0],[8192,0],[4096,0]]", HTML)
        self.assertNotIn("[[lowFFT,.08],[8192,.04],[4096,0]]", HTML)
        self.assertIn("smoothingTimeConstant=.04", HTML)
        self.assertNotIn("a.smoothingTimeConstant=.25", HTML)

    def test_history_and_front_share_live_bass_blend(self):
        self.assertIn("liveBassDb", HTML)
        self.assertIn("if(!splitActive()||splitFront?.t!==t)sampleSplit(t);", HTML)
        self.assertIn("const bucket=1/30;", HTML)

    def test_fast_window_reaches_kick_sooner_than_legacy_long_window(self):
        legacy = _window_rise_ms(16384, 48000, 0.08)
        current = _window_rise_ms(2048, 48000, 0.0)
        mid = _window_rise_ms(8192, 48000, 0.0)
        self.assertLess(current, 20, current)
        self.assertLess(mid, 40, mid)
        self.assertLess(current, legacy, (current, legacy))
        self.assertLessEqual(current, mid)


if __name__ == "__main__":
    unittest.main()
