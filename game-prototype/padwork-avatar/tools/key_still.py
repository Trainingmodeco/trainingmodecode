#!/usr/bin/env python3
"""Key an approved Higgsfield pose still (flat #00FF00 background) into a 380x560 transparent WebP that lines up with
assets/padwork-poses/<trainer>-neutral.webp: the same scale, the same foot baseline and the same body axis.

  python3 -I tools/key_still.py --trainer male --ref READY=stills/READY-3.png \
      --still thai-ready=stills/READY-3.png --still thai-body=stills/BODY-2.png ... --out assets/padwork-poses --check out/check

Scale: the --ref still (a pose with nothing above the head, e.g. READY) is scaled so its head-to-feet height equals the
neutral pose's; every other still of the SAME generation set uses that one scale (raised pads may go above the head line).
Key = the clip pipeline's: 'greener than red and blue by more than 60' is background, then G is clamped to max(R, B)
(despill), then a box downscale gives soft edges like the approved poses. Pads are found by gold (tools/pad_color.py) and
their boxes are written to <out>/<trainer>-thai-pads.json for the hit points.
"""
import argparse, json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pad_color import pad_blobs

ap = argparse.ArgumentParser()
ap.add_argument('--trainer', required=True); ap.add_argument('--out', required=True)
ap.add_argument('--poses', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'padwork-poses'))
ap.add_argument('--ref', required=True, help='NAME=still.png used for the scale')
ap.add_argument('--still', action='append', required=True, help='name=still.png (repeat); written as <trainer>-<name>.webp')
ap.add_argument('--check', help='dir for check images (each still on dark, navy and checker backgrounds)')
a = ap.parse_args()

neu = np.asarray(Image.open(os.path.join(a.poses, f'{a.trainer}-neutral.webp')).convert('RGBA'))
CW, CH = neu.shape[1], neu.shape[0]
ys, xs = np.where(neu[..., 3] > 128)
N_TOP, N_BASE = ys.min(), ys.max() + 1
N_AXIS = xs[ys >= ys.max() - int(0.12 * CH)].mean()


def key(path):
    r = np.asarray(Image.open(path).convert('RGB')).astype(int)
    fg = (r[..., 1] - np.maximum(r[..., 0], r[..., 2])) <= 60
    r[..., 1] = np.minimum(r[..., 1], np.maximum(r[..., 0], r[..., 2]))
    return r, fg


def feet(fg):
    ys, xs = np.where(fg); base = ys.max() + 1; low = ys >= ys.max() - int(0.06 * (ys.max() - ys.min()))
    return ys.min(), base, xs[low].mean()


_, rfg = key(a.ref.split('=', 1)[1])
rtop, rbase, _ = feet(rfg)
S = (N_BASE - N_TOP) / (rbase - rtop)
os.makedirs(a.out, exist_ok=True)
if a.check: os.makedirs(a.check, exist_ok=True)
pads = {}
for spec in a.still:
    name, path = spec.split('=', 1)
    r, fg = key(path)
    top, base, axis = feet(fg)
    # premultiplied box downscale -> soft alpha like the approved poses
    H, W = fg.shape; nw, nh = round(W * S), round(H * S)
    al = Image.fromarray((fg * 255).astype('uint8')).resize((nw, nh), Image.BOX)
    pm = Image.fromarray((r * fg[..., None]).astype('uint8')).resize((nw, nh), Image.BOX)
    alv = np.asarray(al).astype(float); pmv = np.asarray(pm).astype(float)
    rgb = np.where(alv[..., None] > 0, np.clip(pmv * 255 / np.maximum(alv[..., None], 1), 0, 255), 0)
    small = Image.fromarray(np.dstack([rgb, alv]).astype('uint8'), 'RGBA')
    ox = round(N_AXIS - axis * S); oy = round(N_BASE - base * S)
    out = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); out.paste(small, (ox, oy))   # plain paste keeps the soft alpha
    av = np.asarray(out)[..., 3]; ys2, xs2 = np.where(av > 128)
    clipped = bool(xs2.min() <= 0 or xs2.max() >= CW - 1 or ys2.min() <= 0)
    fn = os.path.join(a.out, f'{a.trainer}-{name}.webp'); out.save(fn, 'WEBP', lossless=True, quality=100, method=6)
    pads[name] = {'pads': [dict(zip(('px', 'x0', 'y0', 'x1', 'y1', 'cx', 'cy'), b)) for b in pad_blobs(out)[:2]],
                  'bbox': [int(xs2.min()), int(ys2.min()), int(xs2.max()), int(ys2.max())], 'touches_edge': clipped}
    print(f'{fn}: bbox {pads[name]["bbox"]}, pads {len(pads[name]["pads"])}, edge {clipped}, {os.path.getsize(fn) // 1024} KB')
    if a.check:
        k = 2; tiles = []
        for bg in ((8, 0, 18), (14, 22, 48), None):     # brand void, page navy, checker
            if bg is None:
                yy, xx = np.mgrid[0:CH, 0:CW]; c = np.where(((yy // 10 + xx // 10) % 2)[..., None] == 0, 200, 150).astype('uint8')
                base_im = Image.fromarray(np.repeat(c, 3, 2), 'RGB').convert('RGBA')
            else: base_im = Image.new('RGBA', (CW, CH), bg + (255,))
            base_im.alpha_composite(out); tiles.append(base_im.convert('RGB'))
        sheet = Image.new('RGB', (CW * 3, CH)); [sheet.paste(t, (i * CW, 0)) for i, t in enumerate(tiles)]
        sheet.resize((CW * 3 * k // 2, CH * k // 2), Image.NEAREST).save(os.path.join(a.check, f'{a.trainer}-{name}-check.png'))
jp = os.path.join(a.out, f'{a.trainer}-thai-pads.json')
prev = json.load(open(jp)) if os.path.exists(jp) else {}
states = prev.get('states', {})
for name in pads: pads[name]['scale'] = round(S, 5); pads[name]['ref'] = os.path.basename(a.ref.split('=', 1)[1])
states.update(pads)   # several runs (one per --ref scale) add to the same file
json.dump({'trainer': a.trainer, 'cell': [CW, CH], 'baseline': int(N_BASE), 'axis': round(float(N_AXIS), 1), 'states': states},
          open(jp, 'w'), indent=1)
