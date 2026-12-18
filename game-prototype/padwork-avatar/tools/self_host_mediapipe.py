#!/usr/bin/env python3
"""Backlog item 3: serve MediaPipe (wasm + bundle + both pose models) from our own origin instead of jsDelivr / Google Storage.
Idempotent. Pins the EXACT build the founder tested (@mediapipe/tasks-vision 0.10.22-rc.20250304, pose_landmarker full+lite float16/1);
that is the only 0.10.22 release. Moving to a stable 0.10.3x build changes tracking and needs an Android re-test first.
Run tools/fetch_mediapipe.sh once to download the files, then: python3 tools/self_host_mediapipe.py [dist-dir]"""
import pathlib, sys
dist = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent / 'dist')
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']
V = '0.10.22-rc.20250304'
EDITS = [
 ("script-src 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net; style-src 'unsafe-inline'; img-src 'self' data:; connect-src https://cdn.jsdelivr.net https://storage.googleapis.com; media-src blob:; worker-src blob: https://cdn.jsdelivr.net;",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; media-src blob:; worker-src 'self' blob:;"),
 ("const root='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@%s';" % V, "const root='/vendor/mediapipe/%s';try{navigator.serviceWorker?.register('/sw.js');}catch{}" % V),
 ("modelAssetPath:'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_'+tier+'/float16/1/pose_landmarker_'+tier+'.task'",
  "modelAssetPath:'/models/pose_landmarker_'+tier+'.task'"),
]
for rel in PAGES:
    f = dist / rel; t = f.read_text(encoding='utf8')
    if 'cdn.jsdelivr.net' not in t: print('already', rel); continue
    for o, n in EDITS:
        assert t.count(o) == 1, (rel, o[:60]); t = t.replace(o, n)
    assert 'jsdelivr' not in t and 'googleapis' not in t, rel
    f.write_text(t, encoding='utf8'); print('self-hosted', rel)
