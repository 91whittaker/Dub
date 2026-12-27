"""Anonymous shared grid-correction aggregates. No audio, filenames, or personal data."""
from __future__ import annotations

import json
import os
import re
import threading
from pathlib import Path

SITUATION = re.compile(r"^[0-9]/[0-9]{1,2}\|(downbeat|unconfirmed)\|(halfbeat|pulse)$")
OPTION = re.compile(r"^(0|0\.5|-?[1-9]|-?1[0-2])$")
KIND = re.compile(r"^[a-z-]{1,24}$")
METER = re.compile(r"^[2-9]/([248]|16)$")
MAX_CORRECTIONS = 200
MAX_BODY = 4096
R2_KEY = "grid-learn/aggregates-v1.json"

_lock = threading.Lock()
_cache = None


def empty_store():
    return {"version": 1, "counts": {"toAlternative": 0, "toAutomatic": 0}, "bySituation": {}, "corrections": []}


def _count(value):
    return value if isinstance(value, int) and value >= 0 else 0


def _timing(value):
    if not isinstance(value, dict):
        raise ValueError("Invalid timing")
    bpm = value.get("bpm")
    meter = value.get("meter")
    bar_one = value.get("barOne")
    beat_offset = value.get("beatOffset", 0)
    kind = value.get("kind")
    if not isinstance(bpm, (int, float)) or not 30 <= float(bpm) <= 320:
        raise ValueError("Invalid timing")
    if not isinstance(meter, str) or not METER.fullmatch(meter):
        raise ValueError("Invalid timing")
    if not isinstance(bar_one, (int, float)) or not 0 <= float(bar_one) <= 86400:
        raise ValueError("Invalid timing")
    if not isinstance(beat_offset, int) or abs(beat_offset) > 32000:
        raise ValueError("Invalid timing")
    if kind is not None and (not isinstance(kind, str) or not KIND.fullmatch(kind)):
        raise ValueError("Invalid timing")
    return {
        "bpm": round(float(bpm), 2),
        "meter": meter,
        "barOne": round(float(bar_one), 4),
        "beatOffset": beat_offset,
        "kind": kind,
    }


def validate_correction(payload):
    if not isinstance(payload, dict):
        raise ValueError("Invalid correction")
    extra = set(payload) - {"situation", "toward", "option", "rejected", "corrected"}
    if extra:
        raise ValueError("Unexpected fields")
    situation = payload.get("situation")
    toward = payload.get("toward")
    option = payload.get("option")
    if not isinstance(situation, str) or not SITUATION.fullmatch(situation):
        raise ValueError("Invalid situation")
    if toward not in ("alternative", "automatic"):
        raise ValueError("Invalid direction")
    if not isinstance(option, str) or not OPTION.fullmatch(option):
        raise ValueError("Invalid option")
    return {
        "situation": situation,
        "toward": toward,
        "option": option,
        "rejected": _timing(payload.get("rejected")),
        "corrected": _timing(payload.get("corrected")),
    }


def _normalize(raw):
    store = empty_store()
    if not isinstance(raw, dict) or raw.get("version") != 1:
        return store
    counts = raw.get("counts") if isinstance(raw.get("counts"), dict) else {}
    store["counts"] = {"toAlternative": _count(counts.get("toAlternative")), "toAutomatic": _count(counts.get("toAutomatic"))}
    situations = raw.get("bySituation") if isinstance(raw.get("bySituation"), dict) else {}
    for key, stats in situations.items():
        if not isinstance(key, str) or not SITUATION.fullmatch(key) or not isinstance(stats, dict):
            continue
        options = {}
        if isinstance(stats.get("options"), dict):
            for option, n in stats["options"].items():
                if isinstance(option, str) and OPTION.fullmatch(option):
                    options[option] = _count(n)
        store["bySituation"][key] = {
            "toAlternative": _count(stats.get("toAlternative")),
            "toAutomatic": _count(stats.get("toAutomatic")),
            "options": options,
        }
    corrections = raw.get("corrections") if isinstance(raw.get("corrections"), list) else []
    cleaned = []
    for row in corrections[-MAX_CORRECTIONS:]:
        try:
            cleaned.append(validate_correction(row))
        except ValueError:
            continue
    store["corrections"] = cleaned
    return store


