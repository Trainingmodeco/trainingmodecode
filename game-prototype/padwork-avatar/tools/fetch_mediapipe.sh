#!/usr/bin/env bash
# Downloads the pinned MediaPipe build into dist/ and writes dist/vendor/mediapipe/INTEGRITY.json (sha256 + size).
set -euo pipefail
V=0.10.22-rc.20250304; D="$(cd "$(dirname "$0")/.." && pwd)/dist"; T="$(mktemp -d)"
mkdir -p "$D/vendor/mediapipe/$V/wasm" "$D/models"
( cd "$T" && npm pack "@mediapipe/tasks-vision@$V" >/dev/null && tar xzf ./*.tgz )
cp "$T/package/vision_bundle.mjs" "$D/vendor/mediapipe/$V/"; cp "$T/package/wasm/"* "$D/vendor/mediapipe/$V/wasm/"
for t in full lite; do curl -sfL -o "$D/models/pose_landmarker_$t.task" "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_$t/float16/1/pose_landmarker_$t.task"; done
cd "$D" && python3 - <<PY
import hashlib, json, pathlib
files = sorted(pathlib.Path('vendor/mediapipe/$V').rglob('*')) + sorted(pathlib.Path('models').glob('*.task'))
out = {str(p): {'sha256': hashlib.sha256(p.read_bytes()).hexdigest(), 'bytes': p.stat().st_size} for p in files if p.is_file() and p.name != 'INTEGRITY.json'}
pathlib.Path('vendor/mediapipe/INTEGRITY.json').write_text(json.dumps({'package': '@mediapipe/tasks-vision@$V', 'license': 'Apache-2.0', 'files': out}, indent=1))
print(len(out), 'files hashed')
PY
