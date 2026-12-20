"""Offline regression checks. Run python -m unittest discover -s tests (needs FFmpeg)."""
import io
import json
import shutil
import subprocess
import tempfile
import threading
import time
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError

import numpy as np
import yt_dlp
from fastapi import HTTPException
from fastapi.testclient import TestClient
from yt_dlp.networking import Response
from yt_dlp.networking.exceptions import HTTPError as ExtractorError

from app import main, youtube, tempo

VIDEO_ID = "WhWc3b3KhnY"
URL = "https://www.youtube.com/watch?v=" + VIDEO_ID
JOB = {"url": URL, "format": "mp3", "quality": "192"}


class DubTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(main.app)
        youtube._previews.clear()
        youtube._paused_until.update(preview=0.0, media=0.0)
        main.hits.clear()

    def test_links(self):
        for url in (URL, "youtu.be/" + VIDEO_ID + "?si=abc", "music.youtube.com/watch?v=" + VIDEO_ID,
                    "https://m.youtube.com/shorts/" + VIDEO_ID, URL + "&list=foo&t=30s",
                    "https://www.youtube.com/embed/" + VIDEO_ID):
            self.assertEqual(youtube.clean_url(url), URL)
        for url in ("bad-link", "https://youtu.be.evil.test/" + VIDEO_ID, "https://youtube.com/playlist?list=abc",
                    "https://user@youtu.be/" + VIDEO_ID, URL + "&v=" + VIDEO_ID, "youtube.com/watch?v=abc"):
            with self.assertRaises(HTTPException):
                youtube.clean_url(url)

    @patch.object(youtube, "urlopen")
    def test_preview_without_extraction(self, fetch):
        fetch.return_value = io.BytesIO(b'{"title":"Preview","author_name":"Creator","html":"ignore"}')
        with patch.object(main.Downloader, "extract_info") as extract:
            for url in (URL, "youtu.be/" + VIDEO_ID):
                r = self.client.post("/api/info", json={"url": url})
                self.assertEqual(r.status_code, 200)
                self.assertEqual(r.json()["title"], "Preview")
                self.assertNotIn("html", r.json())
            extract.assert_not_called()
        fetch.assert_called_once()
        self.assertTrue(fetch.call_args.args[0].startswith("https://www.youtube.com/oembed?"))

    @patch.object(youtube, "urlopen")
    def test_preview_limits(self, fetch):
        fetch.side_effect = HTTPError(URL, 429, "sensitive error", {"Retry-After": "600"}, io.BytesIO())
        for _ in range(2):
            r = self.client.post("/api/info", json={"url": URL})
            self.assertEqual(r.status_code, 429)
            self.assertGreaterEqual(int(r.headers["Retry-After"]), 599)
            self.assertNotIn("sensitive", r.text)
        fetch.assert_called_once()

    @patch.object(youtube, "urlopen")
    def test_preview_outage_is_distinct_from_refusal(self, fetch):
        fetch.side_effect = HTTPError(URL, 503, "", {}, io.BytesIO())
        r = self.client.post("/api/info", json={"url": URL})
        self.assertEqual(r.status_code, 200)
        self.assertFalse(r.json()["preview_available"])
        fetch.side_effect = HTTPError(URL, 403, "", {}, io.BytesIO())
        r = self.client.post("/api/info", json={"url": URL})
        self.assertEqual(r.status_code, 422)

    def test_media_denial(self):
        for status in (403, 429):
            error = ExtractorError(Response(io.BytesIO(), URL, {"Retry-After": "900"}, status=status))
            with patch.object(yt_dlp.YoutubeDL, "urlopen", side_effect=error) as fetch:
                with youtube.Downloader(main.base_opts()) as d:
                    with self.assertRaises(youtube.SourceStopped) as e:
                        d.urlopen(URL)
                    self.assertEqual(str(e.exception), youtube.LIMITED if status == 429 else youtube.REFUSED)
            fetch.assert_called_once()
        r = self.client.post("/api/jobs", json=JOB)
        self.assertEqual(r.status_code, 429)
        self.assertGreaterEqual(int(r.headers["Retry-After"]), 899)

    def test_cooldown_on_previews_and_failed_jobs(self):
        youtube.pause("media", None)
        with patch.object(main, "preview", return_value={"title": "Example"}):
            info = self.client.post("/api/info", json={"url": URL}).json()
            self.assertTrue(298 <= info["retry_after"] <= 300)
        with patch.dict(main.jobs, {"failed": {"status": "error", "error": youtube.LIMITED}}):
            result = self.client.get("/api/jobs/failed").json()
            self.assertGreater(result["retry_after"], 0)
            self.assertEqual(self.client.get("/api/jobs/failed/file").status_code, 404)
        with patch.object(main.pool, "submit") as submit:
            self.assertEqual(self.client.post("/api/jobs", json=JOB).status_code, 429)
            submit.assert_not_called()
        self.assertFalse(main.active_videos)

    def test_one_job_per_video(self):
        with patch.object(main.pool, "submit") as submit, patch.dict(main.jobs, {}):
            try:
                first = self.client.post("/api/jobs", json=JOB)
                second = self.client.post("/api/jobs", json={**JOB, "url": "youtu.be/" + VIDEO_ID})
                self.assertEqual(first.status_code, 200)
                self.assertEqual(second.status_code, 409)
                self.assertNotIn(first.json()["id"], second.text)
                submit.assert_called_once()
            finally:
                main.active_videos.discard(URL)

    def test_validate_before_downloading(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(main, "WORK_DIR", Path(tmp)), \
             patch.object(main.Downloader, "process_ie_result") as download:
            for bad in ({"is_live": True}, {"duration": main.MAX_DURATION + 1}, {"_type": "playlist"}):
                with patch.object(main.Downloader, "extract_info", return_value=bad):
                    main.run_job("test", URL, "mp3", "192")
                    self.assertFalse((Path(tmp) / "test").exists())
            download.assert_not_called()
        r = self.client.post("/api/jobs", json={**JOB, "quality": "bogus"})
        self.assertEqual(r.status_code, 400)


def pulses(bpm, seconds=12):
    wave = np.zeros(seconds * tempo.RATE)
    t = np.arange(800) / tempo.RATE
    rng = np.random.default_rng(7)
    for i, onset in enumerate(np.arange(0, len(wave) - 800, tempo.RATE * 60 / bpm)):
        start = int(onset)
        wave[start:start + 800] += 0.65 * np.sin(2 * np.pi * 100 * t) * np.exp(-t * 40)
        if i % 2:
            wave[start:start + 800] += rng.normal(0, 0.09, 800) * np.exp(-t * 20)
    return (wave * 32767).astype("<i2").tobytes()


class TempoTests(unittest.TestCase):
    def test_steady_beats(self):
        for bpm in (60, 72, 85, 92.5, 110, 120, 128, 140, 150, 167, 180, 200):
            with self.subTest(bpm=bpm):
                self.assertAlmostEqual(tempo.estimate_bpm(pulses(bpm)), bpm, delta=0.5)

    def test_unreliable_beat(self):
        self.assertIsNone(tempo.estimate_bpm(pulses(120, 3)))
        self.assertIsNone(tempo.estimate_bpm(bytes(tempo.RATE * 20)))
        noise = np.random.default_rng(5).normal(0, 5000, tempo.RATE * 20)
        self.assertIsNone(tempo.estimate_bpm(noise.astype("<i2").tobytes()))
        tone = np.sin(2 * np.pi * np.arange(tempo.RATE * 20) * 440 / tempo.RATE) * 20000
        self.assertIsNone(tempo.estimate_bpm(tone.astype("<i2").tobytes()))


class QuietServer(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "needs FFmpeg")
class OutputTests(unittest.TestCase):
    def test_all_outputs(self):
        """Replace only the web extractor. Use real yt-dlp transport, FFmpeg and HTTP file responses."""
        with tempfile.TemporaryDirectory() as tmp, patch.object(main, "WORK_DIR", Path(tmp)), \
             patch.object(main, "RATE_LIMIT", 40), TestClient(main.app) as client:
            youtube._paused_until.update(preview=0.0, media=0.0)
            main.hits.clear()
            subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=320x180:r=12",
                            "-f", "s16le", "-ar", str(tempo.RATE), "-ac", "1", "-i", "pipe:0",
                            "-t", "12", "-c:v", "libx264", "-c:a", "aac", "-ar", "44100",
                            tmp + "/sample.mp4"], input=pulses(120), check=True)
            server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietServer, directory=tmp))
            threading.Thread(target=server.serve_forever, daemon=True).start()
            try:
                def source(*args, **kwargs):
                    self.assertEqual(kwargs, {"download": False, "process": False})
                    return {"title": "media", "id": VIDEO_ID, "duration": 12, "extractor": "youtube",
                            "webpage_url": URL, "formats": [{"format_id": "1", "ext": "mp4", "height": 180,
                            "url": f"http://127.0.0.1:{server.server_port}/sample.mp4",
                            "vcodec": "avc1", "acodec": "mp4a"}]}

                with patch.object(main.Downloader, "extract_info", side_effect=source) as extract:
                    for fmt, qualities in main.QUALITIES.items():
                        for quality in sorted(qualities):
                            with self.subTest(fmt=fmt, quality=quality):
                                r = client.post("/api/jobs", json={"url": URL, "format": fmt, "quality": quality})
                                self.assertEqual(r.status_code, 200, r.text)
                                endpoint = "/api/jobs/" + r.json()["id"]
                                until = time.monotonic() + 15
                                while time.monotonic() < until:
                                    job = client.get(endpoint).json()
                                    if job["status"] in ("error", "done"):
                                        break
                                    time.sleep(.05)
                                self.assertEqual(job["status"], "done", job)
                                self.assertAlmostEqual(job["bpm"], 120, delta=0.5)
                                saved = client.get(endpoint + "/file")
                                self.assertEqual(saved.status_code, 200)
                                self.assertEqual(saved.headers["content-type"], main.MEDIA_TYPES[fmt])
                                self.assertEqual(len(saved.content), job["size"])
                                self.assertTrue(job["filename"] == "media." + fmt)
                                file = Path(tmp) / ("saved." + fmt)
                                file.write_bytes(saved.content)
                                streams = json.loads(subprocess.check_output(
                                    ["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", str(file)]))["streams"]
                                audio = next(x for x in streams if x["codec_type"] == "audio")
                                if fmt == "mp4":
                                    self.assertTrue(any(x["codec_type"] == "video" for x in streams))
                                elif fmt == "mp3":
                                    self.assertEqual(audio["codec_name"], "mp3")
                                    self.assertEqual(int(audio["bit_rate"]), int(quality) * 1000)
                                elif fmt in ("wav", "aiff", "flac"):
                                    depth = 24 if quality == "24-48" else 16
                                    endian = "le" if fmt == "wav" else "be"
                                    codec = "flac" if fmt == "flac" else f"pcm_s{depth}{endian}"
                                    self.assertEqual(audio["codec_name"], codec)
                                    self.assertEqual(int(audio.get("bits_per_raw_sample", audio["bits_per_sample"])), depth)
                                    self.assertEqual(audio["sample_rate"], "48000" if depth == 24 else "44100")
                                else:
                                    expected = {"m4a": "aac", "opus": "opus", "ogg": "vorbis"}
                                    self.assertEqual(audio["codec_name"], expected[fmt])
                    self.assertEqual(extract.call_count, sum(map(len, main.QUALITIES.values())))
            finally:
                server.shutdown()
                server.server_close()


if __name__ == "__main__":
    unittest.main()
