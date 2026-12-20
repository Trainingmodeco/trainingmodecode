#!/usr/bin/env python3
"""Build one trainer's full pad-holder animation set from Higgsfield clips (chroma-green background).

  python3 -I tools/build_trainer_set.py --trainer male --out assets/higgsfield/male \
      --clip idle=idle.mp4 --clip left=left.mp4 --clip right=right.mp4 --clip low=low.mp4

Pass 1 keys every clip to find its box; the UNION box is then forced on every clip (pass 2) so all states share one cell size
and one foot anchor (no sideways jump between states). All states are then remapped to ONE trainer-wide palette so colours
never shimmer when states switch. Writes <out>/<state>/strip.png, <out>/manifest.json, <out>/sheet.png, <out>/sequence.gif.
One-way clips (neutral -> pose) are ping-ponged into loops; 'idle' is already a loop. AI output = first pass: hand-clean in Aseprite."""
import argparse, json, os, subprocess, sys
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('--trainer', required=True); ap.add_argument('--out', required=True)
ap.add_argument('--clip', action='append', required=True, help='state=video.mp4 (repeat)')
ap.add_argument('--height', type=int, default=168); ap.add_argument('--colors', type=int, default=32)
ap.add_argument('--palette-poses', help='dir of approved {trainer}-{neutral,left,right,low}.webp: build the palette from THIS art (brand colours) instead of the drifted video frames')
ap.add_argument('--every', type=int, default=3, help='keep every Nth video frame of strike clips'); ap.add_argument('--idle-every', type=int, help='same for the idle loop (default: --every)'); ap.add_argument('--fps', type=int, default=8)
ap.add_argument('--pad', choices=['red', 'gold'], default='red', help='pad colour for the orientation QA: red = focus mitts, gold = Thai pads (only large gold blobs count: the gold trim is ignored, tools/pad_color.py)')
ap.add_argument('--forward-only', action='store_true', help='strike strips hold only the raise (neutral -> target); the game plays it backwards to lower. Halves the bytes vs ping-pong')
a = ap.parse_args()
tool = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'video_to_sprites.py')
clips = [c.split('=', 1) for c in a.clip]

def run(state, video, extra):
    d = os.path.join(a.out, state)
    cmd = [sys.executable, '-I', tool, '--video', video, '--out', d, '--height', str(a.height), '--colors', str(a.colors),
           '--every', str((a.idle_every or a.every) if state == 'idle' else a.every), '--fps', str(a.fps), '--key', 'green'] + (['--pingpong'] if state != 'idle' and not a.forward_only else []) + extra
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return d, json.load(open(os.path.join(d, 'frames.json')))

boxes = [run(s, v, [])[1]['box'] for s, v in clips]                          # pass 1: each clip's own box
union = [min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)]
meta = {s: run(s, v, ['--crop', ','.join(map(str, union))]) for s, v in clips}  # pass 2: one shared box

# trainer-wide palette from every opaque pixel of every state
strips = {s: Image.open(os.path.join(d, 'strip.png')).convert('RGBA') for s, (d, m) in meta.items()}
px = np.concatenate([np.asarray(im).reshape(-1, 4)[np.asarray(im).reshape(-1, 4)[:, 3] > 0][:, :3] for im in strips.values()])
if a.palette_poses:   # the approved art is the colour authority (video re-renders gold as copper and mutes everything)
    ref = [np.asarray(Image.open(os.path.join(a.palette_poses, f'{a.trainer}-{n}.webp')).convert('RGBA')).reshape(-1, 4) for n in ('neutral', 'left', 'right', 'low')]
    px = np.concatenate([r[r[:, 3] > 128][:, :3] for r in ref])
