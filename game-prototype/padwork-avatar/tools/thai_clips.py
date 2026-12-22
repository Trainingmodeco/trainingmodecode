#!/usr/bin/env python3
"""Thai-pad hold-loop clips in the kick disciplines' Pad Work round (owner, 2026-12-20: "yes wire the clips into the Pad
Work page"). Called by tools/discipline.py (run that, not this); also runs on its own:

  python3 -I tools/thai_clips.py [dist-dir] [--assets-only | --page-only]

1. Assets (re-runnable; skipped when the outputs are newer than their sources): every keyed hold-loop strip in
   assets/higgsfield-thai/<trainer>/<state>/{gold,kickboxing,mma}/ is re-drawn into the 380x560 frame of the state's
   approved still (assets/padwork-poses/<trainer>-thai-<state>.webp), so head-to-feet height, foot baseline and body axis
   are the same in every clip and in the READY still the neutral stance already shows (no jump between READY, a cue and
   back). The clip's frame 0 is fitted to the still by the best overlap of the two silhouettes (scale and offset searched
   around the bounding-box fit). A last frame that repeats the first is dropped so the loop does not stall.
   Writes dist/moves/thai/<trainer>-<state>[-kickboxing|-mma].webp (one row of cells) and copies the 27 per-trainer stills
   (every state, three colours) to dist/moves/poses/ as the fallback while a strip loads.
   The hit point of each state (the struck pad, measured on the fitted gold frame 0 with the pad finder) and the frame
   counts go into the page module below.
2. Page: the TM-THAI module and four one-token edits in the six entry pages. In Kickboxing, Muay Thai and MMA rounds the
   trainer is drawn from these strips in the discipline's colour (Kickboxing blue, Muay Thai gold, MMA black with white
   piping); Boxing and the single demo drills keep the red-mitt strips untouched. Only the selected trainer's strips in
   the selected colour load (READY first, the other eight once READY is in); the still of the state stands in until its
   strip is in, and nothing red is drawn in a kick round. The struck pad is the touch target (padTarget). Mirrored states
   (LOW, BODY, HIGH, JAB_CROSS, HOOK, UPPERCUT) are drawn flipped about the still's body axis for the screen-right side.
"""
import json, pathlib, re, sys
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
STATES = ['ready', 'low', 'body', 'high', 'teep', 'knee', 'jab-cross', 'hook', 'uppercut']
CENTRE = {'ready', 'teep', 'knee'}           # drawn as they are for both sides; the rest are mirrored for screen right
THEMES = {'gold': '', 'kickboxing': '-kickboxing', 'mma': '-mma'}
CW, CH, FPS = 380, 560, 8
Q = 0.8                                     # strip cells are 304x448: about 1:1 with the keyed strips (no upscale), 380x560 on screen
OW, OH = round(CW * Q), round(CH * Q)
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']


def alpha_of(im):
    return np.asarray(im.convert('RGBA'))[..., 3] > 0


def cell_to_frame(box, cell, s, tx, ty):
    """Affine (a, c) with frame = a * cell + c: cell -> video (the strip's crop box, scaled to the cell height) -> frame."""
    k = (box[3] - box[1]) / cell[1]
    return s * k, (s * box[0] + tx, s * box[1] + ty)


def place(img, a, c, size=(CW, CH), resample=Image.BICUBIC):
    """Draw img (cell coords) into a size frame at frame = a * cell + c. Premultiplied, so edges do not darken."""
    inv = (1 / a, 0, -c[0] / a, 0, 1 / a, -c[1] / a)
    return img.convert('RGBa').transform(size, Image.AFFINE, inv, resample=resample).convert('RGBA')


def pads(rgba, k=1.0):
    """Pad faces on a keyed frame: gold (hue 29-55, sat >= 0.6, value >= 0.45: the 32-colour strips sit below the
    stills' 0.78) in blobs that are big and thick (the trouser stripes and the logo are thin or small)."""
    from recolor_pads import hsv_arrays
    from pad_color import components
    h, s, v = hsv_arrays(rgba.astype(int))
    g = (h >= 29) & (h <= 55) & (s >= 0.6) & (v >= 0.45) & (rgba[..., 3] > 0)
    out = np.zeros_like(g); blobs = []
    for n, ys, xs in components(g):
        long = max(np.ptp(ys), np.ptp(xs)) + 1
        if n >= 300 * k * k and n / long >= 7 * k: out[ys, xs] = True; blobs.append((n, ys, xs))
    return out, blobs


