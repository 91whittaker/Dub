import os
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import patch
from app import tempo


class ConsensusRelease(unittest.TestCase):
    @patch("app.tempo.subprocess.run", return_value=SimpleNamespace(stdout=b"\0\0"))
    def test_keeps_stock_and_never_runs_fallback(self, ffmpeg):
        stock = (118.8, 59.4, 118.8 / 3)
        with patch("app.tempo.estimate_bpm_details", return_value=stock), patch("app.tempo._consensus_blank") as fallback:
            self.assertEqual(tempo.detect_bpm_readings(Path("test.wav"), 10), (stock, None))
            fallback.assert_not_called()

    @patch("app.tempo.subprocess.run", return_value=SimpleNamespace(stdout=b"\0\0"))
    def test_only_fills_blank_with_tempo_and_obeys_kill_switch(self, ffmpeg):
        with patch("app.tempo.estimate_bpm_details", return_value=None), patch("app.tempo._consensus_blank", return_value=119.0):
            with patch.dict(os.environ, {"DUB_TEMPO_CONSENSUS": "1"}):
                self.assertEqual(tempo.detect_bpm_readings(Path("test.wav"), 10), (None, 119.0))
                self.assertIsNone(tempo.detect_bpm_details(Path("test.wav"), 10))
            with patch.dict(os.environ, {"DUB_TEMPO_CONSENSUS": "0"}):
                self.assertEqual(tempo.detect_bpm_readings(Path("test.wav"), 10), (None, None))

    def test_abstains_on_short_or_silent_audio(self):
        self.assertIsNone(tempo._consensus_blank(b"\0" * (tempo.RATE * 4)))
        self.assertIsNone(tempo._consensus_blank(b"\0" * (tempo.RATE * 10)))

    @patch("app.tempo.subprocess.run", return_value=SimpleNamespace(stdout=b"\0\0"))
    def test_fallback_failure_does_not_stop_processing(self, ffmpeg):
        with patch("app.tempo.estimate_bpm_details", return_value=None), patch("app.tempo._consensus_blank", side_effect=RuntimeError):
            self.assertEqual(tempo.detect_bpm_readings(Path("test.wav"), 10), (None, None))
