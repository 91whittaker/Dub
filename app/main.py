"""Dub: convert a YouTube link to MP3, WAV or MP4.

Run:  uvicorn app.main:app --reload
Needs: ffmpeg on PATH, and `pip install -r requirements.txt`.

Use it only for media you own, that is licensed for reuse, or that you
have permission to download. Downloading other content may breach
YouTube's Terms of Service or copyright law.
"""
from __future__ import annotations

import logging
import os
import re
import shutil
import subprocess
import threading
import time
import uuid
from collections import defaultdict, deque
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Literal
from urllib.parse import urlparse

import yt_dlp
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

# ---------------------------------------------------------------- config
BASE_DIR = Path(__file__).parent
WORK_DIR = Path(os.environ.get("DUB_WORK_DIR", "/tmp/dub-jobs"))
MAX_DURATION = int(os.environ.get("DUB_MAX_DURATION", 3 * 3600))  # seconds
JOB_TTL = int(os.environ.get("DUB_JOB_TTL", 30 * 60))  # seconds kept on disk
RATE_LIMIT = int(os.environ.get("DUB_RATE_LIMIT", 10))  # jobs per window per IP
RATE_WINDOW = int(os.environ.get("DUB_RATE_WINDOW", 600))  # seconds
WORKERS = int(os.environ.get("DUB_WORKERS", 2))
COOKIES_FILE = os.environ.get("DUB_COOKIES_FILE")  # optional, see README
TRUST_PROXY = os.environ.get("DUB_TRUST_PROXY") == "1"

ALLOWED_HOSTS = {
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "music.youtube.com",
    "youtu.be",
}

QUALITIES = {
    "mp3": {"128", "192", "256", "320"},
    "wav": {"16-44", "24-48"},
    "mp4": {"360", "480", "720", "1080", "best"},
}
MEDIA_TYPES = {"mp3": "audio/mpeg", "wav": "audio/wav", "mp4": "video/mp4"}

WORK_DIR.mkdir(parents=True, exist_ok=True)
app = FastAPI(title="Dub", docs_url=None, redoc_url=None)
pool = ThreadPoolExecutor(max_workers=WORKERS)
jobs: dict[str, dict] = {}
jobs_lock = threading.Lock()
hits: dict[tuple[str, str], deque] = defaultdict(deque)


# ---------------------------------------------------------------- models
class InfoRequest(BaseModel):
    url: str


class JobRequest(BaseModel):
    url: str
    format: Literal["mp3", "wav", "mp4"]
    quality: str


# ---------------------------------------------------------------- helpers
def client_ip(request: Request) -> str:
    if TRUST_PROXY:
        forwarded = request.headers.get("x-forwarded-for", "")
        if forwarded:
            return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def check_rate(request: Request, bucket: str, limit: int) -> None:
    key = (client_ip(request), bucket)
    now = time.time()
    q = hits[key]
    while q and now - q[0] > RATE_WINDOW:
        q.popleft()
    if len(q) >= limit:
        raise HTTPException(429, "Too many requests. Wait a few minutes and try again.")
    q.append(now)


def clean_url(raw: str) -> str:
    raw = raw.strip()
    parsed = urlparse(raw if "://" in raw else f"https://{raw}")
    host = (parsed.hostname or "").lower()
    if parsed.scheme not in ("http", "https") or host not in ALLOWED_HOSTS:
        raise HTTPException(400, "Paste a YouTube link, like https://youtu.be/…")
    return parsed.geturl()


def safe_name(title: str) -> str:
    name = re.sub(r'[\\/:*?"<>|\x00-\x1f]+', " ", title)
    name = re.sub(r"\s+", " ", name).strip(" .")
    return name[:120] or "download"


def friendly_error(exc: Exception) -> str:
    text = str(exc)
    if "Sign in to confirm" in text or "not a bot" in text:
        return "YouTube is asking this server to prove it is not a bot. The host needs a cookies file (see README)."
    if "Private video" in text:
        return "That video is private."
    if "age" in text.lower() and "confirm" in text.lower():
        return "That video is age-restricted and can't be fetched without a signed-in session."
    if "unavailable" in text.lower():
        return "That video is unavailable in this region or has been removed."
    if "Requested format is not available" in text:
        return "That quality isn't available for this video. Pick a lower one."
    return "Couldn't process that video. Check the link and try again."


def base_opts() -> dict:
    opts = {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "socket_timeout": 20,
        "retries": 3,
        "max_filesize": 2 * 1024**3,
    }
    if COOKIES_FILE:
        opts["cookiefile"] = COOKIES_FILE
    return opts


def update(job_id: str, **fields) -> None:
    with jobs_lock:
        if job_id in jobs:
            jobs[job_id].update(fields)


