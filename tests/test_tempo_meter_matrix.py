"""Synthetic BPM and meter matrix. Does not use private user media."""
import io
import unittest
import wave

import numpy as np

from app.beat_bars import from_pcm as estimate_bars
from app.meter_preview import analyze_pcm as meter_analyze
from app.tempo import estimate_bpm_details


RATE = 8000
BAND_RATE = 48000


def _pcm16(x, rate):
    peak = np.max(np.abs(x)) or 1
    y = np.clip(x / peak * 0.86, -1, 1)
    return (y * 32767).astype("<i2").tobytes()


def _tone(n, rate, hz, decay):
    t = np.arange(n) / rate
    return np.sin(2 * np.pi * hz * t) * np.exp(-decay * t)


def groove(bpm, meter="4/4", seconds=24, rate=RATE, intro=0.0, swing=0.0):
    n = int(seconds * rate)
    y = np.zeros(n)
    beat = 60.0 / bpm
    if meter == "6/8":
        step = beat / 2
        accents = {0: "kick", 3: "snare"}
        length = 6
    elif meter == "7/8":
        step = beat / 2
        accents = {0: "kick", 3: "snare", 5: "hat"}
        length = 7
    elif meter == "3/4":
        step = beat
        accents = {0: "kick", 1: "snare", 2: "hat"}
        length = 3
    elif meter == "5/4":
        step = beat
        accents = {0: "kick", 2: "snare", 4: "hat"}
        length = 5
    else:
        step = beat
        accents = {0: "kick", 1: "hat", 2: "snare", 3: "hat"}
        length = 4
    t0 = intro
    i = 0
    while t0 < seconds - 0.05:
        pos = i % length
        start = int(t0 * rate)
        kind = accents.get(pos, "hat")
        width = int(0.09 * rate)
        if start + width >= n:
            break
        # Every pulse gets a kick-weight attack so the beat period is unambiguous;
        # accents still mark the bar for meter tests.
        y[start:start + width] += 0.72 * _tone(width, rate, 62, 30)
        if kind == "kick":
            y[start:start + width] += 0.35 * _tone(width, rate, 48, 24)
        elif kind == "snare":
            y[start:start + width] += 0.55 * _tone(width, rate, 190, 36)
            y[start:start + width] += 0.25 * np.random.default_rng(i).normal(0, 0.2, width)
        else:
            y[start:start + width] += 0.18 * _tone(width, rate, 6200, 80)
        i += 1
        t0 = intro + i * step + (swing * step if i % 2 else 0)
    return y


def band_pcm(y8):
    # Meter/beat-bar tools expect 48 kHz PCM. Linear upsample is enough for tests.
    x = np.repeat(y8, BAND_RATE // RATE)
    return _pcm16(x, BAND_RATE)


class TempoMeterMatrixTests(unittest.TestCase):
    def _tempo(self, y):
        return estimate_bpm_details(_pcm16(y, RATE))

    def test_common_tempos_4_4(self):
        for bpm in (60, 72, 90, 96, 120, 140, 180):
            with self.subTest(bpm=bpm):
                y = groove(bpm, "4/4", seconds=20)
                det = self._tempo(y)
                self.assertIsNotNone(det, bpm)
                primary, alternate, _bar = det
                choices = [primary] + ([alternate] if alternate else [])
                self.assertTrue(any(abs(c - bpm) <= 0.04 * bpm or abs(c - bpm * 2) <= 0.04 * bpm * 2 or abs(c * 2 - bpm) <= 0.04 * bpm for c in choices), det)

    def test_half_double_trap_prefers_beat_level_when_close(self):
        # Kick on the 96 BPM pulse, hats on the 192 BPM subdivision.
        y = groove(96, "4/4", seconds=24)
        beat = 60 / 192
        width = int(0.03 * RATE)
        t = 0.0
        while t < 23.9:
            start = int(t * RATE)
            y[start:start + width] += 0.22 * _tone(width, RATE, 7000, 90)
            t += beat
        det = self._tempo(y)
        self.assertIsNotNone(det)
        primary, alternate, _ = det
        self.assertTrue(min(abs(primary - 96), abs(primary - 192)) <= 4, det)
        if abs(primary - 192) <= 4:
            self.assertIsNotNone(alternate)
            self.assertLessEqual(abs(alternate - 96), 4, det)

    def test_hiphop_swing_stays_near_96(self):
        y = groove(96, "4/4", seconds=24, swing=0.12)
        det = self._tempo(y)
        self.assertIsNotNone(det)
        primary, alternate, _ = det
        self.assertTrue(any(abs(c - 96) <= 5 or abs(c - 192) <= 6 for c in (primary, alternate) if c), det)

    def test_quiet_intro_still_finds_tempo(self):
        y = groove(120, "4/4", seconds=24, intro=3.5)
        y[: int(3.5 * RATE)] *= 0.02
        det = self._tempo(y)
        self.assertIsNotNone(det)
        choices = [det[0]] + ([det[1]] if det[1] else [])
        self.assertTrue(any(abs(c - 120) <= 5 or abs(c - 60) <= 3 for c in choices), det)

    def test_short_clip_does_not_invent_three_beats(self):
        y = groove(120, "4/4", seconds=8)
        bars = estimate_bars(band_pcm(y), (120.0, 60.0))
        self.assertIsNone(bars)

    def test_meter_matrix(self):
        cases = [("4/4", 120, 4), ("3/4", 120, 3), ("5/4", 100, 5), ("6/8", 96, None), ("7/8", 110, None)]
        for meter, bpm, beats in cases:
            with self.subTest(meter=meter):
                y = groove(bpm, meter, seconds=24)
                pcm48 = band_pcm(y)
                preview = meter_analyze(pcm48, float(bpm), beats)
                bars = estimate_bars(pcm48, (float(bpm), bpm / 2))
                if meter in {"3/4", "4/4", "5/4"}:
                    self.assertIn(bars, (beats, None), (meter, bars, preview))
                    if preview["meter"] is not None:
                        self.assertEqual(preview["meter"], meter, preview)
                    if bars is not None:
                        self.assertEqual(bars, beats)
                else:
                    if preview["meter"] is not None:
                        self.assertIn(preview["meter"], {meter, "4/4", "3/4"}, preview)

    def test_equal_pulses_remain_unclear(self):
        y = groove(120, "4/4", seconds=20)
        # Flatten accents by rewriting every beat as the same kick.
        y = groove(120, "4/4", seconds=20)
        n = int(0.09 * RATE)
        pulse = 0.9 * _tone(n, RATE, 58, 28)
        y[:] = 0
        step = int(0.5 * RATE)
        for start in range(0, len(y) - n, step):
            y[start:start + n] += pulse
        bars = estimate_bars(band_pcm(y), (120.0, None))
        self.assertIsNone(bars)


if __name__ == "__main__":
    unittest.main()
