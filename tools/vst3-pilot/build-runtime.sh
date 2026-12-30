#!/bin/sh
set -eu
cd "$(dirname "$0")/source"
OUT=${1:?absolute output directory required}
mkdir -p "$OUT/Dub QA.vst3/Contents/x86_64-linux"
c++ -std=c++17 -O2 -Wall -Wextra -Ivendor player.cpp -ldl -o "$OUT/dub-vst3-player"
c++ -std=c++17 -O2 -shared -fPIC -Ivendor tests/fixture.cpp -o "$OUT/Dub QA.vst3/Contents/x86_64-linux/Dub QA.so"
python - "$OUT" <<'PY'
import hashlib,json,sys
from pathlib import Path
p=Path(sys.argv[1])
manifest={"version":1,"host":hashlib.sha256((p/"dub-vst3-player").read_bytes()).hexdigest(),"fixture":hashlib.sha256((p/"Dub QA.vst3/Contents/x86_64-linux/Dub QA.so").read_bytes()).hexdigest()}
(p/"manifest.json").write_text(json.dumps(manifest,sort_keys=True)+"\n")
PY
