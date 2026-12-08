import { startTransition, useEffect, useState } from 'react';
import { OVERLAY_Z } from './OverlayPortal';
import {
  TAP_FX, tapFxOn, navAt, arriveAt, phaseAt, glowFrame, blockPx, blockAt, tintPixels, clamp, easeIn, REDUCED_MS,
} from '../data/tapFx';

// The tap effects (data/tapFx has the settings and the timeline maths): one
// hook for all four kinds, used by the Fit and Fight hubs, Home and the concept
// card.
//
//   const fx = useTapFx();
//   <button onClick={fx.wrap('fit', onPrograms)}>
//   <button onClick={fx.wrap('top', card.onGo, { glow: '[data-guide="home-continue"]' })}>
//
// Switch off (data/retentionFlags `tapFx`, read once per mount): wrap() hands
// the handler back untouched, so the tap is exactly as before: no new DOM, no
// timers. Switch on: a tap starts the effect and the handler runs once, later,
// with the tap's own arguments (a row at ARRIVE; the Arcade behind its flash).
// `glow` names what lights up when it is not the button itself: a selector
// for closest(), or a function of the button. `onTap` runs at the tap itself
// (work the handler would wait for later, such as priming speech, so the wait
// overlaps the effect). `ready` (any tap whose screen is one of ScreenRouter's
// lazy ones: the Arcade, a concept, the camp map, an arcade saga) also runs at
// the tap and returns a promise, the destination's lazy chunk: the screen
// opens only once it has loaded, and as a transition, so it never shows
// 'LOADING…' (the mosaic or a row's glow holds a moment longer on a slow
// fetch, never past READY_CAP_MS). A handler that navigates after an await
// leaves that transition: it starts its own (Home's primeThen).
//
// The clock starts at the tap. Nothing heavy runs before the first glow frame:
// the Arcade's sketch of the screen (rasterize) is made after that frame is
// painted, during the GLOW phase, and every timer is set against the tap.
//
// The overlay is plain DOM on document.body, above everything (OVERLAY_Z, the
// OverlayPortal rule: PhoneFrame's stacking context would put the tab bar over
// it), not a React portal: the Arcade's flash has to outlive the screen it was
// tapped on, which goes away the moment the next one opens. Nothing on the
// page moves: it is fixed, out of the flow, and only ever adds attributes.
// One effect at a time, app-wide: a second tap anywhere it wraps is ignored.
// Cancelled, with every timer cleared and nothing navigating, when the screen
// unmounts first (Back, Home, the tabs), on the hardware back (popstate), or
// when another button is pressed while it runs. The running phase is on the
// tapped element and the overlay as data-tapfx="glow|hold|pixelate|flash".

const NS = 'http://www.w3.org/2000/svg';
const reducedMotion = () => { try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const INTERACTIVE = 'button, a[href], input, select, textarea, [role="button"], [role="tab"], [role="radio"], [tabindex]';

let active = null; // the running effect
let seq = 0;
// The longest the mosaic waits for the destination's chunk before it opens anyway.
const READY_CAP_MS = 2500;
// The longest the full flash waits for the next screen to replace this one.
const ARRIVE_CAP_MS = 300;
// The longest a row's glow holds for a handler that navigates after an await.
const ARRIVING_CAP_MS = 1500;

export function useTapFx() {
  const [on] = useState(tapFxOn);
  const [token] = useState(() => ({}));
  // A screen that goes before its effect has navigated takes the effect with it.
  // After it has navigated, the screen going is the sign the next one is in.
  useEffect(() => (on ? () => {
    if (!active || active.owner !== token) return;
    if (!active.navigated) active.cancel();
    else if (active.arriving) active.end();
    else active.gone = true;
  } : undefined), [on, token]);
  const wrap = (kind, handler, opts) => {
    if (!on || typeof handler !== 'function') return handler;
    return (...args) => start(kind, handler, args, opts, token);
  };
  return { on, wrap };
}

function start(kind, handler, args, opts, owner) {
  const tapAt = typeof performance !== 'undefined' ? performance.now() : 0;
  const ev = args[0];
  const native = ev?.nativeEvent || ev;
  if (active) { if (native && typeof native === 'object') native.tapFxSeen = true; return; }
  const btn = ev?.currentTarget;
  // Not a tap (a call from code, no element): the handler runs as before.
  if (typeof document === 'undefined' || !btn?.getBoundingClientRect || !TAP_FX[kind]) { handler(...args); return; }
  const target = (typeof opts?.glow === 'string' ? btn.closest(opts.glow) : typeof opts?.glow === 'function' ? opts.glow(btn) : null) || btn;
  try { opts?.onTap?.(); } catch { /* a warm-up only */ }
  let ready = null;
  try { ready = opts?.ready?.() || null; } catch { ready = null; }
  // A screen with a ready() is a lazy one: its first render would suspend
  // and show the app's 'LOADING…' fallback (and React keeps a fallback up
  // for about 300 ms once shown). Opened as a transition, React keeps the
  // screen that is there (under the flash) until the new one can render.
  const go = ready ? () => startTransition(() => { handler(...args); }) : () => handler(...args);
  active = run(kind, target, owner, native, go, tapAt, ready);
}

const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, String(v)); return e; };
const setA = (e, attrs) => { for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v)); };
const layer = (vw, vh, blend) => {
  const s = mk('svg', { width: vw, height: vh, viewBox: `0 0 ${vw} ${vh}` });
  s.style.cssText = `position:absolute;left:0;top:0;overflow:visible;${blend ? `mix-blend-mode:${blend};` : ''}`;
  return s;
};

