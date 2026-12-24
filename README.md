# Dub

Dub accepts single YouTube video links and estimates BPM automatically when audio is available.
FastAPI backend, yt-dlp for fetching, ffmpeg for conversion, one static page for the UI.

Use it only for media you own, that is licensed for reuse, or that you have
permission to download. You are responsible for following YouTube's Terms of
Service and copyright law.

## Run locally

    # Use Python 3.12 with FFmpeg, ffprobe and Deno on PATH
    python -m venv .venv && source .venv/bin/activate
    pip install -r requirements.txt
    uvicorn app.main:app --reload

Open http://localhost:8000.

## Run with Docker

    docker build -t dub .
    docker run -p 8000:8000 dub

## How it works

The deployed app runs from `app/`. A public oEmbed preview does not establish download permission. Dub checks the source once during conversion. When YouTube refuses access, Dub reports the failure. Rate limits trigger a cooldown. A preview service outage leaves the title unverified.

Tempo detection uses up to 60 seconds of audio, analyzing repeating onsets between 60 and 200 BPM. Very short clips and weak rhythms may have no estimate. Half-time and double-time are possible. The meter measures tempo without changing playback speed. Lossless formats preserve the decoded signal at the selected settings and cannot restore detail missing from the source.

## Maintainer notes

- The live Docker entry point is `app.main:app`; its page is `app/static/index.html`.
- Root `main.py`, `index.html`, and `dub.zip` are legacy snapshots, not inputs to the current Docker or Wrangler entry points. Leave them untouched unless a specific legacy consumer has been ruled out and an archive ref plus file inventory has been recorded. Any later removal should be a separate change verified against the Docker build and Worker entry point.
- Failed background jobs log a fixed stage and category, not the source URL, an upstream error body, or media metadata.

## Offline checks

    pip install httpx
    python -m unittest discover -s tests -v

These tests generate a local signal, exercise all 25 settings and inspect the files with ffprobe. They make no requests to YouTube.

## Formats

- MP3: 128, 192, 256 or 320 kbps (libmp3lame, title and artist tags added)
- WAV: 16-bit / 44.1 kHz, or 24-bit / 48 kHz, stereo
- FLAC and AIFF support 16-bit at 44.1 kHz and 24-bit at 48 kHz.
- M4A uses AAC at 128, 192 or 256 kbps.
- OGG uses Vorbis quality 4, 6 or 8.
- Opus supports 96, 128, 160 or 192 kbps.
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
| DUB_COOKIES_FILE | none | Optional path for private use only. Leave unset on public servers. |
| DUB_TRUST_PROXY | 0 | Set to 1 behind a reverse proxy to use X-Forwarded-For |

## Notes

- The public deployment requires no account. Leave browser cookies and credentials out of deployments.
- Job state is held in memory, so run a single process (no multiple workers).
- Put it behind HTTPS and a reverse proxy before exposing it publicly.

## Deploy on Cloudflare (Containers)

Workers and Pages can't run yt-dlp or ffmpeg, so Dub runs in a Cloudflare
Container with a small Worker in front of it (`index.ts`, `wrangler.jsonc`).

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
