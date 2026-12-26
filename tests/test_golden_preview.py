import unittest
from unittest.mock import patch
import numpy as np
from fastapi.testclient import TestClient
from app import local_files
from app.golden_tempo_preview import predict
from app.main import app, hits
import test_local_files as fixtures

class GoldenPreviewTests(unittest.TestCase):
    def setUp(self):
        hits.clear()
        self.client = TestClient(app)
        fixtures.LocalFileTests.setUpClass()
        self.wav = fixtures.LocalFileTests.wav

    def post(self, preview):
        return self.client.post("/api/file/bpm?preview=" + preview, content=self.wav, headers=fixtures.HEADERS)

    def test_upload_and_golden_preview_keep_standard_meter(self):
        standard = local_files.analyze_path
        for preview in ("golden",):
            with self.subTest(preview=preview), patch.object(local_files, "analyze_path", wraps=standard) as base, \
                 patch("app.joint_v2_preview.predict", side_effect=AssertionError("must not run")), \
                 patch.object(local_files, "golden_bpm", return_value=(119., False)):
                response = self.post(preview)
                self.assertEqual(response.status_code, 200, response.text)
                data = response.json()
                self.assertEqual(data["meter_model"], "dub-standard-meter")
                self.assertEqual(data["tempo_model"], "golden-69-groove-v1")
                self.assertEqual(data["meter"], data["experimental_preview"]["meter"])
                self.assertEqual(data["bpm"], 119.)
                self.assertIsNone(data["alternate_bpm"])
                self.assertIsNone(data["beat_timestamps"])
                self.assertEqual(response.headers["Cache-Control"], "no-store")
                self.assertEqual(data["source_audio"]["sample_rate"], 48000)
                self.assertEqual(base.call_args.kwargs, {"preview": True})

    def test_normal_upload_never_calls_golden(self):
        with patch.object(local_files, "golden_bpm", return_value=(79., False)) as golden:
            response = self.post("meter")
        golden.assert_not_called()
        self.assertEqual(response.status_code, 200, response.text)
        data = response.json()
        self.assertAlmostEqual(data["bpm"], 120, delta=1)
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.assertNotEqual(data.get("tempo_model"), "golden-69-groove-v1")

    def test_blanks_for_too_short_or_silent(self):
        self.assertIsNone(predict(np.ones(8000, dtype=np.int16)))
        self.assertIsNone(predict(np.zeros(48000, dtype=np.int16)))

    def test_fallback_when_golden_unavailable(self):
        with patch.object(local_files, "golden_bpm", side_effect=RuntimeError):
            response = self.post("golden")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["tempo_model"], "dub-standard-fallback")
        self.assertAlmostEqual(response.json()["bpm"], 120, delta=1)

    def test_guard_when_only_golden_hears_tempo(self):
        t = np.arange(80000) / 8000
        self.assertFalse(local_files._golden_pulse_supported(2000*np.sin(2*np.pi*1000*t), 76.5))
        self.assertFalse(local_files._golden_pulse_supported(np.random.default_rng(1).normal(0,2500,len(t)), 113.5))
        pulse = 2000*np.exp(-70*(t % .5)) * np.sin(2*np.pi*80*t)
        self.assertTrue(local_files._golden_pulse_supported(pulse, 120))

    def test_octave_guard_respects_a_clear_measured_pulse(self):
        t = np.arange(96000) / 8000
        clicks = 4000*np.exp(-80*(t % .5)) * np.sin(2*np.pi*80*t)
        self.assertTrue(local_files._obvious_octave_error(clicks, 60, 120))
        self.assertFalse(local_files._obvious_octave_error(clicks, 119, 120))
        self.assertFalse(local_files._obvious_octave_error(clicks, 120, 60))
