"""Dub: convert a YouTube link to audio or video and estimate tempo.

Run:  uvicorn app.main:app --reload
Needs: ffmpeg on PATH, and `pip install -r requirements.txt`.

Use it only for media you own, that is licensed for reuse, or that you
have permission to download. Downloading other content may breach
YouTube's Terms of Service or copyright law.
"""
from __future__ import annotations

import ipaddress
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

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .mix_stage import mount_mix_stage
from .tempo import detect_bpm_readings
from . import frequency, local_files
from .youtube import (
    Downloader, LIMITED, REFUSED, QuietLog, SourceStopped, check_available,
    clean_url, pause, preview, remaining,
)

# ---------------------------------------------------------------- config
BASE_DIR = Path(__file__).parent
WORK_DIR = Path(os.environ.get("DUB_WORK_DIR", "/tmp/dub-jobs"))
MAX_DURATION = int(os.environ.get("DUB_MAX_DURATION", 3 * 3600))  # seconds
JOB_TTL = int(os.environ.get("DUB_JOB_TTL", 30 * 60))  # seconds kept on disk
RATE_LIMIT = int(os.environ.get("DUB_RATE_LIMIT", 10))  # jobs per window per IP
RATE_WINDOW = int(os.environ.get("DUB_RATE_WINDOW", 600))  # seconds
WORKERS = int(os.environ.get("DUB_WORKERS", 2))
COOKIES_FILE = os.environ.get("DUB_COOKIES_FILE")  # optional, see README
def _networks(value: str) -> tuple:
    return tuple(ipaddress.ip_network(part.strip()) for part in value.split(",") if part.strip())


TRUST_PROXY = os.environ.get("DUB_TRUST_PROXY") == "1"
TRUSTED_PROXY_NETWORKS = _networks(os.environ.get("DUB_TRUSTED_PROXY_NETWORKS", "")) if TRUST_PROXY else ()
RENDER_EDGE_HOST = os.environ.get("RENDER_EXTERNAL_HOSTNAME", "").lower()
# Opt in only on a verified Render free web service that cannot receive
# private-network connections; reassess before changing hosting or plan.
RENDER_EDGE_IPS = (
    os.environ.get("DUB_RENDER_EDGE_MODE") == "free-web-v1"
    and os.environ.get("RENDER", "").lower() == "true"
    and RENDER_EDGE_HOST.endswith(".onrender.com")
)
RENDER_PRIVATE_PEERS = _networks("10.0.0.0/8,172.16.0.0/12,192.168.0.0/16,fc00::/7")


QUALITIES = {
    "mp3": {"128", "192", "256", "320"},
    "wav": {"16-44", "24-48"},
    "flac": {"16-44", "24-48"},
    "m4a": {"128", "192", "256"},
    "aiff": {"16-44", "24-48"},
    "ogg": {"4", "6", "8"},
    "opus": {"96", "128", "160", "192"},
    "mp4": {"360", "480", "720", "1080", "best"},
}
MEDIA_TYPES = {
    "mp3": "audio/mpeg", "wav": "audio/wav", "mp4": "video/mp4",
    "flac": "audio/flac", "m4a": "audio/mp4", "aiff": "audio/aiff",
    "ogg": "audio/ogg", "opus": "audio/ogg",
}

WORK_DIR.mkdir(parents=True, exist_ok=True)
app = FastAPI(title="Dub", docs_url=None, redoc_url=None)
pool = ThreadPoolExecutor(max_workers=WORKERS)
jobs: dict[str, dict] = {}
jobs_lock = threading.Lock()
media_fetch_lock = threading.Lock()
active_videos: set[str] = set()
rate_lock = threading.Lock()
hits: dict[tuple[str, str], deque] = defaultdict(deque)
last_rate_sweep = 0.0
rate_identity_modes: set[str] = set()


# ---------------------------------------------------------------- models
class InfoRequest(BaseModel):
    url: str


class JobRequest(BaseModel):
    url: str
    format: Literal["mp3", "wav", "mp4", "flac", "m4a", "aiff", "ogg", "opus"]
    quality: str


# ---------------------------------------------------------------- helpers
def _parse_ip(value: str):
    if not value or "%" in value or len(value) > 45:
        return None
    try:
        address = ipaddress.ip_address(value)
    except ValueError:
        return None
    return getattr(address, "ipv4_mapped", None) or address


def _in_networks(address, networks) -> bool:
    return address is not None and any(address.version == net.version and address in net for net in networks)


