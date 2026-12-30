# Dub

Dub is a browser-based audio viewer and analysis tool. It includes a stereo
spectrum, a rotating 3D frequency history, a whole-track waveform, BPM and
meter estimates, and conversion tools. The backend is FastAPI, with FFmpeg
for conversion and yt-dlp for supported YouTube links.

Try the [public Dub viewer](https://dub-mo3f.onrender.com/#audioViewer).
Use only media you own or have permission to analyze or download. A public
link or playable preview does not grant download rights.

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

## Audio views and data flow

- **Whole-track waveform** shows amplitude over the file's timeline. The live
  spectrum shows level by frequency, not the original time-domain waveform.
- **3D Surface** draws the current stereo spectrum at the front. By default,
  the left channel also gets a scrolling history. Use **Flip channels** to
  give the right channel that history instead. Flip changes the view, not
  playback or stereo channel routing.
- **Full Detail** lets you inspect measured frequency bins. **Peak guide**
  links a prominent reading to the frequency ruler. Optional **Cyan trace**
  is a visual overlay, not another measurement source.
- Stereo playback and the viewer's spectrum processing run in the browser.
  The viewer can precompute low-frequency measurements from a loaded file
  locally. The separate file BPM/meter analysis can upload the selected file
  to the server when it runs; the public page displays its current size and
  duration limits. Server conversion jobs also process media on the server.

Loaded files use several analysis windows. Longer windows resolve more of
the deepest sub-bass; shorter windows keep faster changes visible. Dub
assembles readings into a timestamped front frame. History keeps selected
whole frames, including real bass peaks and quieter frames, and redraws
them as 3D geometry. This allows rotation without replaying a flat image.
The ruler stays fixed when longer-window readings become available. A
frequency span with no usable measurement is not treated as proof of silence.

The history still reduces geometry and selects time rows to stay responsive.
Several measurements can land in one screen pixel. Colors and heights
summarize measured level; optional faint bass-wall texture is decorative
and does not add measurements. The range depends on the file, analysis
window, and browser sample rate. An FFT magnitude display does not
preserve phase or reproduce every sample of the waveform.

## Findings so far

The following are bounded release checks, not general accuracy or
performance guarantees.

| Check | Observed result |
| --- | --- |
| Equal rises across a synthetic stereo spectrum | For a 14.9 dB test rise, the 4 Hz display moved 13.4 dB after shortening its analysis window, versus 1.9 dB in the earlier build. The other tested bands showed the 14.9 dB rise. |
| Relative attack timing in a synthetic test | The spread between tested bands narrowed from roughly 450 ms to 130 ms. This still does not meet a one-display-frame target. Different bands in real music need not rise together. |
| Front-to-history continuity | The history now keeps real bass peak and quiet frames at their timestamps. It does not simply keep every other row, nor does it retain every front frame. |
| Stereo WebGL history regression | In a quiet-bass browser test, an earlier build uploaded five of seven selected history rows. The updated build uploaded all eight selected rows in the follow-up run without changing the tested geometry heights. The runs used separate browser captures; these counts describe each run. |
| Silence and quiet bass | The controlled silent rows stayed at baseline, and actively measured 21–50 Hz readings varied rather than being forced to a common raised height. |

The rendering checks above were performed in Chromium, including a tablet
layout using WebGL and a phone-width Canvas fallback. A physical iPad
Safari retest is still open. Close-tone resolution, sweep continuity, and
a full song-by-song accuracy benchmark are not yet established. BPM and
meter are estimates; meter can be **Unclear** when evidence is weak.

## License and commercial use

Original Dub software and documentation covered by this repository's
[license](LICENSE) are available under the
[PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0).
You may use, modify, and share the covered material for noncommercial
purposes under those terms. Commercial use requires a separate written
license from the applicable Dub copyright holders. Contact the
[repository owner](https://github.com/91whittaker) for commercial licensing.

Third-party code and dependencies, including the bundled MIT-licensed
Three.js files, remain under their respective licenses. No rights to
third-party recordings, video, or other media are granted by the Dub
license.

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
| DUB_TRUST_PROXY | 0 | Set to 1 only behind controlled proxies listed below |
| DUB_TRUSTED_PROXY_NETWORKS | none | Comma-separated CIDRs of verified proxies that append or replace the forwarding chain. Never list broad private ranges or all networks. |

## Notes

- The public deployment requires no account. Leave browser cookies and credentials out of deployments.
- Rooms are anonymous by design: a one-time artist seat is assigned from the invite, and the two browser seats are stored in secure cookies. Room audio is relayed, not stored on the server.
- Room quotas use the network peer unless explicitly trusted proxy CIDRs are configured. Verify which peers the deployment uses before enabling proxy handling; a shared edge can otherwise share a quota.
- Downloads are short-lived capability links; anyone with the link can retrieve the result until it expires. Do not share private download links.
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
