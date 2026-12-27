import json
import os
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from app import grid_learn
from app.main import app, hits


def correction(toward="alternative", option="1"):
    return {
        "situation": "4/4|unconfirmed|pulse",
        "toward": toward,
        "option": option,
        "rejected": {"bpm": 120, "meter": "4/4", "barOne": 1.0, "beatOffset": 2, "kind": "detected"},
        "corrected": {"bpm": 120, "meter": "4/4", "barOne": 1.5 if option != "0" else 1.0, "beatOffset": 3 if option != "0" else 2, "kind": "bar-phase" if option != "0" else "detected"},
    }


class GridLearnApiTests(unittest.TestCase):
    def setUp(self):
        hits.clear()
        self.tmp = tempfile.TemporaryDirectory()
        os.environ["DUB_GRID_LEARN_PATH"] = str(Path(self.tmp.name) / "learn.json")
        grid_learn.reset_for_tests()
        self.client = TestClient(app)

    def tearDown(self):
        grid_learn.reset_for_tests()
        self.tmp.cleanup()
        os.environ.pop("DUB_GRID_LEARN_PATH", None)

    def test_rejects_personal_or_audio_fields(self):
        bad = correction()
        bad["filename"] = "song.wav"
        response = self.client.post("/api/mix-stage/grid-learn", content=json.dumps(bad), headers={"content-type": "application/json"})
        self.assertEqual(response.status_code, 400)
        stored = self.client.get("/api/mix-stage/grid-learn").json()
        self.assertEqual(stored["corrections"], [])

    def test_separate_users_improve_shared_default(self):
        first = self.client.post("/api/mix-stage/grid-learn", json=correction())
        second = self.client.post("/api/mix-stage/grid-learn", json=correction())
        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)
        shared = self.client.get("/api/mix-stage/grid-learn").json()
        self.assertEqual(shared["counts"]["toAlternative"], 2)
        self.assertEqual(shared["bySituation"]["4/4|unconfirmed|pulse"]["options"]["1"], 2)
        self.assertNotIn("ip", json.dumps(shared))
        self.assertNotIn("wav", json.dumps(shared))

        reverse = self.client.post("/api/mix-stage/grid-learn", json=correction("automatic", "0"))
        self.assertEqual(reverse.status_code, 200)
        adapted = self.client.get("/api/mix-stage/grid-learn").json()
        self.assertEqual(adapted["counts"]["toAutomatic"], 1)
        self.assertEqual(adapted["bySituation"]["4/4|unconfirmed|pulse"]["options"]["0"], 1)

    def test_rate_limit_protects_shared_store(self):
        for _ in range(20):
            self.assertEqual(self.client.post("/api/mix-stage/grid-learn", json=correction()).status_code, 200)
        blocked = self.client.post("/api/mix-stage/grid-learn", json=correction())
        self.assertEqual(blocked.status_code, 429)
