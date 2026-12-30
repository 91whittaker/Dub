# Build only our fixed first-party VST3 test fixture and native host.
FROM python:3.12-slim AS vst3-build
RUN apt-get update \
 && apt-get install -y --no-install-recommends g++ \
 && rm -rf /var/lib/apt/lists/*
COPY tools/vst3-pilot/source /build/vst3-pilot/source
COPY tools/vst3-pilot/build-runtime.sh /build/vst3-pilot/build-runtime.sh
RUN sh /build/vst3-pilot/build-runtime.sh /out/runtime

FROM python:3.12-slim AS runtime
COPY --from=denoland/deno:bin-2.9.9 /deno /usr/local/bin/deno
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg libstdc++6 \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
 && deno --version \
 && python -m pip show yt-dlp-ejs
COPY app ./app
COPY learning ./learning
COPY --from=vst3-build /out/runtime ./tools/vst3-pilot/runtime
RUN python -c "import boto3; from learning.checkpoint_store import CheckpointStore"
ENV DUB_WORK_DIR=/tmp/dub-jobs OPENBLAS_NUM_THREADS=1 DUB_VST3_TEST_PILOT=0
# Run the conversion matrix on the same binaries that will serve downloads.
# Test media comes from a loopback HTTP fixture, never from YouTube.
FROM runtime AS verify
RUN pip install --no-cache-dir httpx
COPY tests ./tests
RUN python -m unittest discover -s tests -v && touch /tmp/verified

FROM runtime
COPY --from=verify /tmp/verified /srv/.verified
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-proxy-headers", "--ws-max-size", "4096"]