def progress_hook(job_id: str):
    def hook(d: dict) -> None:
        if d.get("status") != "downloading":
            return
        total = d.get("total_bytes") or d.get("total_bytes_estimate")
        if not total:
            return
        pct = min(88.0, d.get("downloaded_bytes", 0) / total * 88.0)
        with jobs_lock:
            job = jobs.get(job_id)
            if job and pct > job["progress"]:  # never move backwards
                job["progress"] = round(pct, 1)

    return hook


# ---------------------------------------------------------------- work
def convert_audio(src: Path, out: Path, fmt: str, quality: str, meta: dict) -> None:
    cmd = ["ffmpeg", "-y", "-i", str(src), "-vn", "-ac", "2"]
    if fmt == "mp3":
        cmd += ["-codec:a", "libmp3lame", "-b:a", f"{quality}k"]
        if meta.get("title"):
            cmd += ["-metadata", f"title={meta['title']}"]
        if meta.get("uploader"):
            cmd += ["-metadata", f"artist={meta['uploader']}"]
    elif quality == "24-48":
        cmd += ["-ar", "48000", "-c:a", "pcm_s24le"]
    else:
        cmd += ["-ar", "44100", "-c:a", "pcm_s16le"]
    cmd.append(str(out))
    try:
        subprocess.run(cmd, capture_output=True, check=True, timeout=1800)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as exc:
        raise RuntimeError("Conversion failed") from exc


def run_job(job_id: str, url: str, fmt: str, quality: str) -> None:
    folder = WORK_DIR / job_id
    folder.mkdir(parents=True, exist_ok=True)
    try:
        update(job_id, status="downloading")
        opts = base_opts()
        opts["progress_hooks"] = [progress_hook(job_id)]

        if fmt == "mp4":
            cap = "" if quality == "best" else f"[height<={quality}]"
            opts.update(
                {
                    "format": (
                        f"bv*{cap}[vcodec^=avc1]+ba[ext=m4a]/"
                        f"bv*{cap}+ba/b{cap}/b"
                    ),
                    "merge_output_format": "mp4",
                    "outtmpl": str(folder / "media.%(ext)s"),
                }
            )
        else:
            opts.update(
                {"format": "bestaudio/best", "outtmpl": str(folder / "media.%(ext)s")}
            )

        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(url, download=False)
            if info.get("is_live"):
                raise ValueError("Live streams can't be converted.")
            if (info.get("duration") or 0) > MAX_DURATION:
                hours = MAX_DURATION / 3600
                raise ValueError(f"Videos longer than {hours:g} hours aren't supported.")
            ydl.process_ie_result(info, download=True)

        title = safe_name(info.get("title", ""))
        media = next(iter(sorted(folder.glob("media.*"))), None)
        if media is None:
            raise RuntimeError("No file was produced")

        final = folder / f"{title}.{fmt}"
        if fmt == "mp4":
            media.rename(final) if media.suffix == ".mp4" else convert_to_mp4(media, final)
        else:
            update(job_id, status="converting", progress=90)
            convert_audio(media, final, fmt, quality, info)
            media.unlink(missing_ok=True)

        update(
            job_id,
            status="done",
            progress=100,
            filename=final.name,
            size=final.stat().st_size,
        )
    except ValueError as exc:
        update(job_id, status="error", error=str(exc))
    except Exception as exc:  # noqa: BLE001 - surface a friendly message
        update(job_id, status="error", error=friendly_error(exc))
        shutil.rmtree(folder, ignore_errors=True)


def convert_to_mp4(src: Path, out: Path) -> None:
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-i", str(src), "-c", "copy", str(out)],
            capture_output=True,
            check=True,
            timeout=1800,
        )
        src.unlink(missing_ok=True)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as exc:
        raise RuntimeError("Conversion failed") from exc


def janitor() -> None:
    while True:
        time.sleep(60)
        cutoff = time.time() - JOB_TTL
        with jobs_lock:
            expired = [i for i, j in jobs.items() if j["created"] < cutoff]
            for job_id in expired:
                jobs.pop(job_id, None)
        for job_id in expired:
            shutil.rmtree(WORK_DIR / job_id, ignore_errors=True)


threading.Thread(target=janitor, daemon=True).start()


# ---------------------------------------------------------------- routes
@app.get("/api/health")
def health() -> dict:
    return {"ok": True, "ffmpeg": shutil.which("ffmpeg") is not None}


# One-shot, data-minimized diagnostics for the licensed Blender test clip only.
_DIAG_URL = "https://www.youtube.com/watch?v=WhWc3b3KhnY"
_diag_lock = threading.Lock()
_diag_used = False


