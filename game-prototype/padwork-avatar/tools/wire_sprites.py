#!/usr/bin/env python3
"""Wire the Higgsfield-assisted trainer sprites into the six identical dist entry pages.

Idempotent: re-running changes nothing. Touches only the pad-holder draw call and geometry().
Usage: python3 tools/wire_sprites.py [dist-dir]
Falls back to the founder's original still poses whenever a strip has not loaded, so nothing breaks offline.
Mitt hit-points below were measured from the last forward frame of each clip (red-mitt centroid / cell size).
"""
import hashlib, pathlib, re, sys

dist = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent / 'dist')
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']

MODULE = r"""
/* TM-SPRITES v2: animated pad-holder strips (assets/higgsfield). Falls back to the still poses until loaded.
   States: idle, left, right, low (hooks / body), centerL/R (jab, cross: mitt in front of the face), upperL/R (mitt under the chin).
   The R variants of center/upper are the L strip drawn mirrored (the body axis is the cell centre). */
const TMSprites=(()=>{
 const BASE=(typeof document!=='undefined'&&document.querySelector?.('meta[name="tm-sprite-base"]')?.content)||'/moves/anim/';
 const SET={
  male:{cell:[376,448],n:{idle:33,left:17,right:17,low:17,centerL:17,upperL:17},pts:{left:[0.122, 0.142],right:[0.855, 0.087],low:[0.594, 0.476],centerL:[0.48, 0.171],upperL:[0.498, 0.205]}},
  female:{cell:[290,448],n:{idle:33,left:17,right:17,low:17,centerL:17,upperL:17},pts:{left:[0.145, 0.14],right:[0.844, 0.082],low:[0.574, 0.483],centerL:[0.484, 0.218],upperL:[0.487, 0.228]}}};
 const MIRROR={centerR:'centerL',upperR:'upperL'};
 const RAISE=240,IDLE_FPS=8,store={};let cur=null,p=0,last=0,who='',lastPad=null,lastKey=null;
 const src=k=>MIRROR[k]||k;
 function get(a,k){
  if(typeof location==='undefined'||!SET[a]||!SET[a].n[src(k)])return null;
  const s=store[a]??={},f=src(k);
  if(!s[f]){const im=new Image();im.src=BASE+a+'-'+f+'.png';s[f]=im;}
  return s[f];
 }
 const ok=im=>!!(im&&im.complete&&im.naturalWidth);
 function ready(a){const r=ok(get(a,'idle'));if(r&&SET[a])for(const k of Object.keys(SET[a].n))get(a,k);return r;} /* the strike strips start loading once idle is in */
 /* Which strip does the current cue (or the hit flash right after it) want? */
 function key(a,now){
  const S=SET[a];if(!S)return null;
  if(active?.pad){
   let k=active.pad;
   if(active.name==='JAB'||active.name==='CROSS')k='center'+active.side;
   else if(/UPPERCUT/.test(active.name||''))k='upper'+active.side;
   if(!S.n[src(k)])k=active.pad;
   lastPad=active.pad;lastKey=S.n[src(k)]?k:null;return lastKey;
  }
  if(reaction?.kind==='hit'&&now<reaction.until&&reaction.pad===lastPad)return lastKey;
  return null;
 }
 const point=(S,k)=>{const q=S.pts[src(k)];return q?(MIRROR[k]?[1-q[0],q[1]]:q):null;};
 /* Resize the still-pose geometry to the sprite cell and move the mitt targets to where the sprite draws them. */
 function fit(g,a){
  if(!ready(a))return g;
  const S=SET[a],sr=S.cell[0]/S.cell[1];
  let {x,y,w,h}=g;
  if(h*sr>rect.w*.98){const k=rect.w*.98/(h*sr);const nh=h*k;y+=h-nh;w*=k;h=nh;x=(rect.w-w)/2;}
  const sw=h*sr,sx=x+w/2-sw/2,sy=y,head=a==='female'?.165:.140;
  const pt=k=>{const q=point(S,k);return {x:sx+sw*q[0],y:sy+h*q[1]};};
  const points={center:{x:x+w*.5,y:y+h*head},left:pt('left'),right:pt('right'),low:pt('low')};
  const k=key(a,performance.now());if(k&&lastPad&&point(S,k))points[lastPad]=pt(k);
  return {...g,x,y,w,h,r:clamp(h*.096,25,54),sprite:true,points};
 }
 /* Draws the trainer; returns false when the strips are not ready so the caller can draw the still pose. */
 function draw(c,g,a,now,off){
  if(!g.sprite||!ready(a))return false;
  const S=SET[a],want=key(a,now);
  if(who!==a){who=a;cur=null;p=0;}
  const dt=Math.min(64,Math.max(0,now-last));last=now;
  const tgt=(cur&&want!==cur)||!want?0:1;
  if(!cur&&want&&ok(get(a,want))){cur=want;p=0;}
  if(reduced)p=tgt;else p+=Math.sign(tgt-p)*Math.min(Math.abs(tgt-p),dt/RAISE);
  if(cur&&tgt===0&&p<=0){cur=want&&ok(get(a,want))?want:null;p=0;}
  const strip=cur?get(a,cur):get(a,'idle'),idx=cur?Math.round(p*(S.n[src(cur)]-1)):(reduced?0:Math.floor(now/(1000/IDLE_FPS))%S.n.idle);
  const [cw,ch]=S.cell,sh=g.h,sw=sh*cw/ch,sx=Math.round(g.x+g.w/2-sw/2),dy=Math.round(g.y+off),dw=Math.round(sw),dh=Math.round(sh);
  c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  if(cur&&MIRROR[cur]){c.translate(sx+dw,dy);c.scale(-1,1);c.drawImage(strip,idx*cw,0,cw,ch,0,0,dw,dh);}
  else c.drawImage(strip,idx*cw,0,cw,ch,sx,dy,dw,dh);
  c.restore();return true;
 }
 return {fit,draw,ready};
})();
"""