pal = Image.fromarray(px.reshape(1, -1, 3).astype('uint8')).quantize(colors=a.colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
used = set(); W = H = None; frames = {}
for s, im in strips.items():
    al = im.split()[3]; q = im.convert('RGB').quantize(palette=pal, dither=Image.Dither.NONE).convert('RGBA'); q.putalpha(al)
    W, H = meta[s][1]['cell']; n = meta[s][1]['frames']
    frames[s] = [q.crop((i * W, 0, (i + 1) * W, H)) for i in range(n)]
    used |= {p[:3] for p in q.getdata() if p[3] > 0}


# --- orientation QA. AI video did NOT reliably honour the end frame's left/right (5 of 6 clips came out mirrored), so detect which side
# the raised mitt is really on and mirror any clip that contradicts its state name. Axis = the trainer's foot centre, so the body doesn't slide.
from PIL import ImageOps
def body_axis(f):
    a = np.asarray(f)[:, :, 3] > 0; ys, xs = np.where(a); low = ys >= ys.max() - int(0.12 * f.height); return float(xs[low].mean())
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pad_color import pad_mask
def red_mask(f):
    return pad_mask(np.asarray(f), a.pad)                                       # mitt red, or the Thai pads' large gold blobs
def red_xs(f):
    return np.where(red_mask(f))[1]                                            # x of every pad pixel
def raised_side(f, nl, nr):
    """Which way did the red mass extend beyond its NEUTRAL horizontal band (nl..nr)? A raised mitt pushes red out on its own side; hair
    specks that share the mitt's palette colour stay inside the band, so (unlike 'highest red pixel') this cannot be fooled by hair."""
    xs = red_xs(f); return 'L' if (nl - xs.min()) >= (xs.max() - nr) else 'R'
def flip(f, axis):
    out = Image.new('RGBA', f.size, (0, 0, 0, 0)); out.paste(ImageOps.mirror(f), (int(round(2 * axis - (f.width - 1))), 0)); return out
axis = body_axis(frames['idle'][0]) if 'idle' in frames else W / 2
# Re-pad every frame so the body axis sits at the cell's centre: a mirrored clip then has exactly as much room as the original
# (otherwise an off-centre axis pushes a flipped mitt past the cell edge and slices it off).
Wn = int(np.ceil(2 * max(axis, W - axis))); Wn += Wn % 2; shift = int(round(Wn / 2 - axis))
def repad(f): o = Image.new('RGBA', (Wn, H), (0, 0, 0, 0)); o.paste(f, (shift, 0)); return o
frames = {st: [repad(f) for f in fs] for st, fs in frames.items()}; W = Wn; axis = axis + shift
n0 = red_xs(frames['idle'][0]); nl, nr = int(n0.min()), int(n0.max())
expect = {'left': 'L', 'right': 'R', 'low': 'L'}                              # 'low' target = left mitt high, right mitt flat at the waist
moved_expect = {'centerL': 'L', 'upperL': 'L'}                                # one mitt goes to the face / under the chin; canonical = the SCREEN-LEFT mitt moves (game mirrors it for the other hand)
def moved_side(f0, f1, ax):
    """Which mitt left its neutral spot? The one whose neutral red area is LEAST still red in the final frame."""
    a0, a1 = red_mask(f0), red_mask(f1); c = int(round(ax)); keep = a0 & a1
    stay_l = keep[:, :c].sum() / max(1, a0[:, :c].sum()); stay_r = keep[:, c:].sum() / max(1, a0[:, c:].sum())
    return 'L' if stay_l < stay_r else 'R'
last_fwd = lambda fs: fs[-1] if a.forward_only else fs[(len(fs) + 1) // 2 - 1]
orient = {}
for st, fs in frames.items():
    if st in moved_expect:
        side = moved_side(fs[0], last_fwd(fs), axis)
        orient[st] = {'detected': side, 'expected': moved_expect[st], 'mirrored_by_tool': side != moved_expect[st]}
        if side != moved_expect[st]: frames[st] = [flip(f, axis) for f in fs]
    if st in expect:
        side = raised_side(last_fwd(fs), nl, nr)                                # last forward frame
        orient[st] = {'detected': side, 'expected': expect[st], 'mirrored_by_tool': side != expect[st]}
        if side != expect[st]: frames[st] = [flip(f, axis) for f in fs]
def save_indexed(im, path):
    """Lossless indexed PNG (transparent index 0 + the exact opaque colours): ~4x smaller than RGBA for limited-palette art.
    Falls back to RGBA if alpha is not binary or there are more than 255 colours."""
    cols = im.getcolors(maxcolors=1 << 20) or []
    pal = sorted({c[:3] for n, c in cols if c[3] > 0})
    if any(c[3] not in (0, 255) for n, c in cols) or len(pal) > 255: im.save(path); return
    ix = {c: i + 1 for i, c in enumerate(pal)}; out = Image.new('P', im.size, 0); src, dst = im.load(), out.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, al = src[x, y]
            if al: dst[x, y] = ix[(r, g, b)]
    flat = [0, 0, 0] + [v for c in pal for v in c]; out.putpalette(flat + [0] * (768 - len(flat)))
    out.save(path, 'PNG', optimize=True, transparency=0, bits=5 if len(pal) < 31 else 8)

for st, fs in frames.items():
    strip = Image.new('RGBA', (W * len(fs), H))
    for i, f in enumerate(fs): strip.paste(f, (i * W, 0))
    save_indexed(strip, os.path.join(meta[st][0], 'strip.png'))

void = (8, 0, 18, 255)
def show(f, k=3): c = Image.new('RGBA', f.size, void); c.alpha_composite(f); return c.resize((f.width * k, f.height * k), Image.NEAREST)
order = [s for s in ('idle', 'left', 'idle', 'right', 'idle', 'low', 'idle') if s in frames]
back = lambda s_, fs_: fs_[-2:0:-1] if (a.forward_only and s_ != 'idle') else []   # preview GIF plays raise then lower
seq = [show(f).convert('P', palette=Image.ADAPTIVE) for s in order for f in frames[s] + back(s, frames[s])]
seq[0].save(os.path.join(a.out, 'sequence.gif'), save_all=True, append_images=seq[1:], duration=int(1000 / a.fps), loop=0, disposal=2)
rows = [Image.new('RGBA', (W * 12, H), void) for _ in frames]               # contact sheet: one row per state (first 12 frames)
for r, (s, fs) in zip(rows, frames.items()):
    for i, f in enumerate(fs[:12]): r.alpha_composite(f, (i * W, 0))
sheet = Image.new('RGB', (W * 12, H * len(rows)), void[:3])
for i, r in enumerate(rows): sheet.paste(r.convert('RGB'), (0, i * H))
sheet.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST).save(os.path.join(a.out, 'sheet.png'))
json.dump({'trainer': a.trainer, 'cell': [W, H], 'anchor': [W // 2, H], 'fps': a.fps, 'palette_colors': len(used), 'shared_box_px': union, 'forward_only': a.forward_only, 'every': {'strike': a.every, 'idle': a.idle_every or a.every}, 'orientation_qa': orient, 'body_axis_px': round(axis, 1),
           'states': {s: {'strip': f'{s}/strip.png', 'frames': meta[s][1]['frames'], 'source': os.path.basename(v)} for (s, v) in clips}},
          open(os.path.join(a.out, 'manifest.json'), 'w'), indent=1)
print('orientation:', {k: ('MIRRORED' if v['mirrored_by_tool'] else 'ok') for k, v in orient.items()})
print(f"{a.trainer}: {len(frames)} states, cell {W}x{H}, trainer-wide palette {len(used)} colours, frames " + ', '.join(f"{s}={len(f)}" for s, f in frames.items()))