function run(kind, target, owner, startEvent, go, tapAt, ready) {
  const cfg = TAP_FX[kind];
  const arcade = kind === 'arcade';
  const reduced = reducedMotion();
  const navMs = reduced ? REDUCED_MS : navAt(kind);
  const endMs = reduced ? REDUCED_MS : arriveAt(kind);
  const vw = window.innerWidth, vh = window.innerHeight;
  // Read everything the effect needs before it writes anything.
  let rect = target.getBoundingClientRect();
  const rx = parseFloat(getComputedStyle(target).borderTopLeftRadius) || 14;
  // The sketch to pixelate, made after the first glow frame (below).
  const mosaic = arcade && !reduced;
  let source = null;

  const root = document.createElement('div');
  root.setAttribute('data-tapfx-overlay', kind);
  root.setAttribute('aria-hidden', 'true');
  // A row's glow lets taps through (a second tap on it is ignored by the
  // wrapper, Back still works); the Arcade's swallows them while it runs.
  root.style.cssText = `position:fixed;left:0;top:0;width:${vw}px;height:${vh}px;z-index:${OVERLAY_Z + 10};overflow:hidden;`
    + `pointer-events:${arcade ? 'auto' : 'none'};touch-action:none;-webkit-tap-highlight-color:transparent;`;

  // The glow, the mock-up's layers: the dim around the tapped block, the white
  // pop and the halo (screen), the colour wash and the edge.
  const blurId = `tapfx-blur-${++seq}`;
  const dimL = layer(vw, vh), scrL = layer(vw, vh, 'screen'), topL = layer(vw, vh);
  const defs = mk('defs');
  const filt = mk('filter', { id: blurId, x: '-50%', y: '-50%', width: '200%', height: '200%' });
  filt.append(mk('feGaussianBlur', { stdDeviation: cfg.size * 0.55 }));
  defs.append(filt);
  const dim = mk('path', { fill: '#000', 'fill-rule': 'evenodd', 'fill-opacity': 0 });
  const pop = mk('rect', { fill: '#ffffff', 'fill-opacity': 0 });
  const halo = mk('rect', { fill: 'none', stroke: cfg.a, 'stroke-width': cfg.size * 0.7, 'stroke-opacity': 0, 'stroke-linejoin': 'round', filter: `url(#${blurId})` });
  const wash = mk('rect', { fill: cfg.a, 'fill-opacity': 0 });
  const edge = mk('rect', { fill: 'none', stroke: cfg.b, 'stroke-width': 2.5, 'stroke-opacity': 0, 'stroke-linejoin': 'round' });
  scrL.append(defs, pop, halo); dimL.append(dim); topL.append(wash, edge);
  root.append(dimL, scrL, topL);

  let canvas = null, ctx = null, flash = null, sm = null, smx = null, k = 1;
  if (mosaic) {
    k = Math.min(2, window.devicePixelRatio || 1);
    canvas = document.createElement('canvas');
    canvas.width = Math.round(vw * k); canvas.height = Math.round(vh * k);
    canvas.style.cssText = `position:absolute;left:0;top:0;width:${vw}px;height:${vh}px;opacity:0;`;
    ctx = canvas.getContext('2d');
    sm = document.createElement('canvas'); smx = sm.getContext('2d', { willReadFrequently: true });
    flash = document.createElement('div');
    flash.style.cssText = `position:absolute;inset:0;opacity:0;background:${cfg.flashColor};`;
    root.append(canvas, flash);
  }
  // The block is a share of the phone's width; on a wide desktop window the
  // app is a 440 px column, so the blocks stop growing there.
  const B = blockPx(cfg, Math.min(vw, 440));

  const drawGlow = (f) => {
    const { x, y, width: w, height: h } = rect;
    const box = { x, y, width: Math.max(0, w), height: Math.max(0, h), rx, ry: rx };
    for (const r of [pop, halo, wash, edge]) setA(r, box);
    setA(dim, { d: `M0 0H${vw}V${vh}H0Z M${x} ${y}V${y + h}H${x + w}V${y}Z`, 'fill-opacity': f.dim });
    setA(pop, { 'fill-opacity': f.pop });
    setA(halo, { 'stroke-opacity': f.halo });
    setA(wash, { 'fill-opacity': f.fill });
    setA(edge, { 'stroke-opacity': f.edge });
  };
  const hideGlow = () => { dimL.style.display = 'none'; scrL.style.display = 'none'; topL.style.display = 'none'; };

  const pixFrame = (p) => {
    const bs = blockAt(B, p), cw = Math.ceil(vw / bs), ch = Math.ceil(vh / bs);
    sm.width = cw; sm.height = ch; smx.imageSmoothingEnabled = true; smx.imageSmoothingQuality = 'medium';
    smx.drawImage(source, 0, 0, vw, vh, 0, 0, cw, ch);
    const id = smx.getImageData(0, 0, cw, ch); const d = tintPixels(id.data, p, cfg);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const cell = bs * k;
    if (!(cfg.dots && p > 0.72 && bs === B)) {
      smx.putImageData(id, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(sm, 0, 0, cw, ch, 0, 0, cw * cell, ch * cell);
    } else { // round dots (off in the approved settings; kept from the mock-up)
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      const rad = (cell / 2) * (1 - 0.18 * clamp((p - 0.72) / 0.28, 0, 1));
      for (let yy = 0; yy < ch; yy++) for (let xx = 0; xx < cw; xx++) {
        const i = (yy * cw + xx) * 4;
        ctx.fillStyle = `rgb(${d[i] | 0},${d[i + 1] | 0},${d[i + 2] | 0})`; ctx.beginPath(); ctx.arc(xx * cell + cell / 2, yy * cell + cell / 2, rad, 0, 6.2832); ctx.fill();
      }
    }
    // Scanlines: a 1px dark line every 3px (the mock-up's 2 in 6 at 2x).
    if (cfg.scan) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let yy = 0; yy < canvas.height; yy += 3 * k) ctx.fillRect(0, yy, canvas.width, k); }
  };

  let raf = 0, rafSketch = 0, phase = '', t0 = tapAt;
  // While the screen waits for its chunk the clock stands just before the
  // flash (the mosaic at its finest), then runs on from there.
  let holdAt = -1;
  // Once it has navigated the clock never runs back before the flash (a
  // frame's timestamp can be a little older than the timer that navigated).
  let floor = 0;
  const timers = [];
  const setPhase = (ph) => {
    if (ph === phase) return; phase = ph;
    root.setAttribute('data-tapfx', ph);
    if (target.isConnected) target.setAttribute('data-tapfx', ph);
  };
  const step = (now) => {
    // A row whose handler is still arriving (below): its screen went, so the
    // next one is in.
    if (fx.arriving && (fx.gone || !target.isConnected)) { teardown(); return; }
    const t = holdAt >= 0 ? holdAt : Math.max(floor, now - t0);
    if (target.isConnected) rect = target.getBoundingClientRect(); // follows a scroll; read before the writes
    const ph = phaseAt(kind, t);
    if (ph !== 'arrive' && !fx.arriving) setPhase(ph); // the clock below ends it
    if (!arcade) drawGlow(glowFrame(cfg, t));
    else if (t < cfg.glow) drawGlow(glowFrame(cfg, t, { dim: false, pop: false, rise: cfg.glow, hold: cfg.glow }));
    else if (!source) {
      // No sketch yet (a slow phone, or it failed): the glow stays at full,
      // then the flash opens the screen.
      if (t < cfg.glow + cfg.pix) drawGlow(glowFrame(cfg, cfg.glow, { dim: false, pop: false, rise: cfg.glow, hold: cfg.glow }));
      else { hideGlow(); flash.style.opacity = String(1 - easeIn(clamp((t - cfg.glow - cfg.pix) / cfg.flash, 0, 1))); }
    } else if (t < cfg.glow + cfg.pix) {
      hideGlow();
      const p = clamp((t - cfg.glow) / cfg.pix, 0, 1);
      // The mosaic is drawn from a sketch of the screen (no screenshot in a
      // browser), so the real screen fades into it as the blocks grow.
      canvas.style.opacity = String(clamp(p / 0.35, 0, 1));
      pixFrame(p);
    } else {
      hideGlow();
      const q = clamp((t - cfg.glow - cfg.pix) / cfg.flash, 0, 1);
      canvas.style.opacity = String(1 - clamp(q / 0.6, 0, 1));
      flash.style.opacity = String(1 - easeIn(q));
    }
    raf = requestAnimationFrame(step);
  };

  const onPop = () => fx.cancel();
  // Another button pressed while it runs (the "?", the ghost, a tab) wins: the
  // effect stops and nothing navigates. A tap the wrapper already ignored, the
  // tap that started it and a tap on the overlay do not count.
  const onClick = (e) => {
    if (e === startEvent || e.tapFxSeen || root.contains(e.target)) return;
    if (e.target?.closest?.(INTERACTIVE)) fx.cancel();
  };
  const unlisten = () => { window.removeEventListener('popstate', onPop); document.removeEventListener('click', onClick); };
  const teardown = () => {
    cancelAnimationFrame(raf); cancelAnimationFrame(rafSketch); timers.forEach(clearTimeout); timers.length = 0; unlisten();
    root.remove();
    if (target.isConnected && target.getAttribute('data-tapfx')) target.removeAttribute('data-tapfx');
    if (active === fx) active = null;
  };
  const fx = {
    owner, navigated: false, gone: false, arriving: false,
    cancel: () => { if (!fx.navigated) teardown(); },
    end: () => teardown(),
  };

  document.body.append(root);
  window.addEventListener('popstate', onPop);
  document.addEventListener('click', onClick);
  if (reduced) {
    // No animation and no mosaic: the glow at its height, then open.
    setPhase('hold');
    drawGlow(arcade ? glowFrame(cfg, cfg.glow, { dim: false, pop: false, rise: cfg.glow, hold: cfg.glow }) : glowFrame(cfg, cfg.rise, { pop: false }));
  } else {
    setPhase('glow');
    step(performance.now()); // the first glow frame now, at the tap
    if (mosaic) {
      // The sketch after that frame is painted (a rAF, then a task), inside
      // the GLOW phase, so the tap answers at once even on a slow phone.
      // Its pictures are decoded off the main thread; any not ready a
      // moment after the GLOW go in as flat colour.
      rafSketch = requestAnimationFrame(() => {
        timers.push(setTimeout(() => {
          if (active !== fx) return;
          const cap = Math.max(40, cfg.glow + 60 - (performance.now() - t0));
          rasterize(vw, vh, target, cfg, cap, (ms, fn) => timers.push(setTimeout(fn, ms)))
            .then((c) => { if (active === fx) source = c; }, () => {});
        }, 0));
      });
    }
  }
  // The clock, not the frames, decides when it opens: a hidden tab stops
  // requestAnimationFrame, never the navigation. Each time is from the tap.
  const after = (ms, fn) => timers.push(setTimeout(fn, Math.max(0, ms - (performance.now() - t0))));
  let readyDone = !ready;
  if (ready) Promise.resolve(ready).then(() => { readyDone = true; }, () => { readyDone = true; });
  const nav = () => {
    fx.navigated = true; unlisten(); floor = navMs;
    if (navMs >= endMs) {
      // A row: gone as the next screen comes. A handler that returns a
      // promise (one that navigates after an await) is still arriving: the
      // glow holds, and taps stay ignored, until it settles or its screen
      // goes, never past ARRIVING_CAP_MS, so there is no dead gap between
      // the glow and the next screen and no second effect in it.
      // A lazy screen (`ready`) opens as a transition, so the row's screen
      // stays up until the new one is in: the glow holds for it too, but only
      // for ARRIVE_CAP_MS, so the dimmed hub never drops back for a few frames.
      let r;
      try { r = go(); } catch (e) { teardown(); throw e; }
      const pending = !!r && typeof r.then === 'function';
      if ((!pending && !ready) || fx.gone || !target.isConnected) { teardown(); return; }
      fx.arriving = true; holdAt = navMs; setPhase('hold');
      const done = () => { if (active === fx) teardown(); };
      if (pending) Promise.resolve(r).then(done, done);
      timers.push(setTimeout(done, pending ? ARRIVING_CAP_MS : ARRIVE_CAP_MS));
      return;
    }
    go();
    if (!ready) { after(endMs, teardown); return; }
    // A lazy screen renders a moment later (a transition): the flash stays
    // full until this screen has gone, so it only ever fades onto the new one.
    const heldFrom = performance.now();
    holdAt = navMs;
    const check = () => {
      if (active !== fx) return;
      if (!fx.gone && target.isConnected && performance.now() - heldFrom < ARRIVE_CAP_MS) { timers.push(setTimeout(check, 16)); return; }
      holdAt = -1; t0 = performance.now() - navMs;
      after(endMs, teardown);
    };
    check();
  };
  const navWhenReady = () => {
    if (active !== fx) return;
    if (readyDone) { nav(); return; }
    // The chunk is still on its way: hold the mosaic, then open once it is in.
    holdAt = Math.max(0, navMs - 1);
    const goOn = () => {
      if (active !== fx || fx.navigated) return;
      holdAt = -1; t0 = performance.now() - navMs;
      nav();
    };
    Promise.race([Promise.resolve(ready).catch(() => {}), new Promise((r) => { timers.push(setTimeout(r, READY_CAP_MS)); })]).then(goOn);
  };
  after(navMs, navWhenReady);
  return fx;
}

