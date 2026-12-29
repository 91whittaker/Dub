"""Private, digest-addressed Dub checkpoint storage. No public routes or pickle loading."""
import hashlib
import json
import os
import re

HEX = re.compile(r"[a-f0-9]{64}")
NAME = re.compile(r"[a-z0-9][a-z0-9-]{0,63}")
CAP = 16 * 1024 * 1024
OVERWRITE_ERRORS = {"PreconditionFailed", "412", "ConditionalRequestConflict", "409"}

def sha(blob):
    return hashlib.sha256(blob).hexdigest()

def json_bytes(obj):
    return json.dumps(obj, sort_keys=True, allow_nan=False, separators=(",", ":")).encode()

def valid_name(value, rule):
    if not isinstance(value, str) or not rule.fullmatch(value):
        raise ValueError("Invalid identifier")
    return value

class CheckpointStore:
    def __init__(self, s3, bucket="dub-learning"):
        self.client = s3
        self.bucket = bucket

    def _get(self, key, limit, expected=None):
        result = self.client.get_object(Bucket=self.bucket, Key=key)
        body = result["Body"]
        try:
            if result.get("ContentLength", limit + 1) > limit:
                raise ValueError("Checkpoint exceeds size bound")
            blob = body.read(limit + 1)
        finally:
            body.close()
        if len(blob) > limit or (expected and sha(blob) != expected):
            raise ValueError("Checkpoint failed integrity check")
        return blob

    def _put_new(self, key, blob, mime):
        if not isinstance(blob, bytes) or not 0 < len(blob) <= CAP:
            raise ValueError("Invalid checkpoint size or type")
        try:
            self.client.put_object(Bucket=self.bucket, Key=key, Body=blob,
                                   ContentType=mime, IfNoneMatch="*")
        except Exception as exc:
            code = getattr(exc, "response", {}).get("Error", {}).get("Code")
            if code not in OVERWRITE_ERRORS:
                raise
            # Idempotent replays are safe; conflicting writes are not.
            self._get(key, len(blob), sha(blob))
        self._get(key, len(blob), sha(blob))

    @staticmethod
    def model_key(family, version, digest, fmt):
        valid_name(family, NAME)
        valid_name(version, NAME)
        valid_name(digest, HEX)
        if fmt not in ("json", "joblib"):
            raise ValueError("Unsupported model format")
        return f"experimental/{family}/{version}/{digest}.{fmt}"

    def save_experimental(self, blob, family, version, fmt, *, schema,
                          dataset_sha256=None, replay_of=None, validation_sha256=None):
        if dataset_sha256 is not None:
            valid_name(dataset_sha256, HEX)
        for v in (replay_of, validation_sha256):
            if v is not None:
                valid_name(v, HEX)
        digest = sha(blob)
        key = self.model_key(family, version, digest, fmt)
        record = dict(family=family, version=version, format=fmt, sha256=digest, key=key,
                      bytes=len(blob), status="experimental", schema=valid_name(schema, NAME),
                      dataset_sha256=dataset_sha256, replay_of=replay_of,
                      validation_sha256=validation_sha256)
        self._put_new(key, blob, "application/octet-stream")
        self._put_new(key + ".json", json_bytes(record), "application/json")
        return record

    def load_experimental(self, family, version, digest, fmt):
        key = self.model_key(family, version, digest, fmt)
        return self._get(key, CAP, digest)

    def load_approved_or_baseline(self, baseline, schema, decode_json_model,
                                  release=None):
        """A trusted deployment setting can pin a reviewed JSON release. Defaults to baseline."""
        if release is None:
            return baseline
        try:
            if set(release) != {"family", "version", "sha256", "validation_sha256"}:
                raise ValueError("Invalid pinned release")
            key = self.model_key(release["family"], release["version"], release["sha256"], "json")
            gate = valid_name(release["validation_sha256"], HEX)
            # This object is written by the independent release operator, not by the trainer.
            evidence = json.loads(self._get(f"validated/{gate}.json", 65536, gate))
            if (evidence.get("passed") is not True or evidence.get("model_sha256") != release["sha256"]
                    or evidence.get("schema") != schema):
                raise ValueError("Release has not passed")
            blob = self._get(key, CAP, release["sha256"])
            return decode_json_model(json.loads(blob))
        except Exception:
            return baseline

def from_environment():
    """The caller injects scoped R2 S3 credentials; never log or send credentials."""
    import boto3
    from botocore.config import Config
    acct = os.environ["DUB_R2_ACCOUNT_ID"]
    if not re.fullmatch(r"[a-f0-9]{32}", acct):
        raise ValueError("Invalid R2 account ID")
    client = boto3.client(
        "s3", endpoint_url=f"https://{acct}.r2.cloudflarestorage.com", region_name="auto",
        aws_access_key_id=os.environ["DUB_R2_ACCESS_KEY_ID"],
        aws_secret_access_key=os.environ["DUB_R2_SECRET_ACCESS_KEY"],
        config=Config(signature_version="s3v4", connect_timeout=2, read_timeout=5,
                      retries={"total_max_attempts": 2}))
    return CheckpointStore(client)

def main():
    """Run as an authenticated operator, not as a public HTTP route."""
    import argparse
    from pathlib import Path

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("operation", choices=("save", "verify"))
    parser.add_argument("family")
    parser.add_argument("version")
    parser.add_argument("format", choices=("json", "joblib"))
    parser.add_argument("--input", type=Path)
    parser.add_argument("--schema")
    parser.add_argument("--digest")
    parser.add_argument("--dataset-sha256")
    parser.add_argument("--replay-of")
    parser.add_argument("--validation-sha256")
    args = parser.parse_args()
    if args.operation == "save":
        if not args.input or not args.schema:
            parser.error("save requires --input and --schema")
        with args.input.open("rb") as handle:
            blob = handle.read(CAP + 1)
        result = from_environment().save_experimental(
            blob, args.family, args.version, args.format, schema=args.schema,
            dataset_sha256=args.dataset_sha256, replay_of=args.replay_of,
            validation_sha256=args.validation_sha256)
    else:
        if not args.digest:
            parser.error("verify requires --digest")
        blob = from_environment().load_experimental(
            args.family, args.version, args.digest, args.format)
        result = {"sha256": sha(blob), "bytes": len(blob)}
    print(json_bytes(result).decode())


if __name__ == "__main__":
    main()
