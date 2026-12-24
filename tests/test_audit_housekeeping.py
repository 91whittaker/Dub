"""Exercise the audit fixes without reaching any upstream service."""
import struct
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from yt_dlp.utils import DownloadError

from app import main


class HousekeepingTests(unittest.TestCase):
    def test_favicon_is_a_cacheable_ico(self):
        client = TestClient(main.app)
        self.addCleanup(client.close)
        result = client.get("/favicon.ico")
        head = client.head("/favicon.ico")
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.headers["content-type"], "image/x-icon")
        self.assertEqual(result.headers["cache-control"], "public, max-age=86400")
        self.assertEqual(struct.unpack_from("<HHH", result.content), (0, 1, 2))
        self.assertEqual({result.content[6], result.content[22]}, {16, 32})
        self.assertEqual(head.status_code, 200)
        self.assertEqual(head.content, b"")
        self.assertEqual(head.headers["content-length"], str(len(result.content)))

    def test_sanitized_job_categories_and_stage(self):
        private = "user@example.invalid https://invalid.example/private?ticket=opaque-value /tmp/private-path"
        cases = [
            (DownloadError("HTTP Error 429 " + private), "fetch", "upstream_rate_limited"),
            (DownloadError("HTTP Error 403 " + private), "fetch", "upstream_refused"),
            (DownloadError("Sign in to confirm " + private), "fetch", "verification_required"),
            (DownloadError("Player response invalid " + private), "fetch", "player_response_invalid"),
            (DownloadError("Requested format is not available " + private), "fetch", "format_unavailable"),
            (DownloadError("Unhandled upstream failure " + private), "fetch", "upstream_failed"),
            (subprocess.TimeoutExpired(private, 1), "convert", "conversion_timeout"),
            (RuntimeError("Conversion failed " + private), "convert", "conversion_failed"),
            (RuntimeError("No file was produced"), "output", "no_output"),
            (OSError("Disk inaccessible " + private), "prepare", "storage_failed"),
            (type("UntrustedClassName", (Exception,), {})("Unknown " + private), "analyze", "internal_error"),
        ]
        for error, stage, category in cases:
            with self.subTest(stage=stage, category=category), self.assertLogs("uvicorn.error", "INFO") as logs:
                main._log_job_failure(error, stage)
            line = logs.output[0]
            self.assertIn(" stage=" + stage + " category=" + category, line)
            if isinstance(error, DownloadError):
                self.assertIn("dub job failure=DownloadError ", line)
            for forbidden in ("user@", "https://", "opaque-value", "private-path", "UntrustedClassName"):
                self.assertNotIn(forbidden, line)

    def test_actual_job_path_logs_classified_failure(self):
        class NoNetwork:
            def __init__(self, opts):
                pass

            def __enter__(self):
                return self

            def __exit__(self, *_):
                pass

            def extract_info(self, url, **kwargs):
                raise DownloadError("HTTP Error 403 " + url + "?private=not-for-logs")

        private = "https://invalid.example/owned-fixture"
        with tempfile.TemporaryDirectory() as temp:
            with patch.object(main, "WORK_DIR", Path(temp)), patch.object(main, "Downloader", NoNetwork),                  patch.object(main, "remaining", return_value=0), patch.object(main, "jobs", {"qa": {}}),                  patch.object(main, "active_videos", {private}), self.assertLogs("uvicorn.error", "INFO") as logs:
                main.run_job("qa", private, "wav", "16-44")
                self.assertEqual(main.jobs["qa"]["status"], "error")
                self.assertEqual(main.jobs["qa"]["error"], main.REFUSED)
                self.assertFalse(main.active_videos)
                self.assertFalse(list(Path(temp).iterdir()))
        self.assertEqual(len(logs.output), 1)
        self.assertIn("failure=DownloadError stage=fetch category=upstream_refused", logs.output[0])
        self.assertNotIn("invalid.example", logs.output[0])
        self.assertNotIn("not-for-logs", logs.output[0])