def _bounded_forwarded_hops(request: Request) -> list[str]:
    raw = request.headers.getlist("x-forwarded-for")
    if len(raw) != 1 or len(raw[0]) > 2048:
        return []
    hops = raw[0].split(",")
    return hops if len(hops) <= 16 else []


def _configured_proxy_client(peer, hops):
    if _in_networks(peer, TRUSTED_PROXY_NETWORKS):
        for hop in reversed(hops):
            address = _parse_ip(hop.strip())
            if address is None:
                break
            if not _in_networks(address, TRUSTED_PROXY_NETWORKS):
                return str(address)
    return None


def room_client_identity(request: Request) -> str:
    peer_text = request.client.host if request.client else "unknown"
    peer = _parse_ip(peer_text)
    return _configured_proxy_client(peer, _bounded_forwarded_hops(request)) or (
        str(peer) if peer is not None else peer_text
    )


def _client_identity(request: Request) -> tuple[str, str]:
    peer_text = request.client.host if request.client else "unknown"
    peer = _parse_ip(peer_text)
    hops = _bounded_forwarded_hops(request)
    if (
        RENDER_EDGE_IPS and hops
        and _in_networks(peer, RENDER_PRIVATE_PEERS)
        and [h.lower() for h in request.headers.getlist("host")] == [RENDER_EDGE_HOST]
    ):
        ray = request.headers.getlist("cf-ray")
        sources = request.headers.getlist("cf-connecting-ip")
        edge_ip = _parse_ip(sources[0].strip()) if len(sources) == 1 else None
        first_hop = _parse_ip(hops[0].strip())
        # Render documents the first address as the client; additionally
        # require the Cloudflare edge's independent client address to agree.
        if len(ray) == 1 and re.fullmatch(r"[0-9a-fA-F]{16,32}-[A-Z]{3}", ray[0]):
            if edge_ip is not None and edge_ip.is_global and edge_ip == first_hop:
                return str(edge_ip), "render_edge"
    forwarded = _configured_proxy_client(peer, hops)
    if forwarded:
        return forwarded, "configured_edge"
    return str(peer) if peer is not None else peer_text, "connection"


def client_ip(request: Request) -> str:
    return _client_identity(request)[0]


def check_rate(request: Request, bucket: str, limit: int) -> None:
    global last_rate_sweep
    client, mode = _client_identity(request)
    key = (client, bucket)
    now = time.monotonic()
    with rate_lock:
        if mode not in rate_identity_modes:
            rate_identity_modes.add(mode)
            # No request values or client addresses are written to logs.
            logging.getLogger("uvicorn.error").info("dub rate-limit identity mode=%s", mode)
        if now - last_rate_sweep >= min(60, RATE_WINDOW):
            for stale in [k for k, entries in hits.items() if not entries or now - entries[-1] >= RATE_WINDOW]:
                hits.pop(stale, None)
            last_rate_sweep = now
        q = hits[key]
        while q and now - q[0] >= RATE_WINDOW:
            q.popleft()
        if len(q) >= limit:
            wait = max(1, int(q[0] + RATE_WINDOW - now) + 1)
            raise HTTPException(429, "Dub’s request limit was reached. Please wait.",
                                headers={"Retry-After": str(wait)})
        q.append(now)


def safe_name(title: str) -> str:
    name = re.sub(r'[\\/:*?"<>|\x00-\x1f]+', " ", title)
    name = re.sub(r"\s+", " ", name).strip(" .")
    return name[:120] or "download"


def friendly_error(exc: Exception) -> str:
    text = str(exc)
    if isinstance(exc, SourceStopped):
        return text
    if "HTTP Error 429" in text:
        return LIMITED
    if "HTTP Error 403" in text or "HTTP Error 401" in text:
        return REFUSED
    if "Conversion failed" in text:
        return "The audio or video couldn’t be converted. Try another format."
    if "player response" in text.lower():
        return "Dub couldn’t read the YouTube player response. No file was created."
    if "timed out" in text.lower():
        return "YouTube took too long to respond. Try again later."
    if "Sign in to confirm" in text or "not a bot" in text:
        return "YouTube requires verification for this request. Dub can’t download this video."
    if "Private video" in text:
        return "That video is private."
    if "age" in text.lower() and "confirm" in text.lower():
        return "That video is age-restricted and can't be fetched without a signed-in session."
    if "unavailable" in text.lower():
        return "YouTube says this video is unavailable."
    if "Requested format is not available" in text:
        return "That quality isn't available for this video. Try Best available."
    return "Dub couldn’t finish the conversion. No file was created."