def anchors(rgba, k):
    """Head top, feet bottom and feet centre of a figure: the head is the top of the body (pads removed) in a band
    around the feet centre, so raised pads and arms beside the head do not count."""
    al = rgba[..., 3] > 0; ys, xs = np.where(al); bottom = ys.max()
    feet = al[bottom - max(3, round(0.06 * np.ptp(ys))):bottom + 1]; fx = np.where(feet.any(0))[0]; cx = (fx.min() + fx.max()) / 2
    body = al & ~pads(rgba, k)[0]; band = round(0.07 * np.ptp(ys))
    cols = body[:, max(0, round(cx) - band):round(cx) + band + 1]; top = np.where(cols.any(1))[0].min()
    return top, bottom, cx


def fit(still, cell_img, box, cell):
    """Scale s and offset (tx, ty), video -> still frame: head-to-feet height, foot baseline and feet centre of the clip's
    first frame on the still's (the still is the state's approved pose, already at the shared scale). Returns IoU too."""
    sa = np.asarray(still.convert('RGBA')); ca = np.asarray(cell_img.convert('RGBA'))
    st, sb, scx = anchors(sa, 1.0)
    ys = np.where(ca[..., 3] > 0)[0]; ct, cb, ccx = anchors(ca, np.ptp(ys) / 540)
    k = (box[3] - box[1]) / cell[1]
    s = (sb - st) / ((cb - ct) * k)
    ty = sb - s * (box[1] + cb * k); tx = scx - s * (box[0] + ccx * k)
    a, c = cell_to_frame(box, cell, s, tx, ty)
    inv = (1 / a, 0, -c[0] / a, 0, 1 / a, -c[1] / a)
    w = np.asarray(Image.fromarray(((ca[..., 3] > 0) * 255).astype(np.uint8)).transform((CW, CH), Image.AFFINE, inv, resample=Image.NEAREST)) > 127
    m = sa[..., 3] > 0
    return (w & m).sum() / max(1, (w | m).sum()), s, tx, ty


def struck_pad(rgba, state, axis):
    """The pad a strike lands on, on a fitted gold frame: (x, y, r) in the 380x560 frame. Straps cut a pad face into
    pieces, so a pad is the union of the pieces in its region."""
    blobs = pads(rgba)[1]
    if not blobs: raise SystemExit(f'{state}: no pad found')
    cy = lambda b: b[1].mean(); cx = lambda b: b[2].mean()
    pick = {'low': lambda b: cy(b) > 0.45 * CH,                         # the low pad
            'knee': lambda b: abs(cx(b) - axis) < 0.2 * CW,               # the flat pad across the belly
            'jab-cross': lambda b: cy(b) < 0.42 * CH, 'hook': lambda b: cy(b) < 0.42 * CH, 'uppercut': lambda b: cy(b) < 0.42 * CH,
            }.get(state, lambda b: True)                                  # ready, body, high, teep: both pads
    sel = [b for b in blobs if pick(b)] or blobs
    ys = np.concatenate([b[1] for b in sel]); xs = np.concatenate([b[2] for b in sel])
    r = max(np.ptp(ys), np.ptp(xs)) / 2
    return round(float(xs.mean()), 1), round(float(ys.mean()), 1), round(float(r), 1)


