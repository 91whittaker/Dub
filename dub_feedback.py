#!/usr/bin/env python3
"""Dub feedback tester. Python 3.8+, no packages.
Run: python3 dub_feedback.py track.wav
Review the JSON and share it only if you want to submit your feedback.
Use audio you have permission to upload to the public Dub service.
"""
import argparse, datetime, json, math, os, re, urllib.request, uuid
from pathlib import Path

ENDPOINT = "https://dub-mo3f.onrender.com/api/file/bpm?preview=meter"

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def analyze(audio):
    if not 0 < audio.stat().st_size <= 25 * 1024 * 1024:
        raise ValueError("Choose a nonempty clip up to 25 MB.")
    data = audio.read_bytes()
    if not 0 < len(data) <= 25 * 1024 * 1024:
        raise ValueError("Clip changed size while opening.")
    req = urllib.request.Request(ENDPOINT, data=data, headers={"Content-Type":"application/octet-stream"}, method="POST")
    with urllib.request.build_opener(NoRedirect).open(req, timeout=180) as r:
        return json.loads(r.read(512 * 1024))

def bpm(value):
    try:
        n = float(value)
        return n if math.isfinite(n) and 1 <= n <= 1000 else None
    except (ValueError, TypeError):
        return None

def meter(s):
    m = re.fullmatch(r"([1-9]\d?)\s*/\s*(1|2|4|8|16|32|64)", str(s).strip())
    return "/".join(m.groups()) if m else None

def feedback(result, confirmed_bpm, confirmed_meter):
    p = result.get("experimental_preview") or {}
    conf = p.get("confidence")
    revision = str(result.get("analysis_revision", ""))
    return {"schema":"dub-feedback-v1","rows":[{
        "id":str(uuid.uuid4()),
        "version":revision if re.fullmatch(r"[a-fA-F0-9]{7,40}",revision) else "unknown",
        "tested_at":datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "estimated_bpm":bpm(result.get("bpm")),"estimated_meter":meter(p.get("meter")),
        "confidence":conf if conf in ("estimated","high") else None,
        "confirmed_bpm":confirmed_bpm,"confirmed_meter":confirmed_meter
    }]}

def ask(prompt, validate):
    while True:
        value = input(prompt).strip()
        if not value:
            return None
        parsed = validate(value)
        if parsed is not None:
            return parsed
        print("Invalid value. Try again, or press Enter to leave it blank.")

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("clip", type=Path)
    ap.add_argument("--out", type=Path, default=None)
    a = ap.parse_args()
    print("This sends the clip to live Dub for analysis. The feedback export will not contain the clip or its name.")
    if input("Upload to Dub? [y/N] ").strip().lower() not in ("y","yes"):
        return
    result = analyze(a.clip)
    p = result.get("experimental_preview") or {}
    b, m = bpm(result.get("bpm")), meter(p.get("meter"))
    suffix = " (estimated)" if m and p.get("confidence") == "estimated" else ""
    print(f"Dub: {b or 'Unclear'} BPM | {m or 'Unclear'}{suffix}")
    if b and m and input("Are both results right? [y/N] ").strip().lower() in ("y","yes"):
        cb, cm = b, m
    else:
        cb = ask("Confirmed BPM (Enter if unsure): ", bpm)
        cm = ask("Confirmed time signature, e.g. 4/4 (Enter if unsure): ", meter)
    if cb is None and cm is None:
        print("Nothing confirmed; no feedback saved.")
        return
    record = feedback(result, cb, cm)
    out = a.out or Path("dub-feedback-" + record["rows"][0]["id"][:8] + ".json")
    fd = os.open(out, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(record, f, indent=2)
    print(f"Saved {out}. Share this JSON to submit it; no automatic training or sending.")

if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, EOFError) as exc:
        raise SystemExit(f"Dub test could not finish: {exc}")