def _job_error_category(exc: Exception, stage: str) -> str:
    """Classify locally, but emit only fixed codes, never user/upstream text."""
    detail = str(exc).lower()
    if "http error 429" in detail or detail == LIMITED.lower():
        return "upstream_rate_limited"
    if any(term in detail for term in ("sign in to confirm", "not a bot", "verification required")):
        return "verification_required"
    if any(term in detail for term in ("http error 401", "http error 403")) or detail == REFUSED.lower():
        return "upstream_refused"
    if "player response" in detail:
        return "player_response_invalid"
    if "requested format is not available" in detail:
        return "format_unavailable"
    if "private video" in detail:
        return "private_source"
    if "age" in detail and "confirm" in detail:
        return "age_restricted"
    if "unavailable" in detail and stage == "fetch":
        return "upstream_unavailable"
    if isinstance(exc, subprocess.TimeoutExpired) or isinstance(exc.__cause__, subprocess.TimeoutExpired) or "timed out" in detail:
        return "conversion_timeout" if stage == "convert" else "upstream_timeout" if stage == "fetch" else "processing_timeout"
    if isinstance(exc, SourceStopped):
        return "source_rejected"
    if detail in ("no file was produced", "empty output") or isinstance(exc, FileNotFoundError) and stage == "output":
        return "no_output"
    if stage == "fetch":
        return "upstream_failed"
    if stage == "convert":
        return "conversion_failed"
    if isinstance(exc, OSError):
        return "storage_failed"
    return "internal_error"


def _log_job_failure(exc: Exception, stage: str) -> None:
    # The class name is allowlisted too; custom classes can use arbitrary names.
    kind = type(exc).__name__
    if kind not in {"DownloadError", "SourceStopped", "RuntimeError", "TimeoutExpired",
                    "CalledProcessError", "FileNotFoundError", "OSError", "ValueError"}:
        kind = "Error"
    logging.getLogger("uvicorn.error").info(
        "dub job failure=%s stage=%s category=%s", kind, stage, _job_error_category(exc, stage),
    )


def base_opts() -> dict:
    opts = {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "socket_timeout": 20,
        "logger": QuietLog(),
        "extractor_retries": 0,
        "retries": 0,
        "fragment_retries": 0,
        "skip_unavailable_fragments": False,
        "max_filesize": 2 * 1024**3,
    }
    if COOKIES_FILE:
        opts["cookiefile"] = COOKIES_FILE
    return opts


def update(job_id: str, **fields) -> None:
    with jobs_lock:
        if job_id in jobs:
            jobs[job_id].update(fields)
            if fields.get("status") in {"done", "error"}:
                jobs[job_id]["finished"] = time.time()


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
def convert_audio(src: Path, out: Path, fmt: str, quality: str, meta: dict, *, local_options=None, local_limit: int = 0) -> None:
    cmd = ["ffmpeg", "-v", "error", "-nostdin", "-y"]
    if local_options:
        cmd += ["-threads", "1", "-filter_threads", "1", *local_options]
    cmd += ["-i", str(src), "-map", "0:a:0", "-vn", "-ac", "2"]
    if local_limit:
        cmd += ["-t", str(local_limit), "-threads", "1", "-map_metadata", "-1"]
    codecs = {"mp3": "libmp3lame", "m4a": "aac", "opus": "libopus"}
    if fmt in codecs:
        cmd += ["-c:a", codecs[fmt], "-b:a", f"{quality}k"]
        if fmt == "opus":
            cmd += ["-ar", "48000"]
    elif fmt == "ogg":
        cmd += ["-c:a", "libvorbis", "-q:a", quality]
    elif fmt in ("wav", "aiff", "flac"):
        high_res = quality == "24-48"
        cmd += ["-ar", "48000" if high_res else "44100"]
        if fmt == "flac":
            cmd += ["-c:a", "flac", "-sample_fmt", "s32" if high_res else "s16",
                    "-bits_per_raw_sample", "24" if high_res else "16"]
        else:
            depth = 24 if high_res else 16
            endian = "be" if fmt == "aiff" else "le"
            cmd += ["-c:a", f"pcm_s{depth}{endian}"]
    else:
        raise ValueError("Unknown audio format")
    for key, value in (("title", meta.get("title")), ("artist", meta.get("uploader"))):
        if value:
            cmd += ["-metadata", f"{key}={value}"]
    if meta.get("bpm") and fmt in {"mp3", "flac", "ogg", "opus"}:
        tag = "TBPM" if fmt == "mp3" else "BPM"
        cmd += ["-metadata", f"{tag}={round(meta['bpm'])}"]
    cmd.append(str(out))
    try:
        subprocess.run(cmd, capture_output=True, check=True, timeout=55 if local_limit else 1800)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as exc:
        raise RuntimeError("Conversion failed") from exc


