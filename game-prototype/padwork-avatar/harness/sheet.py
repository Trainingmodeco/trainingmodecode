#!/usr/bin/env python3
"""Camera-tracking harness, labelling aid: a contact sheet of one clip at the given times (or every STEP ms), cropped to the
window the extractor fed the model, with the extracted landmarks drawn on top, for a person to check rep times and sides.
  python3 -I harness/sheet.py landmarks.json clip.mp4 out.jpg [--step 250] [--times 1200,2400] [--from 0 --to 99999]
Left side of the body in orange, right side in cyan (anatomical, as the model labels it)."""
import json, subprocess, sys, pathlib, argparse, io
from PIL import Image, ImageDraw
ap = argparse.ArgumentParser(); ap.add_argument('lm'); ap.add_argument('clip'); ap.add_argument('out')
ap.add_argument('--step', type=int, default=250); ap.add_argument('--times'); ap.add_argument('--cols', type=int, default=8)
ap.add_argument('--h', type=int, default=220); ap.add_argument('--from', dest='t0', type=int, default=0); ap.add_argument('--to', type=int, default=10**9)
a = ap.parse_args()
data = json.load(open(a.lm)); name = pathlib.Path(a.clip).name
c = next(x for x in data['clips'] if x['clip'] == name); cr = c['crop']
frames = {f['t']: f for f in c['frames']}
ts = [int(x) for x in a.times.split(',')] if a.times else [t for t in sorted(frames) if a.t0 <= t <= a.to and t % a.step < 34]
EDGES = [(11, 12), (11, 13), (13, 15), (12, 14), (14, 16), (11, 23), (12, 24), (23, 24), (23, 25), (25, 27), (24, 26), (26, 28), (27, 31), (28, 32)]
LEFT = {11, 13, 15, 23, 25, 27, 29, 31}
tiles = []
for t in ts:
    t = min(frames, key=lambda k: abs(k - t))
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str((t + 16) / 1000), '-i', a.clip, '-frames:v', '1', '-vf',
                          f"crop={cr['w']}:{cr['h']}:{cr['x']}:{cr['y']},scale=-2:{a.h}", '-f', 'image2pipe', '-vcodec', 'png', '-'], capture_output=True).stdout
    if not raw: continue
    im = Image.open(io.BytesIO(raw)).convert('RGB'); d = ImageDraw.Draw(im); W, H = im.size
    lm = frames[t]['lm']
    if lm:
        P = [(p[0] * W, p[1] * H) for p in lm]
        for i, j in EDGES:
            col = (255, 140, 0) if i in LEFT and j in LEFT else (0, 220, 255) if i not in LEFT and j not in LEFT else (200, 200, 200)
            d.line([P[i], P[j]], fill=col, width=2)
        d.ellipse([P[0][0] - 3, P[0][1] - 3, P[0][0] + 3, P[0][1] + 3], fill=(255, 255, 0))
    d.rectangle([0, 0, 56, 13], fill=(0, 0, 0)); d.text((2, 1), f'{t}', fill=(255, 255, 0))
    tiles.append(im)
W, H = tiles[0].size; cols = min(a.cols, len(tiles)); rows = (len(tiles) + cols - 1) // cols
sheet = Image.new('RGB', (W * cols, H * rows))
for k, im in enumerate(tiles): sheet.paste(im, ((k % cols) * W, (k // cols) * H))
sheet.save(a.out, quality=80); print(a.out, len(tiles), 'tiles')
