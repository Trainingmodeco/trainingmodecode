#!/usr/bin/env python3
"""Recolour the gold Thai pads of a green-screen HOLD-LOOP clip into a discipline's colour, steady across frames.

  python3 -I tools/recolor_clip.py --theme kickboxing in.mp4 out.mp4
  python3 -I tools/recolor_clip.py --side-faces --theme kickboxing --theme mma female-body.mp4 kb.mp4 mma.mp4   (female BODY, HIGH)

Needs tools/recolor_pads.py (PR #128: the themes and the per-frame pad finder). recolor_pads.py --video finds the pads
in each frame on its own; where a pad is seen edge-on (the flat KNEE pad, its rims) the finder's thickness test passes in
some frames and fails in others, so a strip flickers between gold and the new colour. Here the pads barely move in a hold
loop, so: pass 1 takes the union over all frames of the finder's pads (the pad region); pass 2 adds, in each frame, every
gold piece (hue 29-55, sat >= 0.55, value >= 0.40) that lies mostly (>= 50 %) inside that region, also any thick, not small piece of
pad gold (an edge-on pad cut up by its straps, a far pad's shaded rim), then grows into the pads' own shades as the
finder does. The trouser stripes, drawstrings and logo stay outside the region and stay gold.
"""
import argparse, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from recolor_pads import THEMES, pad_pixels, hsv_arrays, recolor
from pad_color import components
import recolor_pads


def frame_rgba(path):
    rgb = np.asarray(Image.open(path).convert('RGB')).astype(int)
    alpha = np.where((rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2])) > 60, 0, 255)   # green screen = background
    a = np.dstack([rgb, alpha]).astype(np.uint8)
    ys = np.where((alpha > 0).any(1))[0]; href = (ys[-1] - ys[0]) * 560 / 540 if len(ys) else None
    return a, href


def clip_mask(a, href, region, grow=3, side_faces=False):
    k = (href / 560.0) if href else a.shape[0] / 560.0
    m = pad_pixels(a, k=k)
    h, s, v = hsv_arrays(a.astype(int))
    g = (h >= 29) & (h <= 55) & (s >= 0.55) & (v >= 0.40) & (a[..., 3] > 0)
    for size, ys, xs in components(g & ~m):
        if region[ys, xs].mean() >= 0.5: m[ys, xs] = True
    # pads the finder never sees whole (an edge-on pad cut up by its straps, the far pad's rim in shade): a gold piece
    # that is thick (area / longest side >= 5.5 px at 560 px, the trouser stripes are 4.6-5.1) and not small (>= 150 px^2) and
    # of the pads' hue (median >= 30; skin sits at 22)
    g2 = (h >= 28) & (h <= 56) & (s >= 0.60) & (v >= 0.40) & (a[..., 3] > 0) & ~m
    for size, ys, xs in components(g2):
        long = max(np.ptp(ys), np.ptp(xs)) + 1
        if size >= 150 * k * k and size / long >= 5.5 * k and np.median(h[ys, xs]) >= 30: m[ys, xs] = True
    # and a pad's side rim seen edge-on: a gold strip lying mostly (>= 50 %) within 4 px of a pad (at 560), no longer
    # than a pad (150 px; the trouser stripes run ~210), or a big one (>= 300 px^2) that touches a pad and has the pad's own saturated gold
    # (sat >= 0.74, hue >= 33; a stripe is ~0.70 and hue ~30, so a stripe that only touches a pad stays gold)
    near = m.copy()
    for _ in range(max(2, round(4 * k))):
        near = near | np.roll(near, 1, 0) | np.roll(near, -1, 0) | np.roll(near, 1, 1) | np.roll(near, -1, 1)
    g3 = (h >= 28) & (h <= 56) & (s >= 0.50) & (v >= 0.40) & (a[..., 3] > 0) & ~m
    for size, ys, xs in components(g3):
        long = max(np.ptp(ys), np.ptp(xs)) + 1
        if size >= 60 * k * k and long <= 150 * k and np.median(h[ys, xs]) >= 30 and (near[ys, xs].mean() >= 0.5 or (near[ys, xs].any() and size >= 300 * k * k
                and np.median(s[ys, xs]) >= 0.74 and np.median(h[ys, xs]) >= 33)): m[ys, xs] = True
    warm = (h >= 26) & (h <= 62) & (s >= 0.35) & (v >= 0.25) & (a[..., 3] > 0)
    warm |= (h >= 30) & (h <= 70) & (s >= 0.12) & (v >= 0.85) & (a[..., 3] > 0)
    for _ in range(max(grow, round(grow * k))):
        m = m | ((np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)) & warm)
    if side_faces:
        # The far pad's side face (owner, 2026-12-20: "the thin brown shade on the far pad's side", female BODY and HIGH):
        # the gold band of the pad's thickness beside the face, cut into short pieces by its black stitches, so the
        # finder's thickness test drops it. Here every gold-to-tan piece (hue 27-62: skin is 13-22) that lies mostly within
        # 30 px (at 560) of a pad face joins (the earrings sit 40 or more away in BODY and HIGH). Only for the clips that need it (--side-faces): next to the head (HOOK) the
        # earrings would qualify too.
        near = m.copy()
        for _ in range(max(2, round(30 * k))):
            near = near | np.roll(near, 1, 0) | np.roll(near, -1, 0) | np.roll(near, 1, 1) | np.roll(near, -1, 1)
        gs = (h >= 27) & (h <= 62) & (s >= 0.35) & (v >= 0.28) & (a[..., 3] > 0) & ~m
        for size, ys, xs in components(gs):
            if size >= 4 and near[ys, xs].mean() >= 0.5: m[ys, xs] = True
        for _ in range(max(grow, round(grow * k))):
            m = m | ((np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)) & warm)
    return m


