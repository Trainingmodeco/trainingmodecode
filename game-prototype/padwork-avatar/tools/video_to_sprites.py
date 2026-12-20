#!/usr/bin/env python3
"""Turn an AI video clip of a trainer into clean pixel-sprite frames.

  python3 -I tools/video_to_sprites.py --video clip.mp4 --out out_dir [--height 168] [--colors 32] [--every 4] [--fps 6] [--key green|auto] [--pingpong]

Pipeline: ffmpeg frames -> cut the character from the flat background (binary alpha) -> crop to one shared box ->
align every frame to a common FOOT baseline -> BOX-downscale to a true sprite height -> ONE shared N-colour palette
for the whole clip (no dithering) -> horizontal strip PNG + frames.json + preview GIF + before/after sheet.

Why: the founder's sheets hold 230k-530k distinct colours (smooth illustration, not pixel art), and AI video adds codec
softness. Reducing to one shared palette at a small native size is what makes frames read as crisp, consistent pixel art.
AI output is a FIRST PASS: hand-clean in Aseprite before shipping (see ART_BIBLE.md / ANIMATION_SPEC.md).
Needs: ffmpeg on PATH, Pillow, numpy.
"""
import argparse, json, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw

ap = argparse.ArgumentParser()
ap.add_argument('--video', required=True); ap.add_argument('--out', required=True)
ap.add_argument('--height', type=int, default=168, help='native sprite height in px (SF-class sprites are ~120-170)')
ap.add_argument('--colors', type=int, default=32, help='size of the ONE shared palette')
ap.add_argument('--every', type=int, default=4, help='keep every Nth video frame (24fps/4 = 6fps, choppy on purpose)')
ap.add_argument('--fps', type=int, default=6, help='playback fps of the preview GIF / frames.json')
ap.add_argument('--thresh', type=int, default=14, help='how close to the background colour counts as background (kept small: dark clothes are near it)')
ap.add_argument('--scale', type=int, default=3, help='preview upscale (nearest neighbour)')
ap.add_argument('--key', choices=['green', 'auto'], default='green',
                help='green = clip was generated on flat #00FF00 (robust; REQUIRED for dark clothing). auto = background is whatever the corner colour is; fails on dark-on-dark')
ap.add_argument('--crop', help='x0,top,x1,base in video pixels: force one shared box so several clips of the same trainer line up (see build_trainer_set.py)')
ap.add_argument('--pingpong', action='store_true', help='append the frames in reverse so a one-way move becomes a loop')
ap.add_argument('--no-align', action='store_true', help='keep each frame where it is (hops, a walk off the frame): no per-frame foot alignment; frames without the character stay empty')
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)

with tempfile.TemporaryDirectory() as tmp:
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a.video, os.path.join(tmp, '%04d.png')], check=True)
    files = sorted(f for f in os.listdir(tmp) if f.endswith('.png'))[::a.every]
    raw = [np.asarray(Image.open(os.path.join(tmp, f)).convert('RGB')).astype(int) for f in files]

bg = np.median(raw[0][:40, :40].reshape(-1, 3), axis=0)                      # flat background colour from the corner
def border_background(near, k=2):
    """True where `near` pixels connect (4-neighbour) to the image border. (PIL's ImageDraw.floodfill silently does nothing on
    some Pillow builds, so this is explicit.) Runs on a k-times smaller grid for speed."""
    sm = near[::k, ::k]; h, w = sm.shape
    flat = bytearray(sm.astype('uint8').ravel()); seen = bytearray(h * w)
    stack = [i for i in list(range(w)) + [(h - 1) * w + x for x in range(w)] + [y * w for y in range(h)] + [y * w + w - 1 for y in range(h)] if flat[i]]
    for i in stack: seen[i] = 1
    while stack:
        i = stack.pop(); y, x = divmod(i, w)
        for j in ((i - w) if y else -1, (i + w) if y < h - 1 else -1, (i - 1) if x else -1, (i + 1) if x < w - 1 else -1):
            if j >= 0 and flat[j] and not seen[j]: seen[j] = 1; stack.append(j)
    bgm = np.frombuffer(seen, dtype='uint8').reshape(h, w).astype(bool)
    return np.repeat(np.repeat(bgm, k, 0), k, 1)[:near.shape[0], :near.shape[1]]

def cutout(r):
    """Character mask. green: 'greener than red/blue' is background (black clothes are nowhere near green). auto: only works when the
    character is clearly different from a flat background; dark clothing on a near-black background CANNOT be separated this way."""
    if a.key == 'green':
        return (r[:, :, 1] - np.maximum(r[:, :, 0], r[:, :, 2])) <= 60
    return ~border_background(np.abs(r - bg).max(axis=2) <= a.thresh)