def run_job(job_id: str, url: str, fmt: str, quality: str) -> None:
    folder = WORK_DIR / job_id
    stage = "prepare"
    try:
        folder.mkdir(parents=True, exist_ok=True)
        update(job_id, status="checking")
        opts = base_opts()
        opts["progress_hooks"] = [progress_hook(job_id)]

        if fmt == "mp4":
            cap = "" if quality == "best" else f"[height<={quality}]"
            opts.update(
                {
                    "format": (
                        f"bv*{cap}[vcodec^=avc1]+ba[ext=m4a]/"
                        f"bv*{cap}+ba/b{cap}"
                    ),
                    "merge_output_format": "mp4",
                    "outtmpl": str(folder / "media.%(ext)s"),
                }
            )
        else:
            opts.update(
                {"format": "bestaudio/best", "outtmpl": str(folder / "media.%(ext)s")}
            )

        # Serialize upstream media across video IDs. Recheck after waiting, not
        # just at submission. Leave analysis and conversion outside this gate.
        stage = "fetch"
        with media_fetch_lock:
            if remaining("media"):
                raise SourceStopped(LIMITED)
            try:
                with Downloader(opts) as ydl:
                    # Resolve exactly once and validate before selecting/downloading streams.
                    info = ydl.extract_info(url, download=False, process=False)
                    if not info or info.get("_type", "video") != "video":
                        raise SourceStopped("Dub needs a single YouTube video.")
                    if info.get("is_live") or info.get("live_status") in ("is_live", "is_upcoming"):
                        raise SourceStopped("Live streams can't be converted.")
                    if (info.get("duration") or 0) > MAX_DURATION:
                        hours = MAX_DURATION / 3600
                        raise SourceStopped(f"Videos longer than {hours:g} hours aren't supported.")
                    update(job_id, status="downloading")
                    ydl.process_ie_result(info, download=True)
            except Exception as exc:
                # Some extractor paths surface a 429 only as a wrapped error.
                # Keep the transport's Retry-After if it already set a pause.
                if friendly_error(exc) == LIMITED and not remaining("media"):
                    pause("media", None)
                raise

        stage = "output"
        title = safe_name(info.get("title", ""))
        files = [p for p in folder.glob("media.*") if p.name.count(".") == 1
                 and p.suffix not in {".part", ".ytdl", ".temp"} and p.stat().st_size]
        if len(files) != 1:
            raise RuntimeError("No file was produced")

        media = files[0]
        stage = "analyze"
        update(job_id, status="analyzing", progress=89)
        stock, consensus = detect_bpm_readings(media, info.get("duration") or 0)
        bpm, alternate, bar_bpm = stock or (None, None, None)
        try:
            frequency_data = frequency.analyze_source(media, info.get("duration") or 0, (bpm, alternate, bar_bpm))
        except Exception as exc:
            logging.getLogger("uvicorn.error").info("dub frequency analysis failure=%s", type(exc).__name__)
            frequency_data = None
        update(job_id, bpm=bpm if stock is not None else consensus, alternate_bpm=alternate, bar_bpm=bar_bpm,
               frequency_analysis=frequency_data, status="converting", progress=91)
        filename = f"{title}.{fmt}"
        final = folder / f"output.{fmt}"
        stage = "convert"
        if fmt == "mp4":
            if media.suffix == ".mp4":
                media.rename(final)
            else:
                convert_to_mp4(media, final)
        else:
            convert_audio(media, final, fmt, quality, {**info, "bpm": bpm})
            media.unlink(missing_ok=True)

        stage = "output"
        if final.stat().st_size == 0:
            raise RuntimeError("Empty output")
        update(
            job_id,
            status="done",
            progress=100,
            filename=filename,
            size=final.stat().st_size,
        )
    except Exception as exc:  # noqa: BLE001 - surface a friendly message
        _log_job_failure(exc, stage)
        update(job_id, status="error", error=friendly_error(exc))
        shutil.rmtree(folder, ignore_errors=True)
    finally:
        with jobs_lock:
            active_videos.discard(url)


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
            expired = [i for i, j in jobs.items() if j.get("finished", float("inf")) < cutoff]
            for job_id in expired:
                jobs.pop(job_id, None)
        for job_id in expired:
            shutil.rmtree(WORK_DIR / job_id, ignore_errors=True)
        # Sweep abandoned uploads if a process or client disconnected mid-response.
        for folder in (WORK_DIR / "file-uploads").glob("dub-upload-*"):
            try:
                if folder.stat().st_mtime < time.time() - 1800:
                    shutil.rmtree(folder, ignore_errors=True)
            except OSError:
                pass


