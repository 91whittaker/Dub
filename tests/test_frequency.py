from pathlib import Path
import tempfile
import unittest
import wave
import numpy as np
from app.frequency import analyze_source, extract, self_check, RATE
from app.tempo import detect_bpm_details

class FrequencyTests(unittest.TestCase):
    def test_low_and_high_hits_are_distinct(self):
        self.assertTrue(self_check())
    def test_band_level_changes_without_changing_hit_time(self):
        t = np.arange(2*RATE)/RATE
        x = .25*np.sin(2*np.pi*52*t)*np.exp(-.5*((t-.5)/.07)**2)
        a, b = [extract((32767*y).astype("<i2").tobytes())["sub_bass"] for y in (x, 2*x)]
        self.assertAlmostEqual(20*np.log10(b[1].max()/a[1].max()), 6.02, places=2)
        self.assertEqual(a[0][np.argmax(a[1])], b[0][np.argmax(b[1])])
    def test_silent_input_does_not_show_support(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "silent.wav"
            with wave.open(str(p), "wb") as w:
                w.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
                w.writeframes(np.zeros(2*RATE, dtype="<i2").tobytes())
            result = analyze_source(p, 2, (120., 60., None))
            self.assertIsNotNone(result)
            self.assertTrue(all(a["timing_support"] == [None, None, None] for a in result["bands"].values()))
    def test_same_source_tempo_path_retains_upper_band(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "loop.wav"
            t = np.arange(12*RATE)/RATE
            phase = t % .5
            x = .55*np.sin(2*np.pi*55*t)*np.exp(-45*phase)
            x += .3*np.sin(2*np.pi*7200*t)*np.exp(-180*((t-.125)% .25))
            with wave.open(str(p), "wb") as w:
                w.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
                w.writeframes((32767*x).astype("<i2").tobytes())
            before = detect_bpm_details(p, 12)
            self.assertIsNotNone(before)
            result = analyze_source(p, 12, before)
            self.assertEqual(result["sample_rate_hz"], RATE)
            self.assertGreater(result["bands"]["treble"]["peak_dbfs_relative"], -45)
            self.assertEqual(detect_bpm_details(p, 12), before)