def despill(r):
    """Pull green fringe off edge pixels (video chroma bleeding): clamp G to max(R,B)."""
    if a.key != 'green': return r
    r = r.copy(); r[:, :, 1] = np.minimum(r[:, :, 1], np.maximum(r[:, :, 0], r[:, :, 2])); return r
masks = [cutout(r) for r in raw]
raw = [despill(r) for r in raw]
box = [(np.where(m.any(1))[0][[0, -1]], np.where(m.any(0))[0][[0, -1]]) if m.any() else None for m in masks]
bx = [b for b in box if b is not None]
x0 = min(b[1][0] for b in bx); x1 = max(b[1][1] for b in bx) + 1          # one shared horizontal crop (keeps real sway)
base = max(b[0][1] for b in bx) + 1                                         # common foot baseline
top = min(b[0][0] for b in bx)
if a.crop: x0, top, x1, base = map(int, a.crop.split(','))
Hc, Wc = base - top, x1 - x0
S = a.height / Hc; W = max(1, round(Wc * S)); H = a.height

cut, kept = [], []
for r, m, b in zip(raw, masks, box):
    shift = 0 if (a.no_align or b is None) else base - (b[0][1] + 1)        # slide so this frame's feet sit on the baseline
    canvas = np.zeros((Hc, Wc, 3), 'uint8'); alpha = np.zeros((Hc, Wc), 'uint8')
    ys, ye = max(0, top + shift), min(r.shape[0], base + shift)
    seg = r[ys:ye, x0:x1]; sm = m[ys:ye, x0:x1]
    oy = ys - (top + shift)
    canvas[oy:oy + seg.shape[0], :seg.shape[1]] = seg; alpha[oy:oy + sm.shape[0], :sm.shape[1]] = sm * 255
    im = Image.fromarray(canvas).resize((W, H), Image.BOX)
    al = Image.fromarray(alpha).resize((W, H), Image.BOX).point(lambda v: 255 if v >= 128 else 0)   # binary alpha: pixel-art edges
    cut.append((im, al))

# ONE shared palette for the whole clip, from every opaque pixel of every frame
px = np.concatenate([np.asarray(i).reshape(-1, 3)[np.asarray(al).reshape(-1) > 0] for i, al in cut])
pal = Image.fromarray(px.reshape(1, -1, 3).astype('uint8')).quantize(colors=a.colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
frames = []
for im, al in cut:
    q = im.quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB')
    f = q.convert('RGBA'); f.putalpha(al); frames.append(f)

if a.pingpong: frames = frames + frames[-2:0:-1]
strip = Image.new('RGBA', (W * len(frames), H))
for i, f in enumerate(frames): strip.paste(f, (i * W, 0))
strip.save(os.path.join(a.out, 'strip.png'))
used = len({p for f in frames for p in f.getdata() if p[3] > 0})
json.dump({'box': [int(x0), int(top), int(x1), int(base)], 'frames': len(frames), 'cell': [W, H], 'anchor': [W // 2, H], 'fps': a.fps, 'palette_colors': used,
           'source_video': os.path.basename(a.video), 'every_nth_frame': a.every}, open(os.path.join(a.out, 'frames.json'), 'w'), indent=1)

void = (8, 0, 18, 255); pv = []
for f in frames:
    c = Image.new('RGBA', f.size, void); c.alpha_composite(f); pv.append(c.resize((W * a.scale, H * a.scale), Image.NEAREST).convert('P', palette=Image.ADAPTIVE))
pv[0].save(os.path.join(a.out, 'preview.gif'), save_all=True, append_images=pv[1:], duration=int(1000 / a.fps), loop=0, disposal=2)

# before/after: raw video frame (smoothed to display size) vs cleaned sprite, at the first frame and the most-moved frame
mv = [np.abs(r - raw[0]).mean() for r in raw]; pick = [0, int(np.argmax(mv))]; DH = 360
cells = []
for i in pick:
    r = Image.fromarray(raw[i].astype('uint8')).crop((x0, top, x1, base)); r = r.resize((int(r.width * DH / r.height), DH), Image.LANCZOS)
    c = Image.new('RGBA', frames[i].size, void); c.alpha_composite(frames[i]); c = c.resize((int(W * DH / H), DH), Image.NEAREST).convert('RGB')
    cells += [r, c]
sheet = Image.new('RGB', (sum(c.width for c in cells) + 12 * (len(cells) - 1), DH), (30, 20, 50)); x = 0
for c in cells: sheet.paste(c, (x, 0)); x += c.width + 12
sheet.save(os.path.join(a.out, 'before-after.png'))
print(f'{len(frames)} frames, cell {W}x{H}, shared palette {used} colours, strip {os.path.getsize(os.path.join(a.out, "strip.png")) / 1024:.0f} KB')