def build_assets(dist, force=False):
    src = ROOT / 'assets' / 'higgsfield-thai'; poses = ROOT / 'assets' / 'padwork-poses'
    out = dist / 'moves' / 'thai'; out.mkdir(parents=True, exist_ok=True)
    data = {'cell': [OW, OH], 'fps': FPS, 'n': {}, 'pts': {}, 'axis': {}, 'fit': {}}
    for t in ('male', 'female'):
        pj = json.load(open(poses / f'{t}-thai-pads.json'))
        data['axis'][t] = round(pj['axis'] * Q, 2); data['n'][t] = {}; data['pts'][t] = {}; data['fit'][t] = {}
        for st in STATES:
            still = Image.open(poses / f'{t}-thai-{st}.webp').convert('RGBA'); smask = alpha_of(still)
            for th, suf in THEMES.items():
                Image.open(poses / f'{t}-thai-{st}{suf}.webp').save(dist / 'moves' / 'poses' / f'{t}-thai-{st}{suf}.webp', 'WEBP', quality=90, method=6)
            gdir = src / t / st / 'gold'; fj = json.load(open(gdir / 'frames.json')); cell = fj['cell']
            strip = Image.open(gdir / 'strip.png').convert('RGBA')
            f0 = strip.crop((0, 0, cell[0], cell[1]))
            iou, s, tx, ty = fit(still, f0, fj['box'], cell)
            n = fj['frames']
            last = np.asarray(strip.crop(((n - 1) * cell[0], 0, n * cell[0], cell[1])), dtype=int)
            if np.abs(last - np.asarray(f0, dtype=int)).mean() < 2.0: n -= 1   # the last frame repeats the first
            a0, c0 = cell_to_frame(fj['box'], cell, s, tx, ty)
            fitted0 = np.asarray(place(f0, a0, c0))
            x, y, r = struck_pad(fitted0, st, pj['axis'])
            data['n'][t][st] = n; data['pts'][t][st] = [round(x / CW, 4), round(y / CH, 4), round(r / CH, 4)]
            data['fit'][t][st] = {'iou': round(float(iou), 3), 'scale': round(float(a0 * Q), 4)}
            for th, suf in THEMES.items():
                d = src / t / st / th; fjt = json.load(open(d / 'frames.json')); ct = fjt['cell']
                dst = out / f'{t}-{st}{suf}.webp'; srcs = [d / 'strip.png', d / 'frames.json', poses / f'{t}-thai-{st}.webp', pathlib.Path(__file__)]
                if not force and dst.exists() and dst.stat().st_mtime > max(p.stat().st_mtime for p in srcs): continue
                a, c = cell_to_frame(fjt['box'], ct, s, tx, ty)
                sheet = Image.open(d / 'strip.png').convert('RGBA'); row = Image.new('RGBA', (OW * n, OH), (0, 0, 0, 0))
                for i in range(n):   # nearest at about 1:1 keeps the strip's 32 colours and hard pixel edges
                    row.paste(place(sheet.crop((i * ct[0], 0, (i + 1) * ct[0], ct[1])), a * Q, (c[0] * Q, c[1] * Q), (OW, OH), Image.NEAREST), (i * OW, 0))
                row.save(dst, 'WEBP', lossless=True, quality=100, method=6)
            print(f'thai {t} {st}: {n} frames, fit IoU {iou:.3f}, cell scale {a0 * Q:.3f}, pad at ({x:.0f},{y:.0f}) r {r:.0f}')
    (out / 'thai.json').write_text(json.dumps(data, indent=1))
    return data


# Cue name -> holder state (THAI-PAD-HOLDERS.md, "Every strike of the kick disciplines, mapped to a Thai-pad state").
MAP = {'ready': [], 'teep': ['LEAD TEEP', 'REAR TEEP'], 'low': ['LEAD LOW KICK', 'REAR LOW KICK'],
       'body': ['LEAD BODY KICK', 'REAR BODY KICK', 'SWITCH KICK', 'BODY'],
       'high': ['LEAD HIGH KICK', 'REAR HIGH KICK', 'HOOK KICK', 'QUESTION MARK KICK'], 'knee': ['LEAD KNEE', 'REAR KNEE', 'FLYING KNEE'],
       'jab-cross': ['JAB', 'CROSS', 'LEAD ELBOW', 'REAR ELBOW', 'SUPERMAN PUNCH'], 'hook': ['HOOK', 'REAR HOOK', 'SPINNING BACKFIST', 'SPINNING BACK ELBOW'],
       'uppercut': ['LEAD UPPERCUT', 'REAR UPPERCUT']}

