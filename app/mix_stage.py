"""Serve Mix Stage beneath /mix-stage, leaving Dub's existing routes intact."""
from __future__ import annotations

import json
import os
import re
from pathlib import Path
from urllib.request import Request, urlopen

from fastapi import FastAPI, HTTPException
from fastapi.responses import Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from .mix_stage_rooms import mount_rooms
from .mix_stage_vst3_pilot import mount_vst3_pilot


PREFIX = "/mix-stage"
ROOT = Path(__file__).parent / "static" / "mix-stage"
PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.1/full/"
FFMPEG = "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm/"
SCIPY = "scipy-1.17.0-cp314-cp314-pyemscripten_2026_0_wasm32.whl"
ASSETS = {
    **{name: PYODIDE + name for name in (
        "pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm",
        "pyodide-lock.json", "python_stdlib.zip",
        "numpy-2.4.3-cp314-cp314-pyemscripten_2026_0_wasm32.whl",
    )},
    **{name: FFMPEG + name for name in ("ffmpeg-core.js", "ffmpeg-core.wasm")},
    SCIPY: "https://api.anaconda.org/download/pyodide/scipy/1.17.0/" + SCIPY,
}


class BrowserLocalFiles(StaticFiles):
    async def get_response(self, path, scope):
        response = await super().get_response(path, scope)
        if path == "dub-exact-worker.js":
            policy = "connect-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval'; worker-src 'self'; frame-src 'none'"
        else:
            frames = "'self'" if path in (".", "index.html") else "'none'"
            connect = "'self'" if path in (".", "index.html") else "'none'"
            policy = f"connect-src {connect}; frame-src {frames}; form-action 'none'; media-src 'self' blob:; worker-src 'self' blob:"
        response.headers["Content-Security-Policy"] = policy
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Cache-Control"] = "no-cache"
        # Render provides the exact checked-out Git SHA. Do not publish an
        # unverified hash when running the source locally.
        commit = os.getenv("RENDER_GIT_COMMIT", "").strip().lower()
        if re.fullmatch(r"[0-9a-f]{40}", commit):
            response.headers["X-Dub-Revision"] = commit
        return response


def mount_mix_stage(app: FastAPI, *, room_client_identity=None) -> None:
    mount_rooms(app, client_identity=room_client_identity)
    mount_vst3_pilot(app)
    @app.get(PREFIX + "/dub-runtime/{name}", include_in_schema=False)
    def runtime_asset(name: str):
        url = ASSETS.get(name)
        if url is None:
            raise HTTPException(404, "Unknown runtime asset.")
        try:
            upstream = urlopen(Request(url, headers={"Accept-Encoding": "identity"}), timeout=25)
        except OSError:
            raise HTTPException(502, "Dub runtime asset unavailable.") from None
        headers = {"Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff"}
        if name == "pyodide-lock.json":
            try:
                with upstream:
                    lock = json.loads(upstream.read(2 * 1024 * 1024))
                lock["packages"]["scipy"].update(
                    file_name=SCIPY, version="1.17.0",
                    sha256="5d5d3e65e88ac90d61e89f47129533363a0efd82bd5b96b8d7f20dd6bd457ae2",
                )
                return Response(json.dumps(lock), media_type="application/json", headers=headers)
            except (ValueError, KeyError, TypeError, OSError):
                raise HTTPException(502, "Dub runtime manifest unavailable.") from None
        media_type = ("application/wasm" if name.endswith(".wasm") else
                      "application/javascript" if name.endswith((".js", ".mjs")) else
                      "application/octet-stream")

        def body():
            with upstream:
                while chunk := upstream.read(64 * 1024):
                    yield chunk

        return StreamingResponse(body(), media_type=media_type, headers=headers)

    app.mount(PREFIX, BrowserLocalFiles(directory=ROOT, html=True), name="mix-stage")