threading.Thread(target=janitor, daemon=True).start()

def verify_learning_storage():
    """Read-only startup probe; never activate experimental weights."""
    logger = logging.getLogger("uvicorn.error")
    try:
        from learning.checkpoint_store import from_environment
        store = from_environment()
        blob = store.load_experimental("joint-extra-trees", "v1",
            "dbead105b871443491ab59fb9b03274eb340cb534274bf17fa2d75d6a198d79c", "joblib")
        logger.info("dub learning storage verified bytes=%d", len(blob))
    except Exception as exc:
        logger.warning("dub learning storage unavailable type=%s", type(exc).__name__)

@app.on_event("startup")
def start_learning_probe():
    threading.Thread(target=verify_learning_storage, daemon=True).start()



# ---------------------------------------------------------------- routes
@app.get("/api/health")
def health() -> dict:
    return {"ok": True, "ffmpeg": shutil.which("ffmpeg") is not None,
            "frequency_analysis": "48khz-multiresolution-v1", "frequency_self_check": frequency.self_check()}


@app.post("/api/file/bpm")
async def find_file_bpm(request: Request):
    return await local_files.execute(request, "bpm")


@app.post("/api/file/convert")
async def convert_file(request: Request, format: str = "", quality: str = "", filename: str = ""):
    return await local_files.execute(request, "convert", format, quality, filename)


@app.post("/api/info")
def info(body: InfoRequest, request: Request) -> dict:
    check_rate(request, "info", RATE_LIMIT * 3)
    return {**preview(clean_url(body.url)), "retry_after": remaining("media")}


@app.post("/api/jobs")
def create_job(body: JobRequest, request: Request, response: Response) -> dict:
    url = clean_url(body.url)
    if body.quality not in QUALITIES[body.format]:
        raise HTTPException(400, "Unsupported quality for that format.")
    check_available("media")
    job_id = uuid.uuid4().hex
    with jobs_lock:
        # One in-flight request per video, including aliases and quality changes.
        # Never give a second caller the first caller's download link.
        if url in active_videos:
            raise HTTPException(409, "Dub is already processing this video. Please wait.")
        check_rate(request, "jobs", RATE_LIMIT)
        active_videos.add(url)
        jobs[job_id] = {
            "status": "queued",
            "progress": 0,
            "created": time.time(),
            "format": body.format,
        }
    try:
        pool.submit(run_job, job_id, url, body.format, body.quality)
    except RuntimeError:
        with jobs_lock:
            active_videos.discard(url)
            jobs.pop(job_id, None)
        raise HTTPException(503, "Dub is restarting. Please try again shortly.") from None
    response.headers["Cache-Control"] = "private, no-store"
    return {"id": job_id}


@app.get("/api/jobs/{job_id}")
def job_status(job_id: str, response: Response) -> dict:
    with jobs_lock:
        job = jobs.get(job_id)
        if not job:
            raise HTTPException(404, "This job has expired. Start again.")
        result = {k: v for k, v in job.items() if k not in {"created", "finished"}}
    if result.get("error") == LIMITED:
        result["retry_after"] = remaining("media")
    response.headers["Cache-Control"] = "private, no-store"
    return result


@app.get("/api/jobs/{job_id}/file")
def job_file(job_id: str):
    with jobs_lock:
        job = jobs.get(job_id)
    if not job or job.get("status") != "done":
        raise HTTPException(404, "File not ready or expired.")
    path = WORK_DIR / job_id / ("output." + job["format"])
    if not path.exists():
        raise HTTPException(404, "File not ready or expired.")
    return FileResponse(
        path, filename=job["filename"], media_type=MEDIA_TYPES[job["format"]],
        headers={"Cache-Control":"private, no-store", "Referrer-Policy":"no-referrer"}
    )


@app.api_route("/favicon.ico", methods=["GET", "HEAD"], include_in_schema=False)
def favicon() -> FileResponse:
    return FileResponse(
        BASE_DIR / "static" / "favicon.ico", media_type="image/x-icon",
        headers={"Cache-Control": "public, max-age=86400"},
    )


mount_mix_stage(app, room_client_identity=room_client_identity)
app.mount("/", StaticFiles(directory=BASE_DIR / "static", html=True), name="static")