EDITS = [
    # 1. module right after the image preloader
    ("const imgs={};for(const [key,a] of Object.entries(ART)){const im=new Image();im.src=a.url;imgs[key]=im;}\n",
     "const imgs={};for(const [key,a] of Object.entries(ART)){const im=new Image();im.src=a.url;imgs[key]=im;}\n__MODULE__"),
    # 2. geometry() becomes geometryBase(); new geometry() fits the sprite
    ("function geometry(){\n const pose=active?.pad",
     "function geometry(){return TMSprites.fit(geometryBase(),avatar);}\nfunction geometryBase(){\n const pose=active?.pad"),
    # 3. the pad-holder draw call
    ("{ctx.drawImage(imgs[g.key],Math.round(g.x),Math.round(g.y+idle+jolts),Math.round(g.w),Math.round(g.h));}",
     "{if(!TMSprites.draw(ctx,g,avatar,now,idle+jolts,active?.pad||(reaction?.kind==='hit'&&now<reaction.until?reaction.pad:null)))ctx.drawImage(imgs[g.key],Math.round(g.x),Math.round(g.y+idle+jolts),Math.round(g.w),Math.round(g.h));}"),
]

for rel in PAGES:
    f = dist / rel
    t = f.read_text(encoding='utf8')
    if 'TM-SPRITES v2' in t:
        print('already wired', rel); continue
    if 'TM-SPRITES v1' in t:   # upgrade in place, keep the other edits
        t = re.sub(r"\n/\* TM-SPRITES v1.*?\n\}\)\(\);\n", lambda m: MODULE, t, count=1, flags=re.S)
        f.write_text(t, encoding='utf8'); print('upgraded to v2', rel); continue
    for old, new in EDITS:
        assert t.count(old) == 1, f'{rel}: anchor not unique/found: {old[:60]!r}'
        t = t.replace(old, new.replace('__MODULE__', MODULE))
    f.write_text(t, encoding='utf8')
    print('wired', rel, hashlib.md5(t.encode()).hexdigest()[:8])

# 4. empty favicon so the browser stops requesting /favicon.ico (backlog item 8). img-src already allows data:
for rel in PAGES:
    f = dist / rel
    t = f.read_text(encoding='utf8')
    if 'rel="icon"' not in t:
        i = t.index('<title>')
        f.write_text(t[:i] + '<link rel="icon" href="data:,">' + t[i:], encoding='utf8'); print('icon added', rel)
