import io
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
import wave
from unittest.mock import patch

import numpy as np
from fastapi.testclient import TestClient

from app.main import app, hits
from app import beat_bars, local_files


def pulse_wav(bar_size):
    rate = 48000
    dt = np.arange(7200) / rate
    y = np.zeros(32 * rate)
    for i in range(63):
        j = i * rate // 2 + 2000
        pos = i % bar_size
        # Keep the beat spacing constant; vary the accent and timbre by position.
        sound = .22*np.sin(2*np.pi*45*dt)*np.exp(-35*dt)
        if bar_size > 1:
            if pos == 0:
                sound += .43*np.sin(2*np.pi*124*dt)*np.exp(-22*dt)
            if pos == 1:
                sound += .36*np.sin(2*np.pi*540*dt)*np.exp(-28*dt)
            if pos == bar_size-1:
                sound += .13*np.sin(2*np.pi*190*dt)*np.exp(-33*dt)
        else:
            sound += .3*np.sin(2*np.pi*124*dt)*np.exp(-28*dt)
        y[j:j+len(dt)] += sound
    file = io.BytesIO()
    with wave.open(file, "wb") as f:
        f.setparams((1,2,rate,0,"NONE","not compressed"))
        f.writeframes((32767*y).astype("<i2").tobytes())
    return file.getvalue()


def offbeat_wav(size, bpm, offset):
    """Identical beat onsets, with a quieter accent between beats once a bar."""
    rate = 48000
    samples = np.zeros(30 * rate)
    t = np.arange(rate // 10) / rate
    pulse = .4 * np.sin(2 * np.pi * 130 * t) * np.exp(-30 * t)
    accent = .2 * np.sin(2 * np.pi * 820 * t) * np.exp(-35 * t)
    period = rate * 60 / bpm
    for i in range(int(len(samples) / period) - 1):
        start = round((i + offset) * period)
        samples[start:start + len(t)] += pulse
        if i % size == 0:
            j = start + round(period / 2)
            samples[j:j + len(t)] += accent
    file = io.BytesIO()
    with wave.open(file, "wb") as f:
        f.setparams((1, 2, rate, 0, "NONE", "not compressed"))
        f.writeframes((32767 * samples).astype("<i2").tobytes())
    return file.getvalue()


class PatternTests(unittest.TestCase):
    def estimate(self, wav, *tempos):
        with TemporaryDirectory() as directory:
            source = Path(directory) / "sample.wav"
            source.write_bytes(wav)
            return beat_bars.estimate(source, tempos)

    def test_subdivisions_identify_bars_despite_equal_onsets(self):
        for size, bpm, offset in [(3, 87, .1), (4, 96, .28), (5, 127.5, .39)]:
            with self.subTest(size=size):
                wav = offbeat_wav(size, bpm, offset)
                self.assertEqual(self.estimate(wav, bpm, bpm * 2, None), size)

    def test_two_beats_at_primary_are_not_four_at_alternate(self):
        wav = offbeat_wav(2, 96, .25)
        self.assertIsNone(self.estimate(wav, 96, 192, None))
        self.assertIsNone(self.estimate(wav, None, 192, None))
        self.assertIsNone(self.estimate(pulse_wav(2), 120, 60, None))

    def test_silent_and_short_patterns_are_inconclusive(self):
        self.assertIsNone(beat_bars._grouping(np.ones((3000, 3)), 120))
        self.assertIsNone(beat_bars._grouping(np.ones((800, 3)), 80))
        self.assertIsNone(beat_bars._envelopes(np.zeros(48000, dtype=np.float32)))


class BeatBarTests(unittest.TestCase):
    def test_three_four_and_five_estimate(self):
        hits.clear()
        client = TestClient(app)
        for size in (3,4,5):
            with self.subTest(beats=size):
                r = client.post("/api/file/bpm", content=pulse_wav(size),
                                headers={"content-type":"application/octet-stream"})
                self.assertEqual(r.status_code,200)
                data = r.json()
                self.assertEqual(data["beats_per_bar"],size,data)
                self.assertAlmostEqual(data["bpm"],120,delta=1)

    def test_equal_clicks_leave_grouping_unclear(self):
        hits.clear()
        client = TestClient(app)
        r = client.post("/api/file/bpm", content=pulse_wav(1),
                        headers={"content-type":"application/octet-stream"})
        self.assertEqual(r.status_code,200)
        self.assertIsNone(r.json()["beats_per_bar"])
        self.assertAlmostEqual(r.json()["bpm"],120,delta=1)

    def test_meter_error_leaves_tempo_intact(self):
        hits.clear()
        client = TestClient(app)
        with patch.object(local_files, "estimate_bars", side_effect=ValueError):
            r = client.post("/api/file/bpm", content=pulse_wav(4),
                            headers={"content-type":"application/octet-stream"})
        self.assertEqual(r.status_code,200)
        self.assertIsNone(r.json()["beats_per_bar"])
        self.assertAlmostEqual(r.json()["bpm"],120,delta=1)
