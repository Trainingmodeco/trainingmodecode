#!/usr/bin/env python3
"""Measure where each trainer's raised mitt ends up (last frame of each strike strip) and rewrite the SET table in the six pages and tools/wire_sprites.py.
Mitt = largest red-dominant connected blob among the raised/lowered pair; low target = the LOWER blob of the low clip.
Usage: python3 tools/measure_points.py [dist-dir]   (run after build_trainer_set.py, after copying strips to dist/moves/anim/)"""
import json, pathlib, re, sys
from PIL import Image
root = pathlib.Path(__file__).resolve().parent.parent
dist = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'dist'
HF = root / 'assets' / 'higgsfield'
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']

def blobs(im):
    w, h = im.size; px = im.load(); seen = set(); out = []
    red = lambda p: p[3] > 0 and p[0] >= 100 and p[0] - p[1] >= 90 and p[0] - p[2] >= 80
    for y in range(h):
        for x in range(w):
            if (x, y) in seen or not red(px[x, y]): continue
            q = [(x, y)]; seen.add((x, y)); pts = []
            while q:
                cx, cy = q.pop(); pts.append((cx, cy))
                for n in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= n[0] < w and 0 <= n[1] < h and n not in seen and red(px[n]): seen.add(n); q.append(n)
            out.append(pts)
    return sorted(out, key=len, reverse=True)[:2]

def centroid(b, cw, ch): return [round(sum(p[0] for p in b) / len(b) / cw, 3), round(sum(p[1] for p in b) / len(b) / ch, 3)]

SET = {}
for t in ('male', 'female'):
    m = json.loads((HF / t / 'manifest.json').read_text()); cw, ch = m['cell']; n = {}; pts = {}
    for s in ('idle', 'left', 'right', 'low'):
        st = Image.open(HF / t / s / 'strip.png').convert('RGBA'); n[s] = st.width // cw
        last = st.crop((st.width - cw, 0, st.width, ch)) if s != 'idle' else None
        if s == 'left': pts['left'] = centroid(blobs(last)[0], cw, ch)
        if s == 'right': pts['right'] = centroid(blobs(last)[0], cw, ch)
        if s == 'low': pts['low'] = max((centroid(b, cw, ch) for b in blobs(last)), key=lambda c: c[1])
    SET[t] = {'cell': [cw, ch], 'n': n, 'pts': pts}
def js(t):
    d = SET[t]; return "  %s:{cell:[%d,%d],n:{idle:%d,left:%d,right:%d,low:%d},pts:{left:%s,right:%s,low:%s}}" % (t, *d['cell'], d['n']['idle'], d['n']['left'], d['n']['right'], d['n']['low'], d['pts']['left'], d['pts']['right'], d['pts']['low'])
block = " const SET={\n" + js('male') + ",\n" + js('female') + "};"
pat = re.compile(r" const SET=\{.*?\}\}\};", re.S)
for f in [root / 'tools' / 'wire_sprites.py'] + [dist / p for p in PAGES]:
    t = f.read_text(encoding='utf8'); assert pat.search(t), f
    f.write_text(pat.sub(lambda _: block, t, count=1), encoding='utf8')
print(json.dumps(SET))
