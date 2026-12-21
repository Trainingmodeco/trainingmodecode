#!/usr/bin/env python3
"""Trainer STARTER and FAIL / FAIL_CAMERA animations from the approved stills only (owner, 2026-12-20: "words and approved
stills first, video only if that does not work"). Plan: INTRO-FAIL-ANIMATIONS.md. Called by tools/discipline.py (after
tools/thai_clips.py); also runs on its own:

  python3 -I tools/intro_fail.py [dist-dir]

1. Assets (dist/moves/intro/, a few KB each): for each trainer, in each pad colour (Muay Thai gold, Kickboxing blue, MMA
   black/white), the PADS_DOWN still with one pad cut out (`<t>-pads-down-one[-suf].webp`) and that pad on its
   own (`<t>-pad[-suf].webp`): the screen-right pad, the one that shows its face, is the thrown one. Boxing has no
   pads-down pose and its red mitts cover the hands and chest (cutting one out leaves a hole), so the still-based Boxing
   STARTER and walk-off play on its neutral still with no throw, and never FAIL_CAMERA. Both trainers have Boxing
   video clips (2026-12-21, BOXING-ART.md): they throw a real mitt, and the page flies `<t>-mitt.webp` (the screen-right
   mitt of the neutral still, cut on its own) at the glass for their Boxing FAIL_CAMERA.
   The PADS_DOWN stills are copied to dist/moves/poses/. The neck line and head span of each still go into the module
   (the head turns about the neck for the neck crack and the head shake).
2. Page: the TM-INTRO module (end of <body>, after the embed and award modules, so its finish() wraps theirs) and one
   one-token edit in the trainer draw call (the round's trainer is hidden while an animation draws its own).
   Triggers and timings are in one CFG block at the top of the module.
"""
import json, pathlib, re, sys
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']
SUFS = ['', '-kickboxing', '-mma']


def hsv(a):
    from recolor_pads import hsv_arrays
    return hsv_arrays(a.astype(int))


def grow(m, n):
    for _ in range(n):
        m = m | np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)
    return m


def hull_mask(shape, ys, xs):
    """Filled convex hull of the points (monotone chain), as a mask."""
    from PIL import ImageDraw
    pts = sorted(set(zip(xs.tolist(), ys.tolist())))
    def half(ps):
        h = []
        for p in ps:
            while len(h) >= 2 and (h[-1][0] - h[-2][0]) * (p[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (p[0] - h[-2][0]) <= 0: h.pop()
            h.append(p)
        return h
    hull = half(pts)[:-1] + half(pts[::-1])[:-1]
    im = Image.new('L', (shape[1], shape[0]), 0); ImageDraw.Draw(im).polygon(hull, fill=255)
    return np.asarray(im) > 0


def cut(a, face):
    """The prop: everything inside the convex hull of its coloured face (the straps across it too) plus the black outline
    within 5 px, never skin (hue 5-24: the hand in the strap stays with the trainer)."""
    h, s, v = hsv(a); al = a[..., 3] > 0
    skin = (h >= 5) & (h <= 24) & (s >= 0.3) & (v >= 0.3)
    ys, xs = np.where(face); inside = hull_mask(face.shape, ys, xs)
    m = (inside & ~skin) | face
    m = m | (grow(m, 5) & (v < 0.34) & ~skin)
    return m & al


def neck(a, axis):
    """Neck line (y) and head span (x0, x1) in the 380x560 frame: the narrowest row of the silhouette in a band around the
    axis between 10% and 22% of the figure height below the head top."""
    al = a[..., 3] > 0; ys = np.where(al.any(1))[0]; top, bot = ys.min(), ys.max(); H = bot - top
    band = al[:, max(0, int(axis - 0.16 * H)):int(axis + 0.16 * H)]
    rows = range(int(top + 0.10 * H), int(top + 0.22 * H))
    widths = [(band[y].sum(), y) for y in rows]
    y = min(widths)[1]
    cols = np.where(al[top:y].any(0))[0]
    x0 = max(cols.min(), int(axis - 0.13 * H)); x1 = min(cols.max(), int(axis + 0.13 * H))
    return [int(y), int(x0), int(x1)]


def red_mask(a):
    """The red boxing mitts (the stills' #C0262B family and the 32-colour strips' darker reds): red hue, saturated."""
    h, s, v = hsv(a)
    return ((h <= 8) | (h >= 345)) & (s >= 0.5) & (v >= 0.3) & (a[..., 3] > 0)


def save(im, path):
    im.save(path, 'WEBP', lossless=True, quality=100, method=6)


def build_assets(dist):
    from recolor_pads import pad_pixels
    from pad_color import components
    poses = ROOT / 'assets' / 'padwork-poses'; out = dist / 'moves' / 'intro'; out.mkdir(parents=True, exist_ok=True)
    data = {}
    for t in ('male', 'female'):
        pj = json.load(open(poses / f'{t}-thai-pads.json')); axis = pj['axis']
        down = np.asarray(Image.open(poses / f'{t}-thai-pads-down.webp').convert('RGBA'))
        faces = pad_pixels(down, k=1.0); face = np.zeros(faces.shape, bool)
        for n, ys, xs in components(faces):      # the screen-right pad shows its face; the other one hangs edge-on
            if n >= 40 and xs.mean() > axis + 30: face[ys, xs] = True
        m = cut(down, face); ys, xs = np.where(m); box = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]
        for suf in SUFS:
            im = np.asarray(Image.open(poses / f'{t}-thai-pads-down{suf}.webp').convert('RGBA')).copy()
            Image.fromarray(im).save(dist / 'moves' / 'poses' / f'{t}-thai-pads-down{suf}.webp', 'WEBP', quality=90, method=6)
            pad = np.zeros_like(im); pad[m] = im[m]
            save(Image.fromarray(pad).crop(box), out / f'{t}-pad{suf}.webp')
            one = im.copy(); one[m] = 0; save(Image.fromarray(one), out / f'{t}-pads-down-one{suf}.webp')
        ready = np.asarray(Image.open(poses / f'{t}-thai-ready.webp').convert('RGBA'))
        # Boxing: no pads-down pose, and the red mitt covers the hand and chest, so cutting it out leaves a hole through the
        # body: Boxing gets the neck crack / hops and the walk-off on its neutral still, with no throw (see the module).
        neu = np.asarray(Image.open(dist / 'moves' / 'poses' / f'{t}.webp').convert('RGBA'))
        nal = neu[..., 3] > 0; nax = float(np.where(nal[-12:].any(0))[0].mean())
        # The Boxing video clips (male, 2026-12-21) throw a real mitt, so the page needs a red mitt to fly at the glass: the
        # screen-right mitt of the neutral still, cut on its own (only the sprite is used; the holed still never is).
        mf = np.zeros(nal.shape, bool)
        for n, ys, xs in components(red_mask(neu)):
            if n >= 200 and xs.mean() > nax: mf[ys, xs] = True
        mm = cut(neu, mf); ys, xs = np.where(mm); mbox = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]
        mitt = np.zeros_like(neu); mitt[mm] = neu[mm]; save(Image.fromarray(mitt).crop(mbox), out / f'{t}-mitt.webp')
        data[t] = {'axis': axis, 'thai': {'pad': box, 'neck': {'down': neck(down, axis), 'ready': neck(ready, axis)}},
                   'box': {'pad': mbox, 'axis': round(nax, 1), 'neck': {'down': neck(neu, nax), 'ready': neck(neu, nax)}}}
        print(f'intro {t}: thrown pad {box}, neck {data[t]["thai"]["neck"]}')
    (out / 'intro.json').write_text(json.dumps(data, indent=1))
    return data