def do_clip(src, dst, themes, side_faces=False):
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, os.path.join(tmp, '%05d.png')], check=True)
        fps = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=r_frame_rate',
                              '-of', 'csv=p=0', src], capture_output=True, text=True).stdout.strip() or '24'
        fs = sorted(f for f in os.listdir(tmp) if f.endswith('.png'))
        region = None
        for f in fs:                                     # pass 1: the pad region
            a, href = frame_rgba(os.path.join(tmp, f))
            m = pad_pixels(a, k=(href / 560.0) if href else None)
            region = m if region is None else region | m
        masks = [clip_mask(*frame_rgba(os.path.join(tmp, f)), region, side_faces=side_faces) for f in fs]
        for theme, out in zip(themes, dst):
            od = os.path.join(tmp, theme); os.makedirs(od)
            orig = recolor_pads.pad_pixels
            for f, m in zip(fs, masks):                  # pass 2: recolour with the steady mask
                a, href = frame_rgba(os.path.join(tmp, f))
                recolor_pads.pad_pixels = lambda *_a, _m=m, **_k: _m
                o, _ = recolor(a, theme, h_ref=href)
                recolor_pads.pad_pixels = orig
                Image.fromarray(o[..., :3]).save(os.path.join(od, f))
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', fps, '-i', os.path.join(od, '%05d.png'),
                            '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '14', out], check=True)
            print(f'{out}: {theme}, {len(fs)} frames, pad region {int(region.sum())} px')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--theme', action='append', choices=sorted(THEMES), required=True, help='repeatable')
    ap.add_argument('--side-faces', action='store_true', help='also turn the far pad\'s gold side face (female BODY and HIGH)')
    ap.add_argument('src'); ap.add_argument('dst', nargs='+', help='one output per --theme, in order')
    a = ap.parse_args()
    assert len(a.theme) == len(a.dst), 'one output per --theme'
    do_clip(a.src, a.dst, a.theme, a.side_faces)
