#!/usr/bin/env python3
"""Boxing holds and the hook swing, male and female trainers (owner, 2026-12-21: "make the overhand, body hook and swing clips";
stills OVERHAND-3, BODY-R3 and SWING-R2 approved). Ledger and proposal: BOXING-ART.md. Run by tools/discipline.py after
tools/intro_fail.py; also on its own:

  python3 -I tools/boxing_holds.py [dist-dir]

1. Assets (dist/moves/box/): each keyed clip (assets/higgsfield-box/<t>/<state>/red/) fitted to its approved still (the
   holds) or to the neutral still (the swing starts and ends in the guard) with the Thai clips' fit, drawn into 304x448
   cells, matched in colour to the round's idle strip (intro_fail.match_idle). A hold's last frame is dropped when it
   repeats the first. The mitt point of each hold (the scored pad) and the swing's apex (the frame where the mitt is
   largest) are measured on the fitted frames.
2. Page: the TM-BOXHOLD module (end of <body>, after TM-INTRO). Boxing round, for each trainer whose three strips exist:
   - two new pad cues, OVERHAND (rear hand, the raised mitt) and LEAD BODY HOOK (lead hand, the low mitt), in four extra
     Boxing Combo sequences that are added at START (and taken out for a trainer without the strips); touch-scored
     like every pad cue (a tap on the lit mitt in time: 100 + the streak bonus). Camera rounds use the same reach-to-mitt
     rule as the other pads; nobody has measured how well the camera sees an overhand or a body hook.
   - the two hold loops play while those cues are up (frame 0 is the approved still; a 140 ms fade from the idle strip),
     mirrored about the body axis when the cue lands on the other side (southpaw).
   - the swing replaces the art of the existing `duck` and `cover` defence entries: its apex is timed to the entry's
     contact, mirrored for `cover` right. After the entry it plays on toward the guard (apex `back`) until the next cue (the
     counter) takes over. Scoring, timing, counters and the result fields are the existing ones.
   The holds hook in by wrapping TMSprites.draw (the Boxing round's drawer); no line of the page is edited.
   Reduced motion: the holds show their first frame, the swing is not played (the old defence art stays). The strips are
   requested only in a Boxing round, for the trainer on screen. Without them the old red-mitt strips draw as before.
"""
import json, pathlib, re, sys
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']
# state: the still it is fitted to, and for the holds the screen side the scored mitt is on in that still
# hold: frames replaced by the one before (female overhand frame 28: a red shape flies in at the top right).
# keep: the frames kept (a row of the swing's wider cells must stay under WebP's 16,383 px).
# The male swing is the "real arc" take (owner, 2026-12-21: "one more try for a real arc"): the mitt goes out to the side
# and sweeps across in front of his face at head height; the apex is where it crosses the body axis (apex 'cross').
STATES = {'male': {'overhand': {'still': 'box-overhand', 'side': 'R'}, 'body': {'still': 'box-body', 'side': 'L'},
                   'swing': {'still': 'neutral', 'margin': [72, 72]}},
          'female': {'overhand': {'still': 'box-overhand', 'side': 'R', 'hold': [28]}, 'body': {'still': 'box-body', 'side': 'L'},
                     'swing': {'still': 'neutral', 'margin': [72, 72], 'keep': list(range(4, 37))}}}
CUES = {'OVERHAND': 'overhand', 'LEAD BODY HOOK': 'body'}
EXTRA = [['JAB', 'OVERHAND'], ['JAB', 'CROSS', 'OVERHAND'], ['LEAD BODY HOOK', 'CROSS'], ['JAB', 'LEAD BODY HOOK', 'HOOK']]


def blobs(m):
    from pad_color import components
    return sorted(components(m), key=lambda b: -b[0])