# The video-reference clips (owner, 2026-12-20: "lets use my videos as reference"): Seedance 2.5 with the owner's three
# phone videos as motion reference and our stills as first (and, for the starters, last) frame. Keyed once in gold,
# Kickboxing and MMA by recolor_pads.py frame by frame, in assets/higgsfield-intro/<t>/<anim>/<theme>/ (no per-frame foot
# alignment: the hops and the walk-off stay). Here each is fitted to its first still (STARTER: PADS_DOWN; FAIL: READY) with
# the Thai clips' fit (head-to-feet height, foot line, feet centre) and drawn into 304x448 cells like dist/moves/thai/.
# ev: times in ms inside the clip: release (the pad leaves the hand), impact (FAIL_CAMERA: the pad reaches the glass).
# hold: frame indices replaced by the previous frame (a smeared frame of the throw at the camera).
# from/keep/launch: a clip spliced from another one's frames; ev.launch (ms) and ev.at (the point in the trainer's box) start
# the page's pad flight at the glass from where the pad was in frame `launch`.
CLIPS = {'male': {'starter': {'still': 'pads-down'}, 'fail': {'still': 'ready', 'ev': {'release': 2100}},
                  # teeth: frames where he grits his teeth, which the video model drew in pad gold (owner: "teeth need to be
                  # white"); they are painted off-white in all three pad colours (see whiten_teeth).
                  'fail-camera': {'still': 'ready', 'ev': {'impact': 2200}, 'hold': [18], 'teeth': list(range(8, 19))}},
         'female': {'starter': {'still': 'pads-down'}, 'fail': {'still': 'ready', 'ev': {'release': 2200}},
                    # FAIL_CAMERA from her FAIL clip (her own camera takes failed): the owner cut the throw to the left
                    # (frames 18-20, her arm swinging out to the left after the pad leaves the frame): the pad held overhead
                    # (17) goes straight to her empty raised hand (21, the follow-through), and at that cut the page's pad
                    # flies from where the pad was in frame 17 to the glass.
                    'fail-camera': {'from': 'fail', 'still': 'ready', 'keep': list(range(0, 18)) + list(range(21, 41)), 'launch': 17}}}
# Boxing, male only until the owner approves (owner, 2026-12-21: "option 2", Boxing-specific clips from the neutral still with
# the red mitts, not a recolour of the Thai-pad clips). Same recipe: Seedance 2.5 omni_reference, the owner's starter and
# fail videos as motion reference, the green neutral still as the first (and for the STARTER the last) frame. One colour
# (red), keyed into assets/higgsfield-intro/male/boxing-<anim>/red/, fitted to the neutral still (the Boxing round draws
# the trainer in the neutral still's box). FAIL_CAMERA is spliced from the FAIL clip like the female kick one: frames
# 18-20 (the mitt swung out and released to the left) are cut, and the page's mitt flies at the glass from where the mitt
# is held overhead in frame 17. The female trainer's Boxing clips follow below.
CLIPS['male'].update({
    'boxing-starter': {'still': 'neutral', 'themes': [('red', '')]},
    'boxing-fail': {'still': 'neutral', 'themes': [('red', '')], 'ev': {'release': 2400}},
    'boxing-fail-camera': {'from': 'boxing-fail', 'still': 'neutral', 'themes': [('red', '')],
                           'keep': list(range(0, 18)) + list(range(21, 41)), 'launch': 17}})
# Female Boxing (owner, 2026-12-21: "yes make the female Boxing starter and fail"): the same recipe on her neutral still. In
# her FAIL the thrown mitt sails up out of the frame (16-18) and then falls back in (19-20): `solo` keeps only the trainer
# in those frames (the largest blob and what touches its box). FAIL_CAMERA keeps her whole clip and cuts the mitt from
# frames 16-20 instead; the page's mitt flies at the glass from where it is in frame 15 (held overhead).
CLIPS['female'].update({
    'boxing-starter': {'still': 'neutral', 'themes': [('red', '')]},
    'boxing-fail': {'still': 'neutral', 'themes': [('red', '')], 'ev': {'release': 2000}, 'solo': [19, 20]},
    'boxing-fail-camera': {'from': 'boxing-fail', 'still': 'neutral', 'themes': [('red', '')],
                           'solo': [16, 17, 18, 19, 20], 'launch': 15}})
THEMES = (('gold', ''), ('kickboxing', '-kickboxing'), ('mma', '-mma'))


def solo(cell):
    """Only the trainer: the largest opaque blob and any blob that touches its box (a strand of hair, a hand); a prop that
    has left the hand (the thrown mitt, away from the body) is cleared."""
    a = np.asarray(cell).copy(); bl = _blobs(a[..., 3] > 0)
    if len(bl) < 2: return cell
    big = max(bl, key=len); y0, x0 = big.min(0); y1, x1 = big.max(0)
    for p in bl:
        if p is big: continue
        if p[:, 0].max() < y0 or p[:, 0].min() > y1 or p[:, 1].max() < x0 or p[:, 1].min() > x1: a[p[:, 0], p[:, 1]] = 0
    return Image.fromarray(a)