MODULE = r"""<script data-tm="thai">/* TM-THAI v1: Thai-pad hold loops in the kick disciplines' round (tools/thai_clips.py, THAI-PAD-HOLDERS.md) */
const TMThaiClips=window.TMThaiClips=(()=>{
const D=__DATA__,MAP={},CENTRE=new Set(__CENTRE__),SUF={kickboxing:'-kickboxing',mma:'-mma'},FADE=140,store={};
for(const [s,ns] of Object.entries(__MAP__))for(const n of ns)MAP[n]=s;
let curKey='',since=0,prev=null,prevUntil=0,lastPad=null,lastInfo=null,set='';
const on=()=>!!(window.TMDisc&&TMDisc.kicks&&TMDisc.round());
const suf=()=>SUF[TMDisc.key]||'';
const dir=a=>(typeof ART!=='undefined'&&ART[a]?ART[a].url:'/moves/poses/'+a+'.webp').replace(/poses\/[^/]+$/,'');
const ok=im=>!!(im&&im.complete&&im.naturalWidth);
function img(a,s,clip){const n=clip?dir(a)+'thai/'+a+'-'+s+suf()+'.webp':dir(a)+'poses/'+a+'-thai-'+s+suf()+'.webp';
 return store[n]??=(()=>{const i=new Image();i.decoding='async';i.src=n;return i;})();}
/* Only the selected trainer in the selected colour: READY first, the other eight once READY is in. */
function want(a){const k=a+suf();if(set===k)return;if(!ok(img(a,'ready',1))){img(a,'ready',0);return;}set=k;for(const s of Object.keys(D.n[a]))img(a,s,1),img(a,s,0);}
/* Which state, which side, for a strike cue (or the hit flash right after it). */
function info(name,pad){
 const st=MAP[name]||'jab-cross';let sc=null;
 if(TMDisc.strikes[name]){const p=TMDisc.plan(name,stance);sc=p.screen==='C'?p.side:p.screen;}
 else sc=pad==='left'?'L':pad==='right'?'R':active?.side||'L';
 return {st,mirror:!CENTRE.has(st)&&sc==='R'};
}
function cue(now){
 if(active?.pad&&!active.contacts){if(lastPad!==active.pad||!lastInfo||lastInfo.name!==active.name){lastPad=active.pad;lastInfo={...info(active.name,active.pad),name:active.name};}return lastInfo;}
 if(reaction?.kind==='hit'&&now<reaction.until&&reaction.pad===lastPad&&lastInfo)return lastInfo;
 return {st:'ready',mirror:false};
}
function point(g,a,i){const q=D.pts[a]?.[i.st];if(!q)return null;const ax=D.axis[a]/D.cell[0],x=i.mirror?2*ax-q[0]:q[0];
 return {x:g.x+g.w*x,y:g.y+g.h*q[1],r:g.r};}
function target(g,pad){if(!on()||!pad||pad!==lastPad||!lastInfo)return null;return point(g,avatar,lastInfo);}
/* The feet stand clear of the END ROUND row (owner, 2026-12-20: "both avatars are too low"): the foot line is kept at
   least LIFT px above the bottom row of the arena (END ROUND is 44 px tall, 7 px from the bottom, plus an 8 px gap).
   One baseline for the STARTER, the count-in, every cue and the FAIL. */
const LIFT=59;
function fit(g){const s=document.getElementById('stop'),r=s&&!s.hidden?s.getBoundingClientRect():null,a=document.getElementById('arena').getBoundingClientRect();
 const foot=r&&r.height?Math.min(rect.h-LIFT,r.top-a.top-8):rect.h-LIFT,over=Math.max(0,g.y+g.h-foot),up=Math.min(over,Math.max(0,g.y-4));
 const pts={};for(const [k,p] of Object.entries(g.points||{}))pts[k]={...p,y:p.y-up};
 return {...g,y:g.y-up,sprite:true,thai:true,points:pts};}
function frameOf(a,st,t){const n=D.n[a][st];return reduced?0:Math.floor(t/(1000/D.fps))%n;}
function paint(c,g,a,st,mirror,t,off,alpha){
 let im=img(a,st,1),idx=frameOf(a,st,t),cell=true;
 if(!ok(im)){im=img(a,st,0);cell=false;if(!ok(im)){im=img(a,'ready',1);st='ready';mirror=false;idx=frameOf(a,'ready',t);cell=true;if(!ok(im)){im=img(a,'ready',0);cell=false;if(!ok(im))return;}}}
 const [cw,ch]=D.cell,x=Math.round(g.x),y=Math.round(g.y+off),w=Math.round(g.w),h=Math.round(g.h);
 c.save();c.globalAlpha=alpha;c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 if(mirror){c.translate(x+Math.round(2*D.axis[a]/cw*w),y);c.scale(-1,1);}else c.translate(x,y);
 if(cell)c.drawImage(im,idx*cw,0,cw,ch,0,0,w,h);else c.drawImage(im,0,0,w,h);
 c.restore();
}
/* Draws the holder; true in a kick round (never a red-mitt frame there), false otherwise. */
function draw(c,g,a,now,off){
 if(!on()||!D.n[a])return false;
 want(a);
 const i=cue(now),key=i.st+(i.mirror?'~':'');
 if(key!==curKey){prev=curKey?{st:curKey.replace('~',''),mirror:curKey.endsWith('~'),since}:null;prevUntil=now+FADE;curKey=key;since=now;}
 if(prev&&now<prevUntil&&!reduced){paint(c,g,a,prev.st,prev.mirror,now-prev.since,off,1);paint(c,g,a,i.st,i.mirror,now-since,off,Math.min(1,(now-since)/FADE));}
 else paint(c,g,a,i.st,i.mirror,now-since,off,1);
 return true;
}
return {on,draw,fit,target,data:D,state:()=>curKey,loaded:()=>Object.keys(store).filter(k=>ok(store[k])),requested:()=>Object.keys(store)};
})();
{const basePad=padTarget;padTarget=function(g,pad){return TMThaiClips.target(g,pad)||basePad(g,pad);};}
</script>
"""