def build_assets(dist):
    import thai_clips as tc
    from intro_fail import red_mask, match_idle
    src = ROOT / 'assets' / 'higgsfield-box'; poses = ROOT / 'assets' / 'padwork-poses'
    out = dist / 'moves' / 'box'; out.mkdir(parents=True, exist_ok=True)
    data = {'cell': [tc.OW, tc.OH], 'fps': 8, 'n': {}, 'pts': {}, 'side': {}, 'axis': {}, 'apex': {}, 'fit': {}, 'margin': {}}
    for t, states in STATES.items():
        neu = np.asarray(Image.open(poses / f'{t}-neutral.webp').convert('RGBA'))
        nal = neu[..., 3] > 0; data['axis'][t] = round(float(np.where(nal[-12:].any(0))[0].mean()) / 380, 4)
        for k in ('n', 'pts', 'side', 'fit'): data[k][t] = {}
        for st, c in states.items():
            d = src / t / st / 'red'
            if not (d / 'strip.png').exists(): continue
            still = Image.open(poses / f'{t}-{c["still"]}.webp').convert('RGBA')
            fj = json.load(open(d / 'frames.json')); cell = fj['cell']; sheet = Image.open(d / 'strip.png').convert('RGBA')
            f0 = sheet.crop((0, 0, cell[0], cell[1])); iou, s, tx, ty = tc.fit(still, f0, fj['box'], cell)
            n = fj['frames']
            if st != 'swing':
                last = np.asarray(sheet.crop(((n - 1) * cell[0], 0, n * cell[0], cell[1])), dtype=int)
                if np.abs(last - np.asarray(f0, dtype=int)).mean() < 2.0: n -= 1   # the loop's last frame repeats the first
            a, cc = tc.cell_to_frame(fj['box'], cell, s, tx, ty)
            mx, my = c.get('margin', [0, 0]); W, H = tc.OW + 2 * mx, tc.OH + my
            keep = c.get('keep', list(range(n))); n = len(keep)
            row = Image.new('RGBA', (W * n, H), (0, 0, 0, 0))
            for i, j in enumerate(keep):
                while j in c.get('hold', []): j -= 1
                row.paste(tc.place(sheet.crop((j * cell[0], 0, (j + 1) * cell[0], cell[1])), a * tc.Q, (cc[0] * tc.Q + mx, cc[1] * tc.Q + my), (W, H), Image.NEAREST), (i * W, 0))
            if st == 'swing':   # the apex: the mitt, after it has swung out wide, crosses the body axis at head height
                ax = data['axis'][t] * tc.OW + mx; k = side = None
                for i in range(n):
                    m = red_mask(np.asarray(row.crop((i * W, 0, (i + 1) * W, H))))
                    for b in blobs(m):
                        if b[0] < 150: continue
                        cx, cy = float(b[2].mean()), float(b[1].mean())
                        if cy > my + 0.30 * tc.OH: continue          # below the shoulders: a mitt in the guard
                        if side is None and abs(cx - ax) > 0.22 * tc.OW: side = 'L' if cx < ax else 'R'
                        elif side and abs(cx - ax) < 0.08 * tc.OW: k = i; break
                    if k is not None: break
                assert k is not None, f'{t} swing: no apex found'
                # back: the first frame after the apex with the mitts in the guard again (their red overlaps frame 0's)
                r0 = red_mask(np.asarray(row.crop((0, 0, W, H)))); back = n - 1
                for i in range(k + 1, n):
                    ri = red_mask(np.asarray(row.crop((i * W, 0, (i + 1) * W, H))))
                    if (ri & r0).sum() / max(1, (ri | r0).sum()) > 0.6: back = i; break
                data['apex'][t] = {'frame': k, 'ms': round(k * 1000 / fj['fps']), 'side': side, 'back': back}
                data['margin'][t] = [mx, my]
            else:               # the scored mitt on the fitted first frame: the raised one (overhand) or the low one (body)
                m = red_mask(np.asarray(row.crop((0, 0, tc.OW, tc.OH)))); bs = [b for b in blobs(m) if b[0] >= 150][:2]
                n_, ys, xs = (min if st == 'overhand' else max)(bs, key=lambda b: b[1].mean())
                data['pts'][t][st] = [round(float(xs.mean()) / tc.OW, 4), round(float(ys.mean()) / tc.OH, 4)]
                data['side'][t][st] = c['side']
            row = match_idle(row, t, dist, W)
            row.save(out / f'{t}-{st}.webp', 'WEBP', lossless=True, quality=100, method=6)
            data['n'][t][st] = n; data['fit'][t][st] = round(float(iou), 3)
            print(f'box {t} {st}: {n} frames, fit IoU {iou:.3f}', data['pts'][t].get(st) or data['apex'].get(t))
    (out / 'box.json').write_text(json.dumps(data, indent=1))
    return data