def match_idle(row, t, dist, w=None):
    """Palette pass for the Boxing clips (2026-12-21): the video clips come out a little darker and less saturated than the
    round's idle strip they hand over to. A per-channel histogram match of the clip's first frame (the neutral pose) onto
    the idle strip's first frame gives three 256-entry curves, applied to every frame of the clip."""
    idle = Image.open(dist / 'moves' / 'anim' / f'{t}-idle.png').convert('RGBA'); cw = idle.width // 33
    r = np.asarray(idle.crop((0, 0, cw, idle.height))).astype(float); r = r[r[..., 3] > 200][:, :3]
    a = np.asarray(row).copy(); f0 = a[:, :(w or tc_OW())]; s = f0[f0[..., 3] > 200][:, :3].astype(float)
    for c in range(3):
        sv = np.interp(np.arange(256), np.sort(s[:, c]), np.linspace(0, 1, len(s)))
        lut = np.clip(np.interp(sv, np.linspace(0, 1, len(r)), np.sort(r[:, c])), 0, 255).astype(np.uint8)
        a[..., c] = lut[a[..., c]]
    return Image.fromarray(a)


def tc_OW():
    import thai_clips as tc
    return tc.OW


def _blobs(m):
    from collections import deque
    H, W = m.shape; seen = np.zeros((H, W), bool); out = []
    for y, x in zip(*np.where(m)):
        if seen[y, x]: continue
        seen[y, x] = True; q = deque([(y, x)]); pts = []
        while q:
            a, b = q.popleft(); pts.append((a, b))
            for c in (a - 1, a, a + 1):
                for d in (b - 1, b, b + 1):
                    if 0 <= c < H and 0 <= d < W and m[c, d] and not seen[c, d]: seen[c, d] = True; q.append((c, d))
        out.append(np.array(pts))
    return out

def teeth_mask(gold_cell):
    """The teeth in a frame of a gold clip that shows them: the clips are quantised to 32 colours and the model drew the
    gritted teeth in the pads' gold (#DDA726). They are the small, wide gold blob most closed in by skin (a pad's edge,
    a stud, a drawstring or a shoe sole is bigger, touches the background or sits in black). Checked frame by frame on
    the male FAIL_CAMERA (frames 8-18): the female clips, the male STARTER and FAIL and the Thai kick strips show no teeth."""
    a = np.asarray(gold_cell).astype(int); R, G, B, A = a[..., 0], a[..., 1], a[..., 2], a[..., 3]; op = A > 40
    gold = op & (R > 175) & (G > 115) & (B < 120) & (R - B > 70)
    skin = op & ~gold & (R > 70) & (R >= G) & (G >= B) & (R - B > 25)
    best = None
    for p in _blobs(gold):
        n = len(p); y0, x0 = p.min(0); y1, x1 = p.max(0); w, h = x1 - x0 + 1, y1 - y0 + 1
        if n < 4 or n > 60 or w < 4 or w < 1.6 * h: continue
        ring = np.zeros_like(op); ring[max(0, y0 - 2):y1 + 3, max(0, x0 - 2):x1 + 3] = True; ring[p[:, 0], p[:, 1]] = False
        if (~op & ring).any(): continue
        sk = (skin & ring).sum() / ring.sum()
        if best is None or sk > best[0]: best = (sk, p)
    m = np.zeros_like(op)
    if best: m[best[1][:, 0], best[1][:, 1]] = True
    return m

def whiten_teeth(cell, m):
    """Off-white teeth (#E9E6EC) with a little shade on the lower row and the ends (#C4C0CB), in any pad colour."""
    a = np.asarray(cell).copy()
    if not m.any(): return cell
    ys, xs = np.where(m); lo = ys.max()
    for y, x in zip(ys, xs):
        edge = y == lo or not m[y, max(0, x - 1)] or not m[y, min(m.shape[1] - 1, x + 1)]
        a[y, x, :3] = (0xC4, 0xC0, 0xCB) if edge else (0xE9, 0xE6, 0xEC)
    return Image.fromarray(a)

