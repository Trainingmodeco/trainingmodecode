#!/usr/bin/env python3
"""Recolour the GOLD Thai pads into a discipline's colour (owner, 2026-12-20: "turn the pads to the color of the discipline
tabs but make the color noticeable"; MMA "a shiny black or another color that stands out"). Muay Thai keeps gold.

  python3 -I tools/recolor_pads.py --theme kickboxing IN.webp OUT.webp      a still (RGBA, transparent background)
  python3 -I tools/recolor_pads.py --theme mma --cell 376 strip.png out.png a sprite strip, frame by frame (cell width)
  python3 -I tools/recolor_pads.py --theme mma --video in.mp4 out.mp4       a green-screen clip, frame by frame (ffmpeg)
  python3 -I tools/recolor_pads.py --themes                                 print the themes

Which pixels: saturated gold (hue 29-55, sat >= 0.78) in thick, big blobs (the trim, drawstrings, logo and earrings are
thin or small; skin highlights are hue 23-25 and less saturated), grown 3 px into the pads' own darker shades and edge; skin, clothes, the
black straps and outlines are not touched. Each pad pixel keeps its light and shade: its brightness on the gold ramp
(value 0.55-0.98) is mapped onto the theme's ramp. MMA adds a white piping ring just inside each pad's black outline and
turns the brightest gold highlight into a silver sheen, so a black pad still reads against the black outfit.
Green-screen video frames: green is treated as background for the mask; the frame keeps its green so the usual keying
(tools/video_to_sprites.py) runs afterwards as for any clip.
"""
import argparse, colorsys, json, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pad_color import components

THEMES = {
    # hue (deg), saturation, value ramp (dark, light) for the pad face; piping/sheen colours or None
    'kickboxing': {'hue': 222, 'sat': 0.80, 'v': (0.62, 1.00), 'pipe': None, 'sheen': (205, 222, 255)},
    'mma': {'hue': 235, 'sat': 0.10, 'v': (0.09, 0.30), 'pipe': (236, 238, 246), 'sheen': (186, 190, 202)},
    'mma-silver': {'hue': 225, 'sat': 0.06, 'v': (0.55, 0.97), 'pipe': None, 'sheen': (250, 250, 255)},
}


def hsv_arrays(a):
    r, g, b = a[..., 0].astype(float), a[..., 1].astype(float), a[..., 2].astype(float)
    mx = np.maximum(np.maximum(r, g), b); mn = np.minimum(np.minimum(r, g), b); d = np.maximum(mx - mn, 1e-6)
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, (mx - mn) / np.maximum(mx, 1), mx / 255.0


def pad_pixels(rgba, k=None, grow=3):
    """Gold pad pixels. Pad gold is hue 29-55 and saturation >= 0.78 (the skin's highlights are hue 23-25, saturation
    ~0.7, so they never qualify); of those, only blobs that are thick (area / longest side >= 6 px at 560 px height) and
    big enough count: the pants stripes, drawstrings, logo and earrings are thin or small. Then the pad's stitched rim
    (short gold pieces cut up by the black stitches, within a few px of a pad face, never longer than a fifth of the
    figure, unlike the pants stripes) joins, and everything grows a few px into the pads' own shades and glints.
    k: scale against a 560 px figure frame (default: image height / 560; a video frame passes the figure's)."""
    a = rgba.astype(int); H = a.shape[0]; al = a[..., 3]; k = k or H / 560.0
    h, s, v = hsv_arrays(a)
    gold = (h >= 29) & (h <= 55) & (s >= 0.78) & (v >= 0.45) & (al > 0)
    keep = np.zeros_like(gold); rest = []
    for size, ys, xs in components(gold):
        long = max(ys.max() - ys.min(), xs.max() - xs.min()) + 1
        if size >= 250 * k * k and size / long >= 6 * k: keep[ys, xs] = True
        else: rest.append((size, long, ys, xs))
    near = keep.copy()
    for _ in range(max(2, round(5 * k))):
        near = near | np.roll(near, 1, 0) | np.roll(near, -1, 0) | np.roll(near, 1, 1) | np.roll(near, -1, 1)
    for size, long, ys, xs in rest:
        if long <= 110 * k and size >= 12 * k * k and near[ys, xs].any(): keep[ys, xs] = True
    warm = (h >= 26) & (h <= 62) & (s >= 0.35) & (v >= 0.25) & (al > 0)   # the pads' own darker shades and soft edge
    warm |= (h >= 30) & (h <= 70) & (s >= 0.12) & (v >= 0.85) & (al > 0)  # pale yellow specular glints on the pad
    for _ in range(max(grow, round(grow * k))):
        keep = keep | ((np.roll(keep, 1, 0) | np.roll(keep, -1, 0) | np.roll(keep, 1, 1) | np.roll(keep, -1, 1)) & warm)
    return keep