def _local_path():
    return Path(os.environ.get("DUB_GRID_LEARN_PATH", "/tmp/dub-grid-learn.json"))


def _r2_client():
    if os.environ.get("DUB_GRID_LEARN_PATH"):
        return None
    needed = ("DUB_R2_ACCOUNT_ID", "DUB_R2_ACCESS_KEY_ID", "DUB_R2_SECRET_ACCESS_KEY")
    if not all(os.environ.get(name) for name in needed):
        return None
    try:
        from learning.checkpoint_store import from_environment
        return from_environment()
    except Exception:
        return None


def _read_r2(store):
    try:
        result = store.client.get_object(Bucket=store.bucket, Key=R2_KEY)
        blob = result["Body"].read(256 * 1024)
        result["Body"].close()
        return _normalize(json.loads(blob))
    except Exception:
        return None


def _write_r2(store, data):
    blob = json.dumps(data, separators=(",", ":"), allow_nan=False).encode()
    store.client.put_object(Bucket=store.bucket, Key=R2_KEY, Body=blob, ContentType="application/json")


def load_store():
    global _cache
    with _lock:
        if _cache is not None:
            return json.loads(json.dumps(_cache))
        data = None
        r2 = _r2_client()
        if r2 is not None:
            data = _read_r2(r2)
        if data is None:
            path = _local_path()
            try:
                data = _normalize(json.loads(path.read_text()))
            except Exception:
                data = empty_store()
        _cache = data
        return json.loads(json.dumps(_cache))


def save_store(data):
    global _cache
    clean = _normalize(data)
    with _lock:
        _cache = clean
        path = _local_path()
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(clean, separators=(",", ":")))
        except OSError:
            pass
        r2 = _r2_client()
        if r2 is not None:
            try:
                _write_r2(r2, clean)
            except Exception:
                pass
        return json.loads(json.dumps(_cache))


def record_correction(payload):
    entry = validate_correction(payload)
    store = load_store()
    toward = entry["toward"]
    store["counts"]["toAutomatic" if toward == "automatic" else "toAlternative"] += 1
    sit = store["bySituation"].setdefault(entry["situation"], {"toAlternative": 0, "toAutomatic": 0, "options": {}})
    sit["toAutomatic" if toward == "automatic" else "toAlternative"] += 1
    sit["options"][entry["option"]] = sit["options"].get(entry["option"], 0) + 1
    store["corrections"].append(entry)
    store["corrections"] = store["corrections"][-MAX_CORRECTIONS:]
    # Recompute situation tallies from the retained window so later corrections can reverse a learned default.
    rebuilt = {}
    for row in store["corrections"]:
        item = rebuilt.setdefault(row["situation"], {"toAlternative": 0, "toAutomatic": 0, "options": {}})
        item["toAutomatic" if row["toward"] == "automatic" else "toAlternative"] += 1
        item["options"][row["option"]] = item["options"].get(row["option"], 0) + 1
    if rebuilt:
        store["bySituation"] = rebuilt
        store["counts"] = {
            "toAlternative": sum(1 for row in store["corrections"] if row["toward"] == "alternative"),
            "toAutomatic": sum(1 for row in store["corrections"] if row["toward"] == "automatic"),
        }
    return save_store(store)


def public_store():
    store = load_store()
    return {
        "version": 1,
        "counts": store["counts"],
        "bySituation": store["bySituation"],
        "corrections": store["corrections"],
    }


def reset_for_tests():
    global _cache
    with _lock:
        _cache = None
