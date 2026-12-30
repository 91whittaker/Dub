"""Exercise download capability responses without requesting external audio."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

from fastapi.testclient import TestClient
from app import main


class BackendCapabilityPrivacyTests(unittest.TestCase):
    def test_anonymous_jobs_remain_capabilities_but_are_not_cached(self):
        owner = TestClient(main.app)
        another_browser = TestClient(main.app)
        job = uuid4().hex
        data = b"synthetic download fixture, not external media"
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp) / job
            folder.mkdir()
            (folder/"output.wav").write_bytes(data)
            with patch.object(main, "WORK_DIR", Path(tmp)), patch.dict(main.jobs, {
                job: {"status":"done", "format":"wav", "filename":"test.wav", "created":1, "finished":2}
            }):
                endpoint = "/api/jobs/" + job
                status = owner.get(endpoint)
                self.assertEqual(status.status_code, 200)
                self.assertEqual(status.headers["cache-control"], "private, no-store")
                self.assertNotIn("created", status.json())
                self.assertEqual(another_browser.get("/api/jobs/"+uuid4().hex+"/file").status_code,404)
                download = another_browser.get(endpoint+"/file")
                self.assertEqual(download.status_code, 200)
                self.assertEqual(download.content, data)
                self.assertEqual(download.headers["cache-control"], "private, no-store")
                self.assertEqual(download.headers["referrer-policy"], "no-referrer")
