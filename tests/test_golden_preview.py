from unittest.mock import patch
import unittest
import test_local_files as fixtures
from fastapi.testclient import TestClient
from app.main import app, hits

HEADERS = fixtures.HEADERS
from app.golden_tempo_preview import predict
import numpy as np

class GoldenPreviewTests(unittest.TestCase):
    def setUp(self):
        hits.clear()
        self.client = TestClient(app)
        fixtures.LocalFileTests.setUpClass()
        self.wav = fixtures.LocalFileTests.wav

    def test_golden_only_with_separate_legacy_meter(self):
        leaf = (np.array([[-1,-1,0,0,.5]],dtype=float),)
        with patch("app.joint_v2_preview.trees",return_value=leaf):
            old = self.client.post("/api/file/bpm?preview=joint-v2",content=self.wav,headers=HEADERS)
            new = self.client.post("/api/file/bpm?preview=golden",content=self.wav,headers=HEADERS)
        self.assertEqual(old.status_code,200,old.text)
        self.assertEqual(new.status_code,200,new.text)
        self.assertEqual(new.json()["model"],"dub-golden-tempo-preview")
        self.assertEqual(new.json()["meter"],old.json()["meter"])
        self.assertEqual(new.json()["meter_model"],"dub-joint-v2-experimental")
        self.assertIsNone(new.json()["beat_timestamps"])
        self.assertIsNotNone(new.json()["bpm"])
        self.assertEqual(new.headers["Cache-Control"],"no-store")
        self.assertIn("preview=golden",self.client.get("/v2.html").text)

    def test_blanks_for_too_short_or_silent(self):
        self.assertIsNone(predict(np.ones(8000,dtype=np.int16)))
        self.assertIsNone(predict(np.zeros(48000,dtype=np.int16)))

    def test_meter_unavailable_does_not_hide_golden_bpm(self):
        with patch("app.joint_v2_preview.trees",side_effect=RuntimeError("storage unavailable")):
            response = self.client.post("/api/file/bpm?preview=golden",content=self.wav,headers=HEADERS)
        self.assertEqual(response.status_code,200,response.text)
        self.assertIsNotNone(response.json()["bpm"])
        self.assertIsNone(response.json()["meter"])