MODULE = r"""<script data-tm="boxhold">/* TM-BOXHOLD v1: Boxing overhand / body hook holds and the hook swing (tools/boxing_holds.py, BOXING-ART.md) */
const TMBoxHolds=window.TMBoxHolds=(()=>{
const D=__DATA__,CUES=__CUES__,EXTRA=__EXTRA__,FADE=140,store={};
let curKey='',since=0,lastPad=null,lastInfo=null,swingFrame=-1,tail=null;
const box=()=>!!(window.TMDisc&&TMDisc.round()&&!TMDisc.kicks);
const has=a=>!!(D.n[a]&&Object.keys(D.n[a]).length);
const on=()=>box()&&has(avatar);
const dir=a=>(typeof ART!=='undefined'&&ART[a]?ART[a].url:'/moves/poses/'+a+'.webp').replace(/poses\/[^/]+$/,'');
const ok=im=>!!(im&&im.complete&&im.naturalWidth);
function img(a,s){const n=dir(a)+'box/'+a+'-'+s+'.webp';return store[n]??=(()=>{const i=new Image();i.decoding='async';i.src=n;return i;})();}
function want(a){for(const s of Object.keys(D.n[a]))img(a,s);}
/* The cue's hold and whether it is drawn mirrored: the scored mitt goes on the side the punch lands (screen side = the
   punching hand, as for the hooks), the approved still has it on D.side. */
function cue(now){
 if(active?.pad&&!active.contacts&&CUES[active.name]){const st=CUES[active.name];lastPad=active.pad;lastInfo={st,mirror:active.side!==D.side[avatar][st]};return lastInfo;}
 if(reaction?.kind==='hit'&&now<reaction.until&&reaction.pad===lastPad&&lastInfo)return lastInfo;
 lastInfo=null;return null;
}
const mx=(a,x,mirror)=>mirror?2*D.axis[a]-x:x;
function target(g,pad){if(!on()||!lastInfo||pad!==lastPad)return null;const q=D.pts[avatar][lastInfo.st];if(!q)return null;
 return {x:g.x+g.w*mx(avatar,q[0],lastInfo.mirror),y:g.y+g.h*q[1],r:g.r};}
/* A strip cell is the still's 380x560 box (304x448), the swing's with D.margin cell px more on the sides and on top. */
function paint(c,g,a,st,idx,mirror,off,alpha){
 const im=img(a,st);if(!ok(im))return false;const [cw0,ch0]=D.cell,[mx,my]=st==='swing'?D.margin[a]:[0,0],cw=cw0+2*mx,ch=ch0+my;
 const k=g.w/cw0,x=g.x-mx*k,y=g.y+off-my*k,ax=g.x+D.axis[a]*g.w;
 c.save();c.globalAlpha=alpha;c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 if(mirror){c.translate(2*ax,0);c.scale(-1,1);}
 c.drawImage(im,idx*cw,0,cw,ch,Math.round(x),Math.round(y),Math.round(cw*k),Math.round(ch*g.h/ch0));c.restore();return true;
}
/* The holder during OVERHAND / LEAD BODY HOOK (and the hit flash right after): true when drawn. */
function draw(c,g,a,now,off,under){
 if(!on())return false;want(a);
 const i=cue(now);
 if(tail&&(active||reduced)){tail=null;swingFrame=-1;}   /* the next cue (the counter) takes over */
 if(!i&&tail){   /* after a duck / cover: the swing plays on until the mitt is back in the guard */
  const idx=Math.floor(((now-tail.at)/tail.s-tail.contact+D.apex[a].ms)*D.fps/1000);if(tail.a===a&&idx<=D.apex[a].back){swingFrame=idx;return paint(c,g,a,'swing',idx,tail.mirror,off,1);}tail=null;swingFrame=-1;}
 if(!i){curKey='';return false;}
 if(!ok(img(a,i.st)))return false;
 const key=i.st+(i.mirror?'~':'');if(key!==curKey){curKey=key;since=now;}
 const n=D.n[a][i.st],idx=reduced?0:Math.floor((now-since)/(1000/D.fps))%n,fade=reduced?1:Math.min(1,(now-since)/FADE);
 if(fade<1)under(c,g,a,now,off);
 return paint(c,g,a,i.st,idx,i.mirror,off,fade);
}
/* The swing as the art of the duck and cover entries: its apex lands on the entry's contact. */
function swing(g,now,clip){
 swingFrame=-1;
 if(!on()||reduced||!clip?.contacts||!(clip.name==='duck'||clip.name==='cover')||!D.n[avatar].swing)return false;
 want(avatar);if(!ok(img(avatar,'swing')))return false;
 const s=clip.stretch||1,el=(now-clip.at)/s,contact=clip.contacts[0]/s,A=D.apex[avatar],n=D.n[avatar].swing;
 const idx=Math.max(0,Math.min(n-1,Math.floor((el-contact+A.ms)*D.fps/1000)));
 const from=clip.name==='cover'&&clip.side>0?'R':'L',mirror=from!==A.side;
 tail={a:avatar,mirror,at:clip.at,s,contact};
 swingFrame=idx;return paint(ctx,g,avatar,'swing',idx,mirror,0,1);
}
/* Four extra Boxing Combo sequences with the new cues, for a trainer with the strips (added at START, removed otherwise). */
function sync(){const has1=BOX_SEQUENCES.some(s=>s.some(n=>CUES[n])),want1=on()&&D.n[avatar].overhand&&D.n[avatar].body;
 if(want1&&!has1)BOX_SEQUENCES.push(...EXTRA.map(s=>s.slice()));
 else if(!want1&&has1)for(let i=BOX_SEQUENCES.length-1;i>=0;i--)if(BOX_SEQUENCES[i].some(n=>CUES[n]))BOX_SEQUENCES.splice(i,1);}
return {on,draw,swing,target,sync,data:D,state:()=>curKey,swingFrame:()=>swingFrame,loaded:()=>Object.keys(store).filter(k=>ok(store[k])),requested:()=>Object.keys(store)};
})();
Object.assign(labels,{OVERHAND:'Overhand','LEAD BODY HOOK':'Lead body hook'});
Object.assign(comboShort,{OVERHAND:'Overhand','LEAD BODY HOOK':'Body hook'});
{const baseExpected=expected;expected=function(name,st){if(name==='LEAD BODY HOOK')return st==='southpaw'?'R':'L';return baseExpected(name,st);};}
{const baseNewCall=newCall;newCall=function(now,forced,counter=false){baseNewCall(now,forced,counter);if(active?.name==='LEAD BODY HOOK')active.pad='low';};}
{const baseDraw=TMSprites.draw;TMSprites.draw=function(c,g,a,now,off,...r){return TMBoxHolds.draw(c,g,a,now,off,baseDraw)||baseDraw(c,g,a,now,off,...r);};}
{const basePad=padTarget;padTarget=function(g,pad){return TMBoxHolds.target(g,pad)||basePad(g,pad);};}
{const baseDef=drawDefense;drawDefense=function(g,now,clip=active){if(TMBoxHolds.swing(g,now,clip))return;return baseDef(g,now,clip);};}
{const baseBegin=begin;begin=function(kind){TMBoxHolds.sync();return baseBegin(kind);};}
</script>
"""

def wire_pages(dist, data):
    mod = (MODULE.replace('__DATA__', json.dumps({k: data[k] for k in ('cell', 'fps', 'n', 'pts', 'side', 'axis', 'apex', 'margin')}, separators=(',', ':')))
           .replace('__CUES__', json.dumps(CUES)).replace('__EXTRA__', json.dumps(EXTRA)))
    for rel in PAGES:
        f = dist / rel; t = f.read_text(encoding='utf8')
        t = re.sub(r'<script data-tm="boxhold">.*?</script>\n?', '', t, flags=re.S)
        if t.count('</body>') != 1 or 'data-tm="intro"' not in t: sys.exit(f'{rel}: run tools/intro_fail.py first')
        t = t.replace('</body>', mod + '</body>')
        f.write_text(t, encoding='utf8'); print('boxhold', rel)


def main(dist=None):
    dist = pathlib.Path(dist) if dist else ROOT / 'dist'
    wire_pages(dist, build_assets(dist))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else None)
