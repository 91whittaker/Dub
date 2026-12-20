# Dub

A small web app that converts a YouTube link to MP3, WAV or MP4.
FastAPI backend, yt-dlp for fetching, ffmpeg for conversion, one static page for the UI.

Use it only for media you own, that is licensed for reuse, or that you have
permission to download. You are responsible for following YouTube's Terms of
Service and copyright law.

## Run locally

    # needs Python 3.10+ and ffmpeg on your PATH
    python -m venv .venv && source .venv/bin/activate
    pip install -r requirements.txt
    uvicorn app.main:app --reload

Open http://localhost:8000.

## Run with Docker

    docker build -t dub .
    docker run -p 8000:8000 dub

## Formats

- MP3: 128, 192, 256 or 320 kbps (libmp3lame, title and artist tags added)
- WAV: 16-bit / 44.1 kHz, or 24-bit / 48 kHz, stereo
- MP4: 360p to 1080p, or best available. H.264 is preferred for compatibility.

## Settings (environment variables)

| Variable | Default | Meaning |
| --- | --- | --- |
| DUB_WORK_DIR | /tmp/dub-jobs | Where files are written |
| DUB_JOB_TTL | 1800 | Seconds a finished file is kept |
| DUB_MAX_DURATION | 10800 | Longest video allowed, in seconds |
| DUB_RATE_LIMIT | 10 | Jobs per IP per window |
| DUB_RATE_WINDOW | 600 | Window length in seconds |
| DUB_WORKERS | 2 | Simultaneous conversions |
| DUB_COOKIES_FILE | none | Path to a cookies.txt (see below) |
| DUB_TRUST_PROXY | 0 | Set to 1 behind a reverse proxy to use X-Forwarded-For |

## Notes

- YouTube changes often. If downloads start failing, run `pip install -U yt-dlp`.
- Servers in data centers are sometimes asked to prove they are not bots. If you
  see that error, export a cookies.txt from a browser you are signed in with
  and set DUB_COOKIES_FILE. Use a throwaway account, not your main one.
- Job state is held in memory, so run a single process (no multiple workers).
- Put it behind HTTPS and a reverse proxy before exposing it publicly.

## Deploy on Cloudflare (Containers)

Workers and Pages can't run yt-dlp or ffmpeg, so Dub runs in a Cloudflare
Container with a small Worker in front of it (`src/index.ts`, `wrangler.jsonc`).

1. Push this folder to a GitHub repo.
2. In the Cloudflare dashboard, go to Workers & Pages, create a Worker from
   that repo, and set the deploy command to `npx wrangler deploy`.
   Workers Builds builds the Dockerfile for you. From a computer you can
   instead run `npm install && npx wrangler deploy` with Docker running.
3. Wait several minutes after the first deploy before testing.

Things to know:

- Containers need a paid Workers plan. Check current pricing and limits.
- `max_instances` is 1 on purpose: job state lives in memory.
- Files vanish when the container sleeps or restarts. That is fine for a
  30-minute download window, but an in-progress job will be lost.
- If wrangler rejects the `exports` block, replace it with
  `"migrations": [{ "tag": "v1", "new_sqlite_classes": ["DubContainer"] }]`.
- YouTube often blocks data-center IPs. Expect "prove you are not a bot"
  errors from Cloudflare's network; a cookies file may help but is hard to
  supply here without baking it into the image. Test one link early.
