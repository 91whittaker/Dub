import io
import subprocess
import tempfile
import unittest
import wave
from pathlib import Path
from unittest.mock import patch

import numpy as np
from fastapi.testclient import TestClient

from app import local_files
from app.main import app, hits

HEADERS={"content-type":"application/octet-stream"}

class LocalFileTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        n=48000
        t=np.arange(10*n)/n
        x=.5*np.sin(2*np.pi*52*t)*np.exp(-45*(t%.5))
        x+=.2*np.sin(2*np.pi*7200*t)*np.exp(-170*((t-.125)%.25))
        bio=io.BytesIO()
        with wave.open(bio,"wb") as f:
            f.setparams((1,2,n,0,"NONE","not compressed"))
            f.writeframes((32767*x).astype("<i2").tobytes())
        cls.wav=bio.getvalue()

    def setUp(self):
        hits.clear()
        self.client=TestClient(app)

    def test_find_bpm_and_remove_upload(self):
        with tempfile.TemporaryDirectory() as parent:
            make = tempfile.mkdtemp
            with patch.object(local_files.tempfile,"mkdtemp",side_effect=lambda **kw: make(dir=parent,prefix=kw["prefix"])):
                r=self.client.post("/api/file/bpm",content=self.wav,headers=HEADERS)
            self.assertEqual(r.status_code,200,r.text)
            self.assertAlmostEqual(r.json()["bpm"],120,delta=1)
            self.assertEqual(r.json()["frequency_analysis"]["sample_rate_hz"],48000)
            self.assertFalse(list(Path(parent).iterdir()))

    def test_convert_and_cleanup_after_response(self):
        with tempfile.TemporaryDirectory() as parent:
            make = tempfile.mkdtemp
            with patch.object(local_files.tempfile,"mkdtemp",side_effect=lambda **kw: make(dir=parent,prefix=kw["prefix"])):
                r=self.client.post("/api/file/convert?format=flac&quality=24-48",content=self.wav,headers=HEADERS)
            self.assertEqual(r.status_code,200,r.text[:400] if r.status_code!=200 else "")
            self.assertTrue(r.content.startswith(b"fLaC"))
            self.assertFalse(list(Path(parent).iterdir()))
            self.assertEqual(r.headers["cache-control"],"no-store")

    def test_file_conversion_audio_and_video(self):
        mp3=self.client.post("/api/file/convert?format=mp3&quality=192",content=self.wav,headers=HEADERS)
        self.assertEqual(mp3.status_code,200)
        self.assertEqual(mp3.headers["content-type"],"audio/mpeg")
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"fixture.mp4"
            subprocess.run(["ffmpeg","-v","error","-f","lavfi","-i","color=blue:s=160x120:d=1",
                            "-c:v","libx264","-threads","1",str(p)],check=True,capture_output=True,timeout=10)
            r=self.client.post("/api/file/convert?format=mp4&quality=360",content=p.read_bytes(),headers=HEADERS)
        self.assertEqual(r.status_code,200,r.text if r.status_code!=200 else "")
        self.assertIn(b"ftyp",r.content[:32])

    def test_streaming_webm_without_container_duration(self):
        with tempfile.TemporaryDirectory() as d:
            recording = Path(d) / "recording.webm"
            subprocess.run(
                ["ffmpeg", "-v", "error", "-i", "pipe:0", "-c:a", "libopus",
                 "-live", "1", str(recording)],
                input=self.wav, check=True, capture_output=True, timeout=10,
            )
            data = recording.read_bytes()
            probe = subprocess.run(
                ["ffprobe", "-v", "error", "-show_entries", "format=duration",
                 "-of", "default=nw=1:nk=1", str(recording)],
                check=True, capture_output=True, timeout=10,
            )
            self.assertIn(probe.stdout.strip(), (b"", b"N/A"))
        r = self.client.post("/api/file/bpm", content=data, headers=HEADERS)
        self.assertEqual(r.status_code, 200, r.text)
        self.assertAlmostEqual(r.json()["bpm"], 120, delta=1)
        r = self.client.post("/api/file/convert?format=wav&quality=16-44", content=data, headers=HEADERS)
        self.assertEqual(r.status_code, 200, r.text if r.status_code != 200 else "")
        self.assertTrue(r.content.startswith(b"RIFF"))
        with patch.object(local_files, "TIME_CAP", 1):
            r = self.client.post("/api/file/bpm", content=data, headers=HEADERS)
        self.assertEqual(r.status_code, 413)

    def test_invalid_and_oversized_inputs(self):
        r=self.client.post("/api/file/bpm",content=b"not media",headers=HEADERS)
        self.assertEqual(r.status_code,422)
        with patch.object(local_files,"BYTE_CAP",8):
            r=self.client.post("/api/file/bpm",content=b"123456789",headers=HEADERS)
        self.assertEqual(r.status_code,413)
        r=self.client.post("/api/file/convert?format=mp4&quality=360",content=self.wav,headers=HEADERS)
        self.assertEqual(r.status_code,422)
        self.assertEqual(self.client.post("/api/file/bpm",content=b"").status_code,415)

    def test_home_exposes_all_three_tools(self):
        page=self.client.get("/").text
        for item in ("Find BPM","Convert a file","YouTube link",'type="file"'):
            self.assertIn(item,page)