class _DiagnosticLog:
    def __init__(self):
        self.events = set()

    def _record(self, message):
        message = message.lower()
        groups = (
            ("explicit_bot_gate", ("not a bot", "confirm you’re not a bot")),
            ("explicit_sign_in", ("sign in to confirm", "login required")),
            ("http_denial_warning", ("http error 401", "http error 403", "http error 429")),
            ("player_response_missing", ("failed to extract any player response",)),
            ("javascript_runtime", ("javascript runtime", "js runtime", "javascript challenge")),
            ("network_warning", ("timed out", "certificate verify", "connection reset", "name resolution")),
            ("extractor_warning", ("unable to extract", "failed to parse", "unsupported")),
        )
        matched = {category for category, labels in groups if any(label in message for label in labels)}
        self.events.update(matched or {"other"})

    def debug(self, message):
        pass

    def warning(self, message):
        self._record(message)

    def error(self, message):
        self._record(message)


def _diagnostic_info(url, options):
    log = _DiagnosticLog()
    codes = set()
    classes = set()
    result = "ok"

    class DiagnosticDownloader(yt_dlp.YoutubeDL):
        def urlopen(self, request):
            try:
                response = super().urlopen(request)
            except Exception as exc:
                classes.add(type(exc).__name__)
                status = getattr(exc, "status", getattr(exc, "code", None))
                if type(status) is int and 100 <= status <= 599:
                    codes.add(status)
                raise
            status = getattr(response, "status", None)
            if type(status) is int and 100 <= status <= 599:
                codes.add(status)
            return response

    try:
        with DiagnosticDownloader({**options, "logger": log, "no_warnings": False}) as ydl:
            return ydl.extract_info(url, download=False)
    except Exception as exc:
        result = type(exc).__name__
        raise
    finally:
        logging.getLogger("uvicorn.error").info(
            "dub_extractor_diagnostic runtime_deno=%s http=%s transport=%s warnings=%s result=%s",
            bool(shutil.which("deno")), sorted(codes), sorted(classes), sorted(log.events), result,
        )


@app.post("/api/info")
def info(body: InfoRequest, request: Request) -> dict:
    check_rate(request, "info", RATE_LIMIT * 3)
    url = clean_url(body.url)
    global _diag_used
    diagnose = False
    if url == _DIAG_URL:
        with _diag_lock:
            diagnose = not _diag_used
            _diag_used = True
    options = {**base_opts(), "skip_download": True}
    try:
        if diagnose:
            data = _diagnostic_info(url, options)
        else:
            with yt_dlp.YoutubeDL(options) as ydl:
                data = ydl.extract_info(url, download=False)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(422, friendly_error(exc)) from exc

    heights = sorted(
        {
            f["height"]
            for f in data.get("formats", [])
            if f.get("height") and f.get("vcodec") not in (None, "none")
        }
    )
    duration = data.get("duration") or 0
    return {
        "title": data.get("title", "Untitled"),
        "uploader": data.get("uploader") or data.get("channel") or "",
        "duration": duration,
        "thumbnail": data.get("thumbnail"),
        "heights": heights,
        "is_live": bool(data.get("is_live")),
        "too_long": duration > MAX_DURATION,
    }


@app.post("/api/jobs")
def create_job(body: JobRequest, request: Request) -> dict:
    check_rate(request, "jobs", RATE_LIMIT)
    url = clean_url(body.url)
    if body.quality not in QUALITIES[body.format]:
        raise HTTPException(400, "Unsupported quality for that format.")
    job_id = uuid.uuid4().hex
    with jobs_lock:
        jobs[job_id] = {
            "status": "queued",
            "progress": 0,
            "created": time.time(),
            "format": body.format,
        }
    pool.submit(run_job, job_id, url, body.format, body.quality)
    return {"id": job_id}


@app.get("/api/jobs/{job_id}")
def job_status(job_id: str) -> dict:
    with jobs_lock:
        job = jobs.get(job_id)
        if not job:
            raise HTTPException(404, "This job has expired. Start again.")
        return {k: v for k, v in job.items() if k != "created"}


@app.get("/api/jobs/{job_id}/file")
def job_file(job_id: str):
    with jobs_lock:
        job = jobs.get(job_id)
    if not job or job.get("status") != "done":
        raise HTTPException(404, "File not ready or expired.")
    path = WORK_DIR / job_id / job["filename"]
    if not path.exists():
        raise HTTPException(404, "File not ready or expired.")
    return FileResponse(
        path, filename=job["filename"], media_type=MEDIA_TYPES[job["format"]]
    )


app.mount("/", StaticFiles(directory=BASE_DIR / "static", html=True), name="static")
