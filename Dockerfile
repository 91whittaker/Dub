FROM python:3.12-slim
COPY --from=denoland/deno:bin-2.9.9 /deno /usr/local/bin/deno
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt 'yt-dlp[default]' \
 && deno --version \
 && python -m pip show yt-dlp-ejs
COPY app ./app
ENV DUB_WORK_DIR=/tmp/dub-jobs
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