def recolor(rgba, theme, h_ref=None):
    """rgba: HxWx4 uint8. Returns a new array. h_ref: figure height for the piping width (default image height)."""
    T = THEMES[theme]; out = rgba.copy(); m = pad_pixels(rgba, k=(h_ref / 560.0) if h_ref else None)
    if not m.any(): return out, 0
    px = rgba[m][:, :3].astype(float) / 255.0
    hsv = np.array([colorsys.rgb_to_hsv(*p) for p in px])
    t = np.clip((hsv[:, 2] - 0.55) / (0.98 - 0.55), 0, 1)
    v0, v1 = T['v']; v = v0 + t * (v1 - v0)
    rgb = np.array([colorsys.hsv_to_rgb(T['hue'] / 360.0, T['sat'], vv) for vv in v])
    new = (rgb * 255 + 0.5).astype(np.uint8)
    if T['sheen'] is not None:
        hi = hsv[:, 2] >= 0.95
        new[hi] = (0.55 * np.array(T['sheen']) + 0.45 * new[hi]).astype(np.uint8)
    out[m, :3] = new
    if T['pipe'] is not None:
        k = max(1, round(2.2 * (h_ref or rgba.shape[0]) / 560))
        inner = m.copy()
        for _ in range(k): inner = inner & np.roll(inner, 1, 0) & np.roll(inner, -1, 0) & np.roll(inner, 1, 1) & np.roll(inner, -1, 1)
        ring = m & ~inner
        out[ring, :3] = T['pipe']
    return out, int(m.sum())


def do_image(src, dst, theme, cell=0):
    im = Image.open(src); was_p = im.mode == 'P'; a = np.asarray(im.convert('RGBA')).copy()
    if cell:
        n = 0
        for x in range(0, a.shape[1], cell):
            a[:, x:x + cell], c = recolor(a[:, x:x + cell], theme); n += c
    else:
        a, n = recolor(a, theme)
    o = Image.fromarray(a, 'RGBA')
    if dst.endswith('.webp'): o.save(dst, 'WEBP', lossless=True, quality=100, method=6)
    elif was_p: o.quantize(colors=255, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(dst, optimize=True)
    else: o.save(dst, optimize=True)
    return n


def do_video(src, dst, theme):
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, os.path.join(tmp, '%05d.png')], check=True)
        fps = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=r_frame_rate',
                              '-of', 'csv=p=0', src], capture_output=True, text=True).stdout.strip() or '24'
        n = 0
        for f in sorted(os.listdir(tmp)):
            p = os.path.join(tmp, f); rgb = np.asarray(Image.open(p).convert('RGB')).astype(int)
            alpha = np.where((rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2])) > 60, 0, 255)   # green screen = background
            a = np.dstack([rgb, alpha]).astype(np.uint8)
            fg = alpha > 0; ys = np.where(fg.any(1))[0]; href = (ys[-1] - ys[0]) if len(ys) else None
            o, c = recolor(a, theme, h_ref=href * 560 / 540 if href else None); n += c
            Image.fromarray(o[..., :3]).save(p)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', fps, '-i', os.path.join(tmp, '%05d.png'),
                        '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '14', dst], check=True)
    return n


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--theme', choices=sorted(THEMES)); ap.add_argument('--themes', action='store_true')
    ap.add_argument('--cell', type=int, default=0, help='strip cell width: recolour each frame on its own')
    ap.add_argument('--video', action='store_true'); ap.add_argument('src', nargs='?'); ap.add_argument('dst', nargs='?')
    a = ap.parse_args()
    if a.themes: print(json.dumps(THEMES, indent=1)); sys.exit()
    n = do_video(a.src, a.dst, a.theme) if a.video else do_image(a.src, a.dst, a.theme, a.cell)
    print(f'{a.dst}: {n} pad px recoloured ({a.theme})')
