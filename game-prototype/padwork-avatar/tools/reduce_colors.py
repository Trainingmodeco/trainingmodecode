#!/usr/bin/env python3
"""Cut the colours of the founder's move sheets and pad-holder poses (they carry 25k-240k distinct colours each).

One shared k-means palette PER TRAINER (so a frame never shifts colour when the game cuts from one sheet to another), nearest-colour
mapping with no dithering, soft alpha haze removed (alpha >= 128 -> opaque, else clear), lossless WebP out.

  python3 tools/reduce_colors.py --src assets/original-art --out dist/moves --colors 128 [--report report.json]

--src holds the untouched originals with the same layout as dist/moves (sheets in the root, poses in poses/).
Lossy by design: always keep --src. Reports size and how many opaque pixels changed by more than 12/255 per sheet.
"""
import argparse, io, json, os, sys
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('--src', required=True); ap.add_argument('--out', required=True)
ap.add_argument('--colors', type=int, default=128); ap.add_argument('--iters', type=int, default=14)
ap.add_argument('--soft-alpha', action='store_true', help='keep the original alpha instead of snapping it (about 40%% bigger)')
ap.add_argument('--report'); ap.add_argument('--seed', type=int, default=7)
a = ap.parse_args()
rng = np.random.default_rng(a.seed)

FEMALE = lambda n: n.startswith('female')
def files():
    for root, _, fs in os.walk(a.src):
        for f in sorted(fs):
            if f.endswith('.webp'): yield os.path.join(root, f)

def nearest(px, c):
    """index of the nearest centre for every pixel; squared distance via one matrix product."""
    c2 = (c * c).sum(1); out = np.empty(len(px), 'u2')
    for i in range(0, len(px), 400000):
        p = px[i:i + 400000]; out[i:i + 400000] = ((p * p).sum(1)[:, None] - 2 * p @ c.T + c2[None]).argmin(1)
    return out

def kmeans(px, k, iters):
    c = px[rng.choice(len(px), k, replace=False)].copy()
    for _ in range(iters):
        lab = nearest(px, c)
        for j in range(k):
            m = lab == j
            if m.any(): c[j] = px[m].mean(0)
    return c

def trainer(path): return 'female' if FEMALE(os.path.basename(path)) else 'male'
groups = {'male': [], 'female': []}
for p in files(): groups[trainer(p)].append(p)

def load(p):
    im = np.array(Image.open(p).convert('RGBA'))
    al = im[..., 3] if a.soft_alpha else np.where(im[..., 3] >= 128, 255, 0).astype('u1')
    return im, al

report = {}
for who, paths in groups.items():
    if not paths: continue
    sample = []
    for p in paths:   # equal weight per file so a huge sheet does not drown the poses
        im, al = load(p); px = im[..., :3][al > 0].astype('f4')
        sample.append(px[rng.choice(len(px), min(40000, len(px)), replace=False)])
    pal = kmeans(np.concatenate(sample), a.colors, a.iters)
    pal_u8 = pal.round().clip(0, 255).astype('u1')
    for p in paths:
        im, al = load(p); m = al > 0
        q = np.zeros_like(im[..., :3]); q[m] = pal_u8[nearest(im[..., :3][m].astype('f4'), pal)]
        out = np.dstack([q, al])
        rel = os.path.relpath(p, a.src); dst = os.path.join(a.out, rel); os.makedirs(os.path.dirname(dst), exist_ok=True)
        buf = io.BytesIO(); Image.fromarray(out, 'RGBA').save(buf, 'WEBP', lossless=True, quality=100, method=6)
        open(dst, 'wb').write(buf.getvalue())
        d = np.abs(q.astype(int) - im[..., :3].astype(int)).max(-1)
        report[rel] = {'trainer': who, 'before_kb': round(os.path.getsize(p) / 1024), 'after_kb': round(len(buf.getvalue()) / 1024),
                       'opaque_px_changed_over_12': round(float((d[m] > 12).mean()) * 100, 1), 'mean_error': round(float(d[m].mean()), 2)}
        print(f"{rel:36s} {report[rel]['before_kb']:5d} -> {report[rel]['after_kb']:5d} KB  >12 changed {report[rel]['opaque_px_changed_over_12']:4.1f}%  mean err {report[rel]['mean_error']}")
tb = sum(r['before_kb'] for r in report.values()); ta = sum(r['after_kb'] for r in report.values())
print(f'TOTAL {tb} -> {ta} KB ({100 - round(100 * ta / tb)}% smaller), {a.colors} colours per trainer')
if a.report: json.dump({'colors': a.colors, 'soft_alpha': a.soft_alpha, 'files': report, 'total_before_kb': tb, 'total_after_kb': ta}, open(a.report, 'w'), indent=1)