EDITS = [
    ("function geometry(){return TMSprites.fit(geometryBase(),avatar);}",
     "function geometry(){return window.TMThaiClips&&TMThaiClips.on()?TMThaiClips.fit(geometryBase(),avatar):TMSprites.fit(geometryBase(),avatar);}"),
    ("{if(!TMSprites.draw(ctx,g,avatar,now,idle+jolts,",
     "{if(!(window.TMThaiClips&&TMThaiClips.draw(ctx,g,avatar,now,idle+jolts))&&!TMSprites.draw(ctx,g,avatar,now,idle+jolts,"),
    ("drill!=='defense'&&!onDefense&&(!has||",
     "drill!=='defense'&&!onDefense&&!(window.TMThaiClips&&TMThaiClips.on())&&(!has||"),
]
ANCHOR = '<script data-tm="awake">'


def wire_pages(dist, data):
    mod = (MODULE.replace('__DATA__', json.dumps({k: data[k] for k in ('cell', 'fps', 'n', 'pts', 'axis')}, separators=(',', ':')))
           .replace('__MAP__', json.dumps(MAP, separators=(',', ':'))).replace('__CENTRE__', json.dumps(sorted(CENTRE))))
    for rel in PAGES:
        f = dist / rel; t = f.read_text(encoding='utf8')
        for old, new in EDITS:
            if new in t or new.lstrip('{') in t: continue   # (tools/intro_fail.py puts its own test in front of the draw call)
            if t.count(old) != 1: sys.exit(f'{rel}: anchor not found once: {old[:50]}')
            t = t.replace(old, new)
        t = re.sub(r'<script data-tm="thai">.*?</script>\n', '', t, flags=re.S)
        if t.count(ANCHOR) != 1 or 'data-tm="disc"' not in t: sys.exit(f'{rel}: run tools/discipline.py (the TM-DISC module) first')
        t = t.replace(ANCHOR, mod + ANCHOR)
        f.write_text(t, encoding='utf8'); print('thai', rel)


def main(dist=None, assets=True, page=True, force=False):
    dist = pathlib.Path(dist) if dist else ROOT / 'dist'
    data = build_assets(dist, force) if assets else json.loads((dist / 'moves' / 'thai' / 'thai.json').read_text())
    if page: wire_pages(dist, data)


if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    main(a[0] if a else None, assets='--page-only' not in sys.argv, page='--assets-only' not in sys.argv, force='--force' in sys.argv)