def build_clips(dist):
    import thai_clips as tc
    src = ROOT / 'assets' / 'higgsfield-intro'; poses = ROOT / 'assets' / 'padwork-poses'; out = dist / 'moves' / 'intro'
    data = {}
    for t, anims in CLIPS.items():
        data[t] = {}
        for an, c in anims.items():
            base = c.get('from', an)
            if not any((src / t / base / th / 'strip.png').exists() for th in ('gold', 'red')): continue
            still = Image.open(poses / (f'{t}-neutral.webp' if c['still'] == 'neutral' else f'{t}-thai-{c["still"]}.webp')).convert('RGBA')
            themes = c.get('themes', THEMES); t0 = themes[0][0]; gdir = src / t / base / t0
            fj = json.load(open(gdir / 'frames.json')); cell = fj['cell']
            f0 = Image.open(gdir / 'strip.png').convert('RGBA').crop((0, 0, cell[0], cell[1]))
            iou, sc, tx, ty = tc.fit(still, f0, fj['box'], cell)
            keep = c.get('keep', list(range(fj['frames']))); n = len(keep); ev = dict(c.get('ev', {}))
            gsheet = Image.open(gdir / 'strip.png').convert('RGBA')
            teeth = {j: teeth_mask(gsheet.crop((j * cell[0], 0, (j + 1) * cell[0], cell[1]))) for j in c.get('teeth', [])}
            for j, m in teeth.items(): assert 6 <= m.sum() <= 60, f'{t} {an}: no teeth found in frame {j}'
            for th, suf in themes:
                d = src / t / base / th; fjt = json.load(open(d / 'frames.json')); ct = fjt['cell']
                a, cc = tc.cell_to_frame(fjt['box'], ct, sc, tx, ty)
                sheet = Image.open(d / 'strip.png').convert('RGBA'); row = Image.new('RGBA', (tc.OW * n, tc.OH), (0, 0, 0, 0))
                for i, j0 in enumerate(keep):
                    j = j0
                    while j in c.get('hold', []): j -= 1
                    fr = sheet.crop((j * ct[0], 0, (j + 1) * ct[0], ct[1]))
                    if j in teeth: fr = whiten_teeth(fr, teeth[j])   # the gold frame's teeth, in every colour (same keying box)
                    if j in c.get('solo', []): fr = solo(fr)
                    row.paste(tc.place(fr, a * tc.Q, (cc[0] * tc.Q, cc[1] * tc.Q), (tc.OW, tc.OH), Image.NEAREST), (i * tc.OW, 0))
                if th == t0 and 'launch' in c:   # where the pad is in frame `launch`: the gold faces (red mitt) in the top half
                    L = c['launch']; cell = np.asarray(row.crop((L * tc.OW, 0, (L + 1) * tc.OW, tc.OH)))
                    m = red_mask(cell) if th == 'red' else tc.pads(cell, tc.OH / 560)[0]; m[tc.OH // 2:] = False; ys, xs = np.where(m)
                    ev['at'] = [round(float(xs.mean()) / tc.OW, 3), round(float(ys.mean()) / tc.OH, 3)]
                    ev['launch'] = round((L + 1) * 1000 / fj['fps'])
                if th == 'red': row = match_idle(row, t, dist)   # Boxing: match the round's idle strip
                row.save(out / f'{t}-{an}{suf}.webp', 'WEBP', lossless=True, quality=100, method=6)
            data[t][an] = {'n': n, 'fps': fj['fps'], 'cell': [tc.OW, tc.OH], 'ev': ev}
            print(f'intro clip {t} {an}: {n} frames, fit IoU {iou:.3f}')
    return data


CSS = """<style data-tm="intro">/* TM-INTRO v1 */
#tmIntro{position:absolute;inset:0;z-index:30;pointer-events:none;overflow:hidden}
#tmIntro canvas{position:absolute;inset:0;width:100%;height:100%;z-index:1}
#tmGlass{position:absolute;inset:0;z-index:3;pointer-events:none;overflow:hidden}  /* the glass is between the viewer and the trainer: the crack over the body */
#tmGlass svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
#tmGlassSheen{position:absolute;top:-20%;bottom:-20%;left:-60%;width:220%;transform:translateX(-60%);background:linear-gradient(112deg,rgba(255,255,255,0) 38%,rgba(255,255,255,.07) 44%,rgba(235,244,255,.34) 49%,rgba(255,255,255,.1) 52%,rgba(255,255,255,0) 58%)}
#tmGlassGloss{position:absolute;inset:0;opacity:0;background:linear-gradient(128deg,rgba(255,255,255,.1) 0%,rgba(255,255,255,.02) 30%,rgba(255,255,255,0) 46%,rgba(220,235,255,.09) 62%,rgba(255,255,255,0) 78%)}
#tmIntroFlash{position:absolute;inset:0;z-index:4;background:#fff;opacity:0}
#tmIntroSkip{position:absolute;inset:0;z-index:31;margin:0;padding:0;border:0;background:transparent;pointer-events:auto;cursor:pointer;min-height:0;clip-path:none;box-shadow:none}
#tmIntroCap{position:absolute;left:0;right:0;bottom:10px;z-index:32;text-align:center;pointer-events:none;font:600 12px 'Chakra Petch',system-ui,sans-serif;letter-spacing:.08em;color:#8F96B8}
html[data-tm-anim] #result{display:none!important}
html[data-tm-anim] .arena{height:var(--tm-anim-h)!important}
html[data-tm-anim] .arena canvas{display:block!important}
html[data-tm-anim] .arena #cue,html[data-tm-anim] .arena #comboPhase,html[data-tm-anim] .arena #cueHand{visibility:hidden}
#result.tmFadeIn{animation:tmFadeIn .25s ease-out}
body:has(#tmIntro) #stop{z-index:40}
@keyframes tmFadeIn{from{opacity:0}to{opacity:1}}
</style>"""

MODULE = r"""<script data-tm="intro">/* TM-INTRO v1: trainer STARTER / FAIL / FAIL_CAMERA from the approved stills (tools/intro_fail.py, INTRO-FAIL-ANIMATIONS.md) */
(()=>{
/* Triggers and timings: change them here. FAIL_SHORT_SEC stays equal to MIN_SECONDS in the app's padworkResult.js. */
const CFG={offKey:'tm-pad-intro-off',starterKey:'tm-pad-starter-seen',failsKey:'tm-pad-fails-in-row',cameraKey:'tm-pad-fail-camera-seen',
 FAIL_MIN_SEC:5,FAIL_SHORT_SEC:30,FAIL_MIN_CALLED:6,FAIL_ACCURACY:.40,CAMERA_AFTER_FAILS:3,CAMERA_CHANCE:.2,EMPTY_MS:900,STEP_MS:600,STARTER_WAIT_MS:5000};
const D=__DATA__,SUF={kickboxing:'-kickboxing',mma:'-mma'},mem={},store={};
const ss={get:k=>{try{return sessionStorage.getItem(k);}catch{return mem[k]??null;}},set:(k,v)=>{try{sessionStorage.setItem(k,v);}catch{mem[k]=v;}}};
const off=()=>ss.get(CFG.offKey)==='1';   /* tests that time a round set this key: no STARTER, no FAIL */
const kick=()=>!!(window.TMDisc&&TMDisc.kicks&&TMDisc.round());
const dir=a=>(typeof ART!=='undefined'&&ART[a]?ART[a].url:'/moves/poses/'+a+'.webp').replace(/poses\/[^/]+$/,'');
const img=(src,hi)=>store[src]??=(()=>{const i=new Image();i.decoding='async';if(hi)i.fetchPriority='high';i.src=src;return i;})();
const ok=i=>!!(i&&i.complete&&i.naturalWidth);
function set(a){const k=kick(),s=k?(SUF[TMDisc.key]||''):'',d=dir(a),P=k?D[a].thai:D[a].box;
 return {k,P,axis:k?D[a].axis:D[a].box.axis,down:img(k?d+'poses/'+a+'-thai-pads-down'+s+'.webp':ART[a].url),ready:img(k?d+'poses/'+a+'-thai-ready'+s+'.webp':ART[a].url),
  one:k?img(d+'intro/'+a+'-pads-down-one'+s+'.webp'):img(ART[a].url),pad:k?img(d+'intro/'+a+'-pad'+s+'.webp'):P.pad?img(d+'intro/'+a+'-mitt.webp'):null};}
let run=null,layer=null,fading=false;   /* fading: the crack fades out after FAIL_CAMERA; the round's trainer stays hidden till it is gone */
const ease=p=>p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2,inn=p=>p*p,clamp01=p=>Math.max(0,Math.min(1,p));
const seg=(t,a,b)=>clamp01((t-a)/(b-a));
function mount(skippable){
 const arena=document.getElementById('arena');layer=document.createElement('div');layer.id='tmIntro';layer.setAttribute('aria-hidden','true');
 const cv=document.createElement('canvas'),fl=document.createElement('div');fl.id='tmIntroFlash';layer.append(cv,fl);arena.append(layer);
 let skip=null,cap=null;
 if(skippable){skip=document.createElement('button');skip.id='tmIntroSkip';skip.type='button';skip.setAttribute('aria-label','Skip the trainer animation');skip.onclick=()=>run&&run.end(true);
  cap=document.createElement('div');cap.id='tmIntroCap';cap.textContent='Tap to skip';arena.append(skip,cap);}
 const x=cv.getContext('2d');
 /* The arena grows when the round's layout lands (setup -> intro), after the layer is mounted: size the canvas to the
    arena every frame, or the first size is stretched and the trainer is drawn taller and lower than the round's box. */
 const L={arena,cv,x,fl,W:0,H:0,fit(){const r=cv.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);
   if(cv.width===w&&cv.height===h&&L.W)return;cv.width=w;cv.height=h;x.setTransform(dpr,0,0,dpr,0,0);x.imageSmoothingEnabled=false;L.W=r.width;L.H=r.height;},
  rm(){layer.remove();skip?.remove();cap?.remove();layer=null;}};
 L.fit();return L;
}
/* A still in the trainer's box (the box the round draws the trainer in): dx/dy offset, flip (turned about the body axis),
   sx/sy (squeeze about the feet), rot (the head turned about the neck, radians), alpha. */
const parts=new Map();
function split(im,nk){const key=im.src+nk.join(',');if(parts.has(key))return parts.get(key);
 const body=document.createElement('canvas'),head=document.createElement('canvas');body.width=head.width=380;body.height=head.height=560;
 const b=body.getContext('2d'),h=head.getContext('2d');b.drawImage(im,0,0);b.clearRect(nk[1],0,nk[2]-nk[1],nk[0]);
 h.drawImage(im,0,0);h.globalCompositeOperation='destination-in';h.fillRect(nk[1],0,nk[2]-nk[1],nk[0]);
 const r={body,head};parts.set(key,r);return r;}
function headless(L,g,S,im,o={}){
 if(!ok(im))return;const x=L.x;x.save();x.globalAlpha=o.alpha??1;
 x.translate(g.x+(o.dx||0),g.y+(o.dy||0));x.scale(g.w/380,g.h/560);
 const ax=S.axis;x.translate(ax,560);x.scale((o.flip?-1:1)*(o.sx??1),o.sy??1);x.translate(-ax,-560);
 if(o.rot&&o.neck){const nk=o.neck,P=split(im,nk),cx=(nk[1]+nk[2])/2;x.drawImage(P.body,0,0);x.translate(cx,nk[0]);x.rotate(o.rot);x.translate(-cx,-nk[0]);x.drawImage(P.head,0,0);}
 else x.drawImage(im,0,0,380,560);
 x.restore();
}
const still=headless;
/* The broken pane: everything in #tmGlass, a layer above the trainer's canvas (the glass is between the viewer and the
   trainer, owner 2026-12-20): lit facets between the radial cracks (each its own tint and a small offset), the crack lines
   (dark under-stroke, white line, a thin cold glint), a sheen that sweeps across once and a faint gloss that stays. */
function crack(L,px,py){
 const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 '+L.W+' '+L.H);
 const glass=document.createElement('div');glass.id='tmGlass';
 let s=7;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647;};const paths=[],rays=[],R=Math.max(L.W,L.H);
 for(let i=0;i<12;i++){let a=i*Math.PI/6+(rnd()-.5)*.35,x=px,y=py,d='M'+x.toFixed(1)+' '+y.toFixed(1);const n=3+Math.floor(rnd()*2),len=R*(.35+rnd()*.4),pts=[];
  for(let j=0;j<n;j++){a+=(rnd()-.5)*.42;x+=Math.cos(a)*len/n;y+=Math.sin(a)*len/n;d+=' L'+x.toFixed(1)+' '+y.toFixed(1);pts.push([x,y]);}paths.push(d);rays.push(pts);}
 for(const rr of [40,90]){let d='';const n=14;for(let j=0;j<n;j++){if(rnd()<.28)continue;const a0=j/n*2*Math.PI,a1=(j+.8)/n*2*Math.PI,q=rr*(.9+rnd()*.2);
  d+='M'+(px+Math.cos(a0)*q).toFixed(1)+' '+(py+Math.sin(a0)*q).toFixed(1)+' L'+(px+Math.cos(a1)*q).toFixed(1)+' '+(py+Math.sin(a1)*q).toFixed(1)+' ';}paths.push(d);}
 const poly=document.createElementNS(NS,'path');let pd='';for(let j=0;j<7;j++){const a=j/7*2*Math.PI,q=30+rnd()*14;pd+=(j?'L':'M')+(px+Math.cos(a)*q).toFixed(1)+' '+(py+Math.sin(a)*q).toFixed(1)+' ';}
 poly.setAttribute('d',pd+'Z');poly.setAttribute('fill','rgba(255,255,255,.06)');
 const defs=document.createElementNS(NS,'defs'),gr=document.createElementNS(NS,'radialGradient');gr.id='tmShardLight';gr.setAttribute('gradientUnits','userSpaceOnUse');
 gr.setAttribute('cx',px);gr.setAttribute('cy',py);gr.setAttribute('r',R*.55);
 for(const [o,c,op] of [[0,'#fff',.42],[.4,'#dfe9ff',.12],[1,'#dfe9ff',0]]){const st=document.createElementNS(NS,'stop');st.setAttribute('offset',o);st.setAttribute('stop-color',c);st.setAttribute('stop-opacity',op);gr.append(st);}
 defs.append(gr);svg.append(defs);
 let f=11;const rf=()=>{f=(f*16807)%2147483647;return f/2147483647;};
 for(let i=0;i<12;i++){const A=rays[i],B=rays[(i+1)%12],mid=(i+.5)*Math.PI/6,off=.8+rf()*2.2;   /* a facet: between two cracks */
  const fp=document.createElementNS(NS,'path');let d='M'+px.toFixed(1)+' '+py.toFixed(1);for(const [x,y] of A)d+=' L'+x.toFixed(1)+' '+y.toFixed(1);for(const [x,y] of [...B].reverse())d+=' L'+x.toFixed(1)+' '+y.toFixed(1);
  fp.setAttribute('d',d+'Z');fp.setAttribute('fill','url(#tmShardLight)');fp.setAttribute('opacity',(.12+rf()*.38).toFixed(2));fp.setAttribute('class','tmShard');
  fp.setAttribute('transform','translate('+(Math.cos(mid)*off).toFixed(1)+' '+(Math.sin(mid)*off).toFixed(1)+')');svg.append(fp);}
 svg.append(poly);
 const els=[];for(const d of paths)for(const [w,c,t] of [[3,'rgba(8,0,18,.65)'],[2,'#fff'],[.8,'#cfe6ff','translate(-.9 -.9)']]){const p=document.createElementNS(NS,'path');p.setAttribute('d',d);if(t)p.setAttribute('transform',t);p.setAttribute('fill','none');p.setAttribute('stroke',c);p.setAttribute('stroke-width',w);p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-linejoin','round');svg.append(p);els.push(p);}
 const sheen=document.createElement('div'),gloss=document.createElement('div');sheen.id='tmGlassSheen';gloss.id='tmGlassGloss';
 glass.append(svg,gloss,sheen);L.arena.querySelector('#tmIntro').append(glass);
 if(reduced){sheen.style.display='none';gloss.style.opacity=1;}
 else requestAnimationFrame(()=>requestAnimationFrame(()=>{sheen.style.transition='transform 620ms cubic-bezier(.3,.1,.3,1)';sheen.style.transform='translateX(60%)';gloss.style.transition='opacity 700ms ease-out';gloss.style.opacity=1;}));
 for(const p of els){const n=p.getTotalLength();p.style.strokeDasharray=n;p.style.strokeDashoffset=reduced?0:n;}
 if(!reduced)requestAnimationFrame(()=>requestAnimationFrame(()=>{for(const p of els){p.style.transition='stroke-dashoffset 180ms linear';p.style.strokeDashoffset=0;}}));
 return glass;
}
/* --- the three animations: functions of t (ms) that draw one frame; each returns false when it is over --- */
function starter(a){const S=set(a),N=S.P.neck,female=a==='female';
 return {len:3300,frame(L,g,t,once){
  const k=g.h/560,base=t<2400?S.down:S.ready;
  if(female){
   if(t<1500){const p=((t-300)%380)/380,hop=t>=300?Math.sin(Math.PI*clamp01(p))*16*k:0,land=t>=300&&p<.12?.96:1;headless(L,g,S,S.down,{dy:-hop,sy:land});once(380,()=>tone(330,.04,0,'triangle'));once(760,()=>tone(330,.04,0,'triangle'));once(1140,()=>tone(330,.04,0,'triangle'));}
   else if(t<1800){const u=seg(t,1500,1700),p=seg(t,1700,1800);if(p<=0)headless(L,g,S,S.down,{dy:-6*ease(u)*k});else{headless(L,g,S,S.down,{alpha:1-p,dy:-6*k});headless(L,g,S,S.ready,{alpha:p,dy:-4*(1-p)*k});}}
   else if(t<2800){const q=(t-1800)%300,sq=q<80?.95:1;headless(L,g,S,S.ready,{sx:sq});once(1810,()=>tone(1200,.03,0,'square'));once(2110,()=>tone(1200,.03,0,'square'));once(2410,()=>tone(1200,.03,0,'square'));}
   else headless(L,g,S,S.ready,{});
  }else{
   if(t<2400){let rot=0;const R=.22;
    if(t>=500&&t<850)rot=R*ease(seg(t,500,850));else if(t>=850&&t<1000)rot=R;else if(t>=1000&&t<1400)rot=R-2*R*ease(seg(t,1000,1400));else if(t>=1400&&t<1550)rot=-R;else if(t>=1550&&t<1800)rot=-R*(1-ease(seg(t,1550,1800)));
    const dy=t>=1800?-3*k*Math.abs(Math.sin(Math.PI*(t-1800)/300)):Math.round(Math.sin(t/260))*k;
    headless(L,g,S,S.down,{rot,neck:N.down,dy});once(830,()=>{tone(1800,.04,0,'square');tone(140,.05,0,'triangle');});once(1380,()=>{tone(1800,.04,0,'square');tone(140,.05,0,'triangle');});}
   else if(t<2700){const u=seg(t,2400,2600),p=seg(t,2600,2700);if(p<=0)headless(L,g,S,S.down,{dy:-6*ease(u)*k});else{headless(L,g,S,S.down,{alpha:1-p,dy:-6*k});headless(L,g,S,S.ready,{alpha:p,dy:-4*(1-p)*k});}once(2650,()=>tone(520,.05,0,'triangle'));}
   else headless(L,g,S,S.ready,{});
  }
  return t<this.len;}};}
function fail(a,cam){const S=set(a),N=S.P.neck,box=S.P.pad;if(!S.k){S.pad=null;cam=false;}   /* Boxing on the still: no throw (its still keeps both mitts) */
 const REL=1200,FLY=cam?380:420,TURN=REL+500,WALK=TURN+250,GONE=WALK+1100,END=GONE+CFG.EMPTY_MS;
 return {len:END,frame(L,g,t,once){
  const k=g.h/560;
  if(t<350){const u=seg(t,0,250),p=seg(t,250,350);if(p<=0)headless(L,g,S,S.ready,{dy:5*ease(u)*k});else{headless(L,g,S,S.ready,{alpha:1-p,dy:5*k});headless(L,g,S,S.down,{alpha:p,dy:4*k});}}
  else if(t<950){const p=(t-350)/600,rot=.12*Math.sin(p*4*Math.PI)*(1-p*.4);headless(L,g,S,S.down,{rot,neck:N.down,dy:4*k});}
  else if(t<REL){headless(L,g,S,S.down,{dy:(4-9*ease(seg(t,950,REL)))*k});}
  else if(t<TURN)headless(L,g,S,S.one,{dy:-5*k*(1-ease(seg(t,REL,TURN)))});
  else if(t<WALK){const p=seg(t,TURN,WALK),sx=Math.cos(Math.PI*p);headless(L,g,S,S.one,{sx:Math.max(.04,Math.abs(sx)),flip:sx<0});}
  else if(t<GONE){const p=seg(t,WALK,GONE),dx=-p*(g.x+g.w*1.2),step=Math.abs(Math.sin(Math.PI*p*6));headless(L,g,S,S.one,{flip:true,dx,dy:-3*k*step});}
  /* the pad: thrown with the screen-right hand, off the top-right corner (FAIL) or at the glass (FAIL_CAMERA); he walks off screen left */
  if(t>=REL&&S.pad&&ok(S.pad)){const p=seg(t,REL,REL+FLY),e=inn(p),w=(box[2]-box[0])*k,h=(box[3]-box[1])*k;
   const sx0=g.x+(box[0]+box[2])/2*k,sy0=g.y+(box[1]+box[3])/2*k-5*k;
   let X,Y,sc,rot;
   if(!cam||p<1){const ex=cam?L.W/2:L.W*1.25,ey=cam?L.H*.42:-L.H*.22,cx=cam?(sx0+ex)/2:sx0+L.W*.1,cy=cam?Math.min(sy0,ey)-L.H*.18:sy0-L.H*.55;
    X=(1-e)*(1-e)*sx0+2*(1-e)*e*cx+e*e*ex;Y=(1-e)*(1-e)*sy0+2*(1-e)*e*cy+e*e*ey;sc=.9+(cam?2.3:1.7)*e;rot=(cam?540:420)*e*Math.PI/180;}
   if(cam&&p>=1){const q=seg(t,REL+FLY+60,REL+FLY+560),ex=L.W/2,ey=L.H*.42;X=ex;Y=ey+inn(q)*(L.H*1.25);sc=3.2*(1-q*.15);rot=(540+40*q)*Math.PI/180;
    once(REL+FLY,()=>impact(L,ex,ey));}
   if(!cam&&p>=1){}else{const x=L.x,sq=cam&&t>=REL+FLY&&t<REL+FLY+60;x.save();x.translate(X,Y);x.rotate(rot);x.scale(sc*(sq?1.15:1),sc*(sq?.85:1));x.drawImage(S.pad,-w/2,-h/2,w,h);x.restore();}
  }
  return t<END;}};}
/* The video-reference clips (kick disciplines): STARTER and FAIL from the owner's acting on our avatar. Each is drawn
   frame by frame in the trainer's box at 8 fps; FAIL_CAMERA is the male clip thrown at the glass, or, for the female
   trainer, her FAIL clip with the throw to the left cut out: from the pad held overhead the page's pad flies at the glass.
   Boxing (both trainers): their own red-mitt STARTER and FAIL, and FAIL_CAMERA with the red mitt flying at the glass.
   The still versions above stay as the fallback (a clip not loaded yet, reduced motion). */
/* Kick disciplines: <a>-<an>[-colour]; Boxing: <a>-boxing-<an> in red. */
function clipName(a,an){const n=kick()?an:'boxing-'+an;return D[a].clips&&D[a].clips[n]?n:null;}
function clipImg(a,an){const n=clipName(a,an);if(!n)return null;return img(dir(a)+'intro/'+a+'-'+n+(kick()?SUF[TMDisc.key]||'':'')+'.webp',an==='starter');}
function clipReady(a,an){return ok(clipImg(a,an));}
function clipAnim(a,an,{cam=false,empty=0}={}){const C=D[a].clips[clipName(a,an)],im=clipImg(a,an),S=set(a),box=S.P.pad,ms=1000/C.fps,len=C.n*ms;
 const ev=C.ev||{};
 return {len:len+empty,frame(L,g,t,once){
  const k=g.h/560;
  if(t<len){const i=Math.min(C.n-1,Math.floor(t/ms)),[cw,ch]=C.cell;L.x.drawImage(im,i*cw,0,cw,ch,Math.round(g.x),Math.round(g.y),Math.round(g.w),Math.round(g.h));}
  if(cam&&ev.impact!=null)once(ev.impact,()=>impact(L,L.W/2,L.H*.42));
  if(cam&&ev.launch!=null&&t>=ev.launch&&S.pad&&ok(S.pad)){   /* the spliced female clip: the pad flies at the glass from where it was in her raised hand */
   const R=ev.launch,FLY=380,p=seg(t,R,R+FLY),e=inn(p),w=(box[2]-box[0])*k,h=(box[3]-box[1])*k,sx0=g.x+g.w*ev.at[0],sy0=g.y+g.h*ev.at[1],ex=L.W/2,ey=L.H*.42;
   let X,Y,sc,rot;
   if(p<1){const cx=(sx0+ex)/2,cy=Math.min(sy0,ey)-L.H*.12;X=(1-e)*(1-e)*sx0+2*(1-e)*e*cx+e*e*ex;Y=(1-e)*(1-e)*sy0+2*(1-e)*e*cy+e*e*ey;sc=1+2.2*e;rot=540*e*Math.PI/180;}
   else{const q=seg(t,R+FLY+60,R+FLY+560);X=ex;Y=ey+inn(q)*(L.H*1.25);sc=3.2*(1-q*.15);rot=(540+40*q)*Math.PI/180;once(R+FLY,()=>impact(L,ex,ey));}
   const x=L.x,sq=t>=R+FLY&&t<R+FLY+60;x.save();x.translate(X,Y);x.rotate(rot);x.scale(sc*(sq?1.15:1),sc*(sq?.85:1));x.drawImage(S.pad,-w/2,-h/2,w,h);x.restore();}
  return t<len+empty;}};}
function preload(a,names){for(const n of names)clipImg(a,n);}
const camOk=a=>kick()||!!clipName(a,'fail-camera');   /* Boxing breaks the glass only with its own mitt-throw clip */
/* The STARTER is the video clip (kick disciplines, and Boxing for the male trainer). On a phone, START often comes before the clip has downloaded
   (it loads with the trainer's Thai-pad clips): then the PADS_DOWN still (the clip's first pose; the READY still the menu
   shows if that is not in yet either) holds until the clip
   is in, up to STARTER_WAIT_MS, and the clip plays from its start. Only a clip that never arrives falls back to the
   stills version. A trainer with no clip plays the stills version at once. */
function starterAnim(a){const im=clipImg(a,'starter');if(!im)return starter(a);if(ok(im))return clipAnim(a,'starter');
 const S=set(a);let inner=null,t0=0;
 return {frame(L,g,t,once){
  if(!inner){if(ok(im)){inner=clipAnim(a,'starter');t0=t;}else if(t>=CFG.STARTER_WAIT_MS){inner=starter(a);t0=t;}else{headless(L,g,S,ok(S.down)?S.down:S.ready,{});return true;}}
  return inner.frame(L,g,t-t0,(at,fn)=>once(at+t0,fn));}};}
function impact(L,px,py){
 tone(70,.18,0,'triangle');tone(1800,.04,0,'square');
 L.crack=crack(L,px,py);
 if(reduced)return;
 L.fl.style.transition='none';L.fl.style.opacity=.85;requestAnimationFrame(()=>{L.fl.style.transition='opacity 120ms linear';L.fl.style.opacity=0;});
 const shake=[[8,4],[-7,-3.5],[5,2.5],[-4,-2],[2,1],[0,0]],canv=document.getElementById('canvas');
 shake.forEach(([dx,dy],i)=>setTimeout(()=>{for(const e of [layer,canv])if(e)e.style.transform=dx||dy?'translate('+dx+'px,'+dy+'px)':'';},i*40));
}
/* Reduced motion: three still frames (pad raised, turned away, empty arena), 600 ms each; the crack at once. */
function failStill(a,cam){const S=set(a),St=CFG.STEP_MS;
 return {len:St*3,frame(L,g,t,once){if(t<St)still(L,g,S,S.ready,{});else if(t<2*St)still(L,g,S,S.one,{flip:true});
  if(cam)once(0,()=>{tone(70,.18,0,'triangle');tone(1800,.04,0,'square');L.crack=crack(L,L.W/2,L.H*.42);});return t<this.len;}};}
function play(anim,{skippable=true,onEnd=()=>{},keepState}={}){
 if(run)run.end(true);
 const L=mount(skippable),fired=new Set(),t0=performance.now();
 const once=(at,fn)=>{if(!fired.has(at)&&performance.now()-t0>=at){fired.add(at);fn();}};
 let done=false;
 run={L,end(skip){if(done)return;done=true;run=null;const fin=()=>{fading=false;L.rm();for(const e of [document.getElementById('canvas')])if(e)e.style.transform='';onEnd(!!skip);};
   if(L.crack&&!skip&&!reduced){fading=true;L.crack.style.transition='opacity 300ms';L.crack.style.opacity=0;setTimeout(fin,300);}else fin();}};
 const step=now=>{if(done)return;if(keepState&&!keepState()){run.end(true);return;}
  L.fit();const t=now-t0,g=geometry();L.x.clearRect(0,0,L.W,L.H);const more=anim.frame(L,g,t,once);if(!more){run.end(false);return;}requestAnimationFrame(step);};
 requestAnimationFrame(step);
}
/* STARTER: once per session, on START of a touch round, before the count-in; never under reduced motion. */
const baseBegin=begin;
begin=function(kind){
 baseBegin(kind);
 try{const a=avatar;for(const k of ['down','ready','one','pad'])set(a)[k];if(!reduced)preload(a,['fail','fail-camera']);}catch{}
 if(kind!=='touch'||reduced||off()||!(window.TMDisc&&TMDisc.round())||ss.get(CFG.starterKey)==='1')return;
 ss.set(CFG.starterKey,'1');TMIntro.starter();
};
/* FAIL / FAIL_CAMERA: after the result is posted (the same padwork_result as before; the animation never changes it). */
const baseFinish=finish;
finish=function(early=false){
 const was=state==='round'&&!warming&&!warmStep&&!off()&&!!(window.TMDisc&&TMDisc.round()),arena=document.getElementById('arena'),hgt=arena.clientHeight;
 const now=performance.now(),total=Math.round(RULE.round/1000),left=early?Math.max(0,Math.min(total,Math.ceil((end-(pauseAt??now))/1000))):0,sec=early?total-left:total;
 const called=(out?.hit||0)+(out?.miss||0),acc=called?out.hit/called:0;
 const failed=was&&((early&&sec>=CFG.FAIL_MIN_SEC&&sec<CFG.FAIL_SHORT_SEC)||(called>=CFG.FAIL_MIN_CALLED&&acc<CFG.FAIL_ACCURACY));
 if(was){const n=failed?(+ss.get(CFG.failsKey)||0)+1:0;ss.set(CFG.failsKey,String(n));
  if(failed){const cam=camOk(avatar)&&ss.get(CFG.cameraKey)!=='1'&&(n>=CFG.CAMERA_AFTER_FAILS||Math.random()<CFG.CAMERA_CHANCE);if(cam)ss.set(CFG.cameraKey,'1');
   arena.style.setProperty('--tm-anim-h',hgt+'px');document.documentElement.setAttribute('data-tm-anim',cam?'fail-camera':'fail');lastFail=cam?'fail-camera':'fail';}}
 baseFinish(early);
 if(failed&&state==='result')TMIntro.fail(lastFail==='fail-camera');else document.documentElement.removeAttribute('data-tm-anim');
};
let lastFail=null;
function showResult(){const d=document.documentElement;if(!d.hasAttribute('data-tm-anim'))return;d.removeAttribute('data-tm-anim');document.getElementById('arena').style.removeProperty('--tm-anim-h');
 const r=document.getElementById('result');r.classList.remove('tmFadeIn');void r.offsetWidth;r.classList.add('tmFadeIn');document.getElementById('again')?.focus();}
window.TMIntro={cfg:CFG,data:D,busy:()=>!!run,hide:()=>!!run||fading||state==='intro',last:()=>lastFail,
 starter(){if(state==='count'||state==='intro'){state='intro';setCue('');}
  play(starterAnim(avatar),{keepState:()=>state==='intro',onEnd:()=>{if(state==='intro'){state='count';stamp=performance.now();}}});},
 fail(cam){const d=document.documentElement;if(!d.hasAttribute('data-tm-anim')){document.getElementById('arena').style.setProperty('--tm-anim-h',document.getElementById('arena').clientHeight+'px');d.setAttribute('data-tm-anim',cam?'fail-camera':'fail');}
  if(!camOk(avatar))cam=false;   /* Boxing without its clips: no throw (see tools/intro_fail.py) */
  const an=cam&&clipName(avatar,'fail-camera')?'fail-camera':'fail';
  if(cam&&!kick()&&!reduced&&!clipReady(avatar,an))cam=false;   /* the still fallback cannot throw a mitt */
  play(reduced?failStill(avatar,cam):clipReady(avatar,an)?clipAnim(avatar,an,{cam,empty:CFG.EMPTY_MS}):fail(avatar,cam),{keepState:()=>state==='result',onEnd:showResult});},
 clip:clipReady};
/* Preload: the STARTER clip with the page (it plays on START), the FAIL clips once a round starts. */
try{if(!reduced&&ss.get(CFG.starterKey)!=='1')preload(avatar,['starter']);}catch{}
})();</script>
"""

EDITS = [
    ("{if(!(window.TMThaiClips&&TMThaiClips.draw(ctx,g,avatar,now,idle+jolts))",
     "{if(window.TMIntro&&TMIntro.hide());else if(!(window.TMThaiClips&&TMThaiClips.draw(ctx,g,avatar,now,idle+jolts))"),
]


def wire_pages(dist, data):
    mod = MODULE.replace('__DATA__', json.dumps(data, separators=(',', ':')))
    for rel in PAGES:
        f = dist / rel; t = f.read_text(encoding='utf8')
        for old, new in EDITS:
            if new in t: continue
            if t.count(old) != 1: sys.exit(f'{rel}: anchor not found once: {old[:50]} (run tools/thai_clips.py first)')
            t = t.replace(old, new)
        t = re.sub(r'<script data-tm="intro">.*?</script>\n?', '', t, flags=re.S)
        t = re.sub(r'<style data-tm="intro">.*?</style>', '', t, flags=re.S)
        if t.count('</body>') != 1 or t.count('</head>') != 1: sys.exit(f'{rel}: no </body> or </head>')
        t = t.replace('</head>', CSS + '</head>').replace('</body>', mod + '</body>')
        f.write_text(t, encoding='utf8'); print('intro', rel)


def main(dist=None):
    dist = pathlib.Path(dist) if dist else ROOT / 'dist'
    data = build_assets(dist); clips = build_clips(dist)
    for t in data: data[t]['clips'] = clips.get(t, {})
    wire_pages(dist, data)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else None)