// A sketch of the screen to pixelate (a browser cannot screenshot its own
// page): the page colour, every visible card and button as its own colour and
// border, the pictures in them, and the tapped block lit in the glow colour.
// At 13px blocks it reads as the screen breaking into pixels, as in the
// mock-up. Everything on the page is read at once (a few ms); the pictures are
// fetched again from the cache and decoded off the main thread, small
// (drawing an <img> into a canvas decodes it again on the main thread: a
// third of a second on a slow phone), and any not ready by `capMs` are left
// out. A picture that cannot be fetched (another origin) is left out too, so
// the canvas is never tainted.
async function rasterize(vw, vh, target, cfg, capMs, later) {
  const cs = (e) => getComputedStyle(e);
  const solid = (col) => col && col !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(col);
  const items = [];
  for (const el of document.querySelectorAll('section, button, img, h1')) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.right < 0 || r.top > vh || r.left > vw) continue;
    const s = cs(el);
    if (s.visibility === 'hidden' || s.display === 'none') continue;
    const img = el.tagName === 'IMG';
    if (img && (!el.complete || !el.naturalWidth || !(el.currentSrc || el.src))) continue;
    const clipEl = img ? el.parentElement?.closest('button, section') : null;
    items.push({ r, img, src: img ? el.currentSrc || el.src : '', nw: el.naturalWidth, nh: el.naturalHeight,
      bg: s.backgroundColor, bc: s.borderTopColor, bw: parseFloat(s.borderTopWidth) || 0,
      rad: parseFloat(s.borderTopLeftRadius) || 0, op: parseFloat(s.opacity) || 1, fit: s.objectFit, pos: s.objectPosition, clip: clipEl?.getBoundingClientRect() });
  }
  // Lines of text as bars in their own colour (13px blocks make text into bars anyway).
  const texts = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  // Capped (lines kept and nodes visited) so the sketch stays a few ms on a phone.
  let visits = 0;
  for (let n = walk.nextNode(); n && texts.length < 240 && visits < 1200; n = walk.nextNode(), visits++) {
    if (!n.nodeValue.trim() || !n.parentElement) continue;
    range.selectNodeContents(n);
    const rs = [...range.getClientRects()].filter((r) => r.width > 1 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw);
    if (!rs.length) continue;
    const s = cs(n.parentElement);
    if (s.visibility === 'hidden' || !solid(s.color)) continue;
    for (const r of rs) texts.push({ r, col: s.color });
  }
  const pageBg = cs(document.body).backgroundColor;
  const lit = target.getBoundingClientRect();

  // The pictures, at about the size they are shown.
  const pics = items.filter((it) => it.img);
  const decoded = Promise.all(pics.map((it) => {
    const { r } = it;
    const f = Math.min(1, it.fit === 'cover' ? Math.max(r.width / it.nw, r.height / it.nh) : Math.min(r.width / it.nw, r.height / it.nh));
    return fetch(it.src)
      .then((res) => (res.ok ? res.blob() : Promise.reject(new Error('fetch'))))
      .then((b) => createImageBitmap(b, { resizeWidth: Math.max(1, Math.round(it.nw * f)), resizeHeight: Math.max(1, Math.round(it.nh * f)), resizeQuality: 'low' }))
      .then((bm) => { it.bm = bm; }, () => {});
  }));
  if (pics.length && typeof createImageBitmap === 'function') await Promise.race([decoded, new Promise((r) => later(capMs, r))]);

  const box = (x, r, rad) => { x.beginPath(); if (x.roundRect) x.roundRect(r.left, r.top, r.width, r.height, rad); else x.rect(r.left, r.top, r.width, r.height); };
  const c = document.createElement('canvas'); c.width = vw; c.height = vh;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.globalAlpha = 1; x.fillStyle = solid(pageBg) ? pageBg : '#07060c'; x.fillRect(0, 0, vw, vh);
  for (const it of items) {
    const { r } = it;
    if (it.img) {
      const bm = it.bm;
      if (!bm) continue;
      x.save();
      if (it.clip) { x.beginPath(); x.rect(it.clip.left, it.clip.top, it.clip.width, it.clip.height); x.clip(); }
      // The scrims over the art are not drawn, so the art goes in darker.
      x.globalAlpha = it.op * 0.7;
      const nw = bm.width, nh = bm.height;
      if (it.fit === 'cover') {
        const sc = Math.max(r.width / nw, r.height / nh), sw = r.width / sc, sh = r.height / sc;
        const [px, py] = String(it.pos || '50% 50%').split(' ').map((v) => (/%$/.test(v) ? parseFloat(v) / 100 : 0.5));
        x.drawImage(bm, (nw - sw) * (px ?? 0.5), (nh - sh) * (py ?? 0.5), sw, sh, r.left, r.top, r.width, r.height);
      } else x.drawImage(bm, r.left, r.top, r.width, r.height);
      x.restore();
      continue;
    }
    x.globalAlpha = it.op;
    if (solid(it.bg)) { x.fillStyle = it.bg; box(x, r, it.rad); x.fill(); }
    if (it.bw > 0 && solid(it.bc)) { x.strokeStyle = it.bc; x.lineWidth = it.bw; box(x, r, it.rad); x.stroke(); }
  }
  x.globalAlpha = 0.75;
  for (const { r, col } of texts) { x.fillStyle = col; x.fillRect(r.left, r.top + r.height * 0.22, r.width, r.height * 0.56); }
  x.globalAlpha = 0.6; x.fillStyle = cfg.a; x.fillRect(lit.left, lit.top, lit.width, lit.height); x.globalAlpha = 1;
  for (const it of pics) it.bm?.close?.();
  // A picture decoded late still settles (and is let go) on its own.
  decoded.then(() => { for (const it of pics) it.bm?.close?.(); });
  return c;
}
