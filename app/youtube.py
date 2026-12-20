"""YouTube-only input, public previews and transport error handling for Dub."""
from __future__ import annotations

import json
import logging
import math
import re
import threading
import time
from email.utils import parsedate_to_datetime
from http.client import HTTPException as TransportError
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import urlopen

import yt_dlp
from fastapi import HTTPException
from yt_dlp.networking.exceptions import HTTPError as ExtractorHTTPError
from yt_dlp.utils import DownloadCancelled

log = logging.getLogger("uvicorn.error")
HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"}
BAD_LINK = "Paste a link to one YouTube video, Short or song."
LIMITED = "YouTube is rate-limiting Dub. Please try again later."
REFUSED = "YouTube refused Dub’s request for this video. No file was created."


def clean_url(raw: str) -> str:
    """Keep the video ID only. Never send playlists, credentials or arbitrary URLs."""
    raw = raw.strip()
    if not raw or len(raw) > 4096:
        raise HTTPException(400, BAD_LINK)
    try:
        parsed = urlsplit(raw if "://" in raw else "https://" + raw)
        if parsed.scheme not in {"http", "https"} or parsed.username is not None or parsed.port:
            raise ValueError
        path = parsed.path.rstrip("/")
        video_id = ""
        if parsed.hostname == "youtu.be":
            video_id = path.removeprefix("/")
        elif parsed.hostname in HOSTS:
            if path == "/watch":
                video_id, = parse_qs(parsed.query).get("v", [])
            elif path.startswith(("/shorts/", "/embed/", "/live/", "/v/")):
                video_id = path.split("/", 2)[-1]
        if not re.fullmatch(r"[a-zA-Z0-9_-]{11}", video_id):
            raise ValueError
    except ValueError:
        raise HTTPException(400, BAD_LINK) from None
    return "https://www.youtube.com/watch?v=" + video_id


# Preview and media are separate resources. Never loop on a refusal.
_lock = threading.Lock()
_paused_until = {"preview": 0.0, "media": 0.0}
_previews: dict[str, tuple[float, dict]] = {}


def pause(resource, retry_after):
    try:
        seconds = int(retry_after)
    except (TypeError, ValueError, OverflowError):
        try:
            seconds = parsedate_to_datetime(retry_after).timestamp() - time.time()
        except (TypeError, ValueError, OverflowError, AttributeError):
            seconds = 300
    with _lock:
        _paused_until[resource] = max(_paused_until[resource], time.monotonic() + max(1, seconds))
    log.info("dub cooldown scope=%s seconds=%d", resource, remaining(resource))


def remaining(resource):
    with _lock:
        return max(0, math.ceil(_paused_until[resource] - time.monotonic()))


def check_available(resource):
    wait = remaining(resource)
    if wait:
        raise HTTPException(429, LIMITED, headers={"Retry-After": str(wait)})


def preview(url: str) -> dict:
    """Use YouTube's public oEmbed endpoint. No player or media request here."""
    with _lock:
        cached = _previews.get(url)
        if cached and cached[0] > time.monotonic():
            return cached[1]
    check_available("preview")
    endpoint = "https://www.youtube.com/oembed?" + urlencode({"url": url, "format": "json"})
    try:
        with urlopen(endpoint, timeout=8) as response:
            data = json.loads(response.read(65536))
        if not isinstance(data, dict) or not isinstance(data.get("title"), str):
            raise ValueError
    except HTTPError as exc:
        exc.close()
        log.info("dub preview upstream_http=%d", exc.code)
        if exc.code == 429:
            pause("preview", exc.headers.get("Retry-After"))
            check_available("preview")
        if exc.code < 500:
            raise HTTPException(422, "YouTube didn’t provide a public preview for this video.") from None
        data = {}
    except (ValueError, OSError, TransportError) as exc:
        log.info("dub preview failure=%s", type(exc).__name__)
        data = {}

    # oEmbed doesn't promise a duration, stream availability or supported heights.
    info = {
        "title": data.get("title") or "YouTube video " + url[-11:],
        "preview_available": bool(data.get("title")),
        "uploader": data.get("author_name") or "",
        "thumbnail": "https://i.ytimg.com/vi/" + url[-11:] + "/hqdefault.jpg",
        "duration": None, "heights": [], "is_live": None, "too_long": None,
    }
    if not info["preview_available"]:
        return info
    with _lock:
        if len(_previews) >= 128:
            _previews.pop(next(iter(_previews)))
        _previews[url] = (time.monotonic() + 120, info)
    return info


class SourceStopped(DownloadCancelled):
    """Static public messages only."""


class Downloader(yt_dlp.YoutubeDL):
    stopped = None

    def urlopen(self, request):
        if self.stopped:
            raise SourceStopped(self.stopped)
        if remaining("media"):
            raise SourceStopped(LIMITED)
        try:
            return super().urlopen(request)
        except ExtractorHTTPError as exc:
            if exc.status not in (401, 403, 429):
                raise
            log.info("dub media upstream_http=%d", exc.status)
            if exc.status == 429:
                pause("media", exc.response.headers.get("Retry-After"))
            exc.close()
            self.stopped = LIMITED if exc.status == 429 else REFUSED
            raise SourceStopped(self.stopped) from None


class QuietLog:
    """Suppress raw extractor output, which can contain URLs and user input."""
    def debug(self, message):
        pass

    warning = error = debug
