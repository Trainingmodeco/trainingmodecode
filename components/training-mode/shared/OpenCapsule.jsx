import { createContext, startTransition, useContext, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { OVERLAY_Z } from './OverlayPortal';
import { simplifyOn } from '../data/retentionFlags';

// OPEN CAPSULE (the owner's storyboard, 2026-12-12; switch simplify.capsule):
// the tapped pill, button or card splits through its middle, the two halves
// break apart and slide up and down to become the panel's top and bottom
// bars, the panel grows between them, one white flash, and the panel is full
// screen. Closing is the same motion backwards and faster, with no flash: the
// panel shrinks back into the pill and the halves rejoin.
//
//   open   820 ms: 0-120 a gold line splits it, 120-220 the halves break
//          apart, 220-720 they travel to the edges as the panel opens, 720-820
//          one flash (0.85 at its peak)
//   quiet  500 ms: the same with no flash (secondary uses)
//   close  300 ms: the travel back (240), then the halves rejoin (60)
//   the page around the panel is dimmed (0.55 black, in over 80 ms) for the
//   whole run, flash included, and undimmed when it ends.
//   prefers-reduced-motion: no halves, no flash, no dim, at once.
//
// CARD (2026-12-18, `card` here, `size="card"` on GrowModal 'split'): the same split and flash,
// but the halves stop at the edges of a centred card that hugs its content (at most CARD_W wide and
// CARD_MAX_VH of the screen tall; the children scroll inside it) instead of the screen's edges. The
// page stays dimmed under it while it is open (DIM, a tap on it closes) and undims as it closes.
// DOCKED (`bottomGap`, a CSS length, 2026-12-18, the after-workout card): the card rests DOCK_GAP
// above that band at the bottom (the tab bar) instead of in the middle, at most the screen less the
// band and DOCK_TOP tall; the dim and the flash stop at the band, and the band stays tappable (the
// card's box lets taps through, the dim takes them). Halves and clips still use the viewport.
//
// One engine, two ways in:
//   <OpenCapsule origin={el} onClosed={fn} quiet? flash?>{({ close }) => panel}</OpenCapsule>
//     a modal panel (useOpenCapsule() keeps the origin for you); X, Escape or
//     anything that calls close() plays the close, then onClosed runs.
//   openScreen({ key, origin, go, ready, back }) a SCREEN opened from a tap:
//     a still copy of the page covers it, the next screen is put in place
//     beneath, and the copy opens a hole the shape of the panel (the screen
//     is revealed as the panel). The screen calls useCapsuleSource(key); Home
//     calls useCapsuleReturn(), which plays the close into `back()` when that
//     screen goes back to Home by any way (its back, the tab bar, the phone's back).
//
// An origin is an element, or { rect, face, faceWrap, hide, bg, border, radius,
// label, color }: `face` is the element whose copy rides on the halves (inside
// a div of class `faceWrap` when its CSS needs an ancestor), `hide` is hidden
// while the capsule is out, and a pill with no element is drawn from bg,
// border { width, color }, radius and label.

export const capsuleOn = () => simplifyOn('capsule');
export const CAPSULE_MS = { open: 820, quiet: 500, close: 300 };
const SHUTTER = 'cubic-bezier(.77,0,.18,1)';
// The cut (owner, 2026-12-12): a white core, a soft white glow, a thin warm gold fringe outside it.
const GLOW_WHITE = '0 0 3px 1px #fff, 0 0 9px 2px rgba(255,255,255,0.75)';
const GLOW_GOLD = `${GLOW_WHITE}, 0 0 14px 4px rgba(242,190,69,0.6)`;
const DIM = 'rgba(0,0,0,0.55)'; // the page around the capsule while it runs
export const CARD_W = 340; // the card's widest (16 px from each edge on a narrower phone)
export const CARD_MAX_VH = 0.7; // the card's tallest, a fraction of the screen
const CARD_R = 16; // the card's corners
const DOCK_TOP = 56; // a docked card's top margin
const DOCK_GAP = 10; // a docked card's gap above the band it keeps clear
const CARD_BAR = 10; // the halves stay as thin top and bottom bars of the card
const SCREEN_BAR = 28; // a screen's bars: no taller than this (a big card's halves would be)
export const reducedMotion = () => { try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

const cues = (mode) => (mode === 'close' ? { T: 300, line: 0, brk: 60, travel: 240 }
  : mode === 'quiet' ? { T: 500, line: 70, brk: 60, travel: 370 }
    : { T: 820, line: 120, brk: 100, travel: 500 });

function spec(origin) {
  if (!origin) return null;
  if (origin.getBoundingClientRect) return { rect: origin.getBoundingClientRect(), face: origin, hide: origin };
  const s = { ...origin };
  if (!s.rect && s.face) s.rect = s.face.getBoundingClientRect();
  return s.rect && s.rect.width > 0 && s.rect.height > 0 ? s : null;
}

function geom(rect, bar) {
  const W = window.innerWidth, H = window.innerHeight;
  const r = { left: rect.left, top: rect.top, width: rect.width, height: rect.height, right: rect.left + rect.width, bottom: rect.top + rect.height };
  const top = Math.round(r.height / 2), bot = r.height - top;
  return { r, W, H, top, bot, bt: bar ? Math.min(top, bar) : top, bb: bar ? Math.min(bot, bar) : bot, cy: r.top + top, box: { t: 0, b: H, l: 0, r: W }, card: false };
}

// The bars' own look: the origin's background, border and corners.
function look(s, g) {
  const cs = s.face && !s.faceWrap ? getComputedStyle(s.face) : null;
  const clear = (c) => !c || c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c);
  const bg = s.bg || (cs && !clear(cs.backgroundColor) ? cs.backgroundColor : '#07020f');
  const bw = s.border ? s.border.width : cs ? parseFloat(cs.borderTopWidth) || 0 : 0;
  const bc = s.border ? s.border.color : cs ? cs.borderTopColor : 'transparent';
  const radius = Math.min(g.r.height / 2, s.radius != null ? s.radius : cs ? parseFloat(cs.borderTopLeftRadius) || 0 : 0);
  return { bg, bw, bc, radius };
}

// A copy that is only a picture: no ids, guide anchors or test ids, no focus.
function cloneClean(el) {
  const c = el.cloneNode(true);
  [c, ...c.querySelectorAll('[id],[data-guide],[data-testid]')].forEach((n) => { n.removeAttribute('id'); n.removeAttribute('data-guide'); n.removeAttribute('data-testid'); });
  c.setAttribute('aria-hidden', 'true');
  c.setAttribute('inert', '');
  return c;
}

// A copied <img> paints blank until it is decoded again (a few frames): each
// one becomes a canvas painted from the decoded original, at once, with the
// original's own computed box (tag selectors such as `.x img` miss a canvas).
const IMG_CSS = ['position', 'top', 'left', 'right', 'bottom', 'width', 'height', 'display', 'object-fit', 'object-position', 'opacity', 'filter', 'transform', 'transform-origin',
  'border-radius', 'z-index', 'margin', 'max-width', 'max-height', 'mix-blend-mode', 'aspect-ratio', 'vertical-align', 'pointer-events'];
function freezeImgs(src, copy) {
  const a = src.tagName === 'IMG' ? [src] : [...src.querySelectorAll('img')];
  const b = copy.tagName === 'IMG' ? [copy] : [...copy.querySelectorAll('img')];
  a.forEach((im, i) => {
    const c = b[i];
    const cw = im.clientWidth, ch = im.clientHeight;
    if (!c || c === copy || !im.complete || !im.naturalWidth || !cw || !ch) return;
    const k = Math.min(1, 2 * Math.max(cw / im.naturalWidth, ch / im.naturalHeight));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(im.naturalWidth * k));
    cv.height = Math.max(1, Math.round(im.naturalHeight * k));
    try { cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); } catch { return; }
    const cs = getComputedStyle(im);
    if (c.className) cv.className = c.className;
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = IMG_CSS.map((k2) => `${k2}:${cs.getPropertyValue(k2)}`).join(';');
    c.replaceWith(cv);
  });
}

function face(s, g, i, bw) {
  if (s.face) {
    const fr = s.face.getBoundingClientRect();
    const c = cloneClean(s.face);
    freezeImgs(s.face, c);
    let f = c;
    if (s.faceWrap) { f = document.createElement('div'); f.className = s.faceWrap; f.append(c); Object.assign(c.style, { width: '100%', height: '100%', visibility: 'visible' }); }
    Object.assign(f.style, {
      position: 'absolute', left: `${fr.left - g.r.left - bw}px`, top: `${fr.top - g.r.top - (i ? g.top : bw)}px`,
      width: `${fr.width}px`, height: `${fr.height}px`, minHeight: '0', margin: '0', visibility: 'visible', pointerEvents: 'none',
    });
    return f;
  }
  if (!s.label) return null;
  const f = document.createElement('div');
  f.textContent = s.label;
  f.style.cssText = `position:absolute;left:0;right:0;top:${i ? bw - g.top : 0}px;height:${g.r.height - 2 * bw}px;display:flex;align-items:center;justify-content:center;`
    + `font:800 11px 'Orbitron',sans-serif;letter-spacing:.22em;color:${s.color || '#fff'};white-space:nowrap;`;
  return f;
}

// The halves, the split line and the flash, appended to `layer` (later = on top).
function pieces(layer, s, g, lk, { line, flash }) {
  const div = (css) => {
    const d = document.createElement('div');
    d.setAttribute('aria-hidden', 'true');
    d.style.cssText = `position:fixed;pointer-events:none;box-sizing:border-box;margin:0;${css}`;
    layer.append(d);
    return d;
  };
  const half = (i) => {
    // Placed on the pill from the start, so a wait before the run (a start that
    // primes the voice first) shows the pill whole, not a half somewhere else.
    const rr = `${i ? 'border-bottom-left-radius' : 'border-top-left-radius'}:${lk.radius}px;${i ? 'border-bottom-right-radius' : 'border-top-right-radius'}:${lk.radius}px;`;
    const el = div(`overflow:hidden;background:${lk.bg};border:${lk.bw}px solid ${lk.bc};${i ? 'border-top:0;' : 'border-bottom:0;'}`
      + `top:${i ? g.cy : g.r.top}px;left:${g.r.left}px;width:${g.r.width}px;height:${i ? g.bot : g.top}px;${rr}`);
    const f = face(s, g, i, lk.bw);
    if (f) el.append(f);
    return { el, face: f };
  };
  const top = half(0), bot = half(1);
  const ln = line ? div(`top:${g.cy - 1}px;left:${g.r.left + 8}px;width:${Math.max(0, g.r.width - 16)}px;height:2px;background:#fff;box-shadow:${GLOW_GOLD};opacity:0;`) : null;
  const fl = flash ? div(g.gap ? `top:0;left:0;right:0;bottom:${g.gap};background:#fff;opacity:0;` : 'inset:0;background:#fff;opacity:0;') : null;
  const dims = [];
  return { top, bot, line: ln, flash: fl, dims, remove: () => [top.el, bot.el, ln, fl, ...dims].forEach((e) => e?.remove()) };
}

const px = (v) => `${Math.round(v * 100) / 100}px`;
const inset = (g, b) => `inset(${px(b.t)} ${px(g.W - b.r)} ${px(g.H - b.b)} ${px(b.l)})`;
// The page copy with a hole the shape of the panel (even-odd: outer box, then the hole).
const hole = (g, b) => `polygon(evenodd, 0px 0px, ${px(g.W)} 0px, ${px(g.W)} ${px(g.H)}, 0px ${px(g.H)}, 0px 0px, ${px(b.l)} ${px(b.t)}, ${px(b.l)} ${px(b.b)}, ${px(b.r)} ${px(b.b)}, ${px(b.r)} ${px(b.t)}, ${px(b.l)} ${px(b.t)})`;
const lineBox = (g) => ({ t: g.cy, b: g.cy, l: g.r.left, r: g.r.right });
// Where the panel ends up: the whole screen, or the card (g.box, measured as it opens).
const fullBox = (g) => g.box || { t: 0, b: g.H, l: 0, r: g.W };

// One run. `panel` is clipped to the panel (a modal, or a copy of a screen that
// is closing); `cover` is a copy of the page with the panel cut out of it (a
// screen opening beneath). `screen` hides the bars once the screen is open.
function play(p, g, lk, mode, { panel, cover, screen }) {
  const c = cues(mode);
  const { T } = c;
  const o = (ms) => Math.min(1, ms / T);
  const rev = mode === 'close';
  const end = c.line + c.brk + c.travel;
  const { r, W, H } = g;
  const rad = (v, i) => (i ? { borderBottomLeftRadius: px(v), borderBottomRightRadius: px(v) } : { borderTopLeftRadius: px(v), borderTopRightRadius: px(v) });
  const st = {
    top0: { top: px(r.top), left: px(r.left), width: px(r.width), height: px(g.top), ...rad(lk.radius, 0) },
    topB: { top: px(r.top - 3), left: px(r.left), width: px(r.width), height: px(g.top), ...rad(lk.radius, 0) },
    top1: g.card ? { top: px(g.box.t), left: px(g.box.l), width: px(g.box.r - g.box.l), height: px(g.bt), ...rad(CARD_R, 0) } : { top: '0px', left: '0px', width: px(W), height: px(g.bt), ...rad(0, 0) },
    bot0: { top: px(g.cy), left: px(r.left), width: px(r.width), height: px(g.bot), ...rad(lk.radius, 1) },
    botB: { top: px(g.cy + 3), left: px(r.left), width: px(r.width), height: px(g.bot), ...rad(lk.radius, 1) },
    bot1: g.card ? { top: px(g.box.b - g.bb), left: px(g.box.l), width: px(g.box.r - g.box.l), height: px(g.bb), ...rad(CARD_R, 1) } : { top: px(H - g.bb), left: '0px', width: px(W), height: px(g.bb), ...rad(0, 1) },
  };
  // a: at the pill, b: broken apart, z: at the edges.
  const track = (a, b, z) => (rev
    ? [{ ...z, offset: 0, easing: SHUTTER }, { ...b, offset: o(c.travel) }, { ...a, offset: 1 }]
    : [{ ...a, offset: 0 }, { ...a, offset: o(c.line) }, { ...b, offset: o(c.line + c.brk), easing: SHUTTER }, { ...z, offset: o(end) }, { ...z, offset: 1 }]);
  const opts = { duration: T, fill: 'both', easing: 'linear' };
  const anims = [
    p.top.el.animate(track(st.top0, st.topB, st.top1), opts),
    p.bot.el.animate(track(st.bot0, st.botB, st.bot1), opts),
    ...[p.top.face, p.bot.face].filter(Boolean).map((f) => f.animate(track({ opacity: 1 }, { opacity: 1 }, { opacity: 0 }), opts)),
  ];
  const lb = lineBox(g), fb = fullBox(g);
  if (panel) anims.push(panel.animate(track({ clipPath: inset(g, lb) }, { clipPath: inset(g, lb) }, { clipPath: inset(g, fb) }), opts));
  if (cover) anims.push(cover.animate(track({ clipPath: hole(g, lb) }, { clipPath: hole(g, lb) }, { clipPath: hole(g, fb) }), opts));
  if (p.line && !rev) {
    anims.push(p.line.animate([{ transform: 'scaleX(0)', opacity: 1, offset: 0 }, { transform: 'scaleX(1)', opacity: 1, offset: o(c.line) },
      { transform: 'scaleX(1)', opacity: 1, offset: o(c.line + c.brk * 0.8) }, { transform: 'scaleX(1)', opacity: 0, offset: o(c.line + c.brk) }, { opacity: 0, offset: 1 }], opts));
  }
  if (p.flash && !rev) anims.push(p.flash.animate([{ opacity: 0, offset: 0 }, { opacity: 0, offset: o(end) }, { opacity: 0.85, offset: o(end + 50) }, { opacity: 0, offset: 1 }], opts));
  // The dim (owner, 2026-12-12): the page around the panel goes dark for the
  // whole run (in over 80 ms, then steady), under the halves and the flash and
  // never over the panel (it has the panel's hole); gone when the run ends.
  // (A card keeps its own steady dim under it instead: the run adds none.)
  const dim = document.createElement('div');
  dim.setAttribute('aria-hidden', 'true');
  dim.style.cssText = `position:fixed;inset:0;pointer-events:none;background:${g.card ? 'transparent' : DIM};opacity:0;`;
  p.top.el.parentNode?.insertBefore(dim, p.top.el);
  p.dims.push(dim);
  anims.push(dim.animate(track({ clipPath: hole(g, lb) }, { clipPath: hole(g, lb) }, { clipPath: hole(g, fb) }), opts),
    dim.animate([{ opacity: 0, offset: 0 }, { opacity: 1, offset: o(80) }, { opacity: 1, offset: 1 }], { duration: T, fill: 'both' }));
  // The cut edges: a white glowing line on the edge of each half that faced
  // the other, travelling with it. Opening: it shows as the halves break
  // apart with the gold fringe, the gold fades, the white stays until the run
  // ends (under the flash's peak). Closing: white while the halves travel
  // back, gone as they rejoin. Made for this run and removed after it.
  const edge = (i) => {
    const e = document.createElement('div');
    e.setAttribute('aria-hidden', 'true');
    e.style.cssText = `position:fixed;height:2px;pointer-events:none;background:#fff;box-shadow:${GLOW_WHITE};opacity:0;`;
    const fringe = document.createElement('div');
    fringe.style.cssText = `position:absolute;inset:0;box-shadow:0 0 14px 4px rgba(242,190,69,0.6);opacity:0;`;
    e.append(fringe);
    const above = p.line || p.flash;
    if (above) above.parentNode?.insertBefore(e, above); else p.top.el.parentNode?.append(e);
    p.dims.push(e);
    const box = (top, s2) => ({ top: px(top - (i ? 0 : 2)), left: s2.left, width: s2.width });
    const [a, b, z] = i ? [st.bot0, st.botB, st.bot1] : [st.top0, st.topB, st.top1];
    const at = (s2, h) => box(parseFloat(s2.top) + (i ? 0 : h), s2);
    anims.push(e.animate(track(at(a, g.top), at(b, g.top), at(z, g.bt)), opts));
    const hold = p.flash ? o(end + 45) : o(c.line + c.brk + c.travel * 0.85);
    anims.push(e.animate(rev
      ? [{ opacity: 1, offset: 0 }, { opacity: 1, offset: o(c.travel) }, { opacity: 0, offset: 1 }]
      : [{ opacity: 0, offset: 0 }, { opacity: 0, offset: o(c.line) }, { opacity: 1, offset: Math.min(hold, o(c.line + 30)) }, { opacity: 1, offset: hold }, { opacity: 0, offset: p.flash ? o(end + 50) : 1 }, { opacity: 0, offset: 1 }], { duration: T, fill: 'both' }));
    if (!rev) anims.push(fringe.animate([{ opacity: 0, offset: 0 }, { opacity: 0, offset: o(c.line) }, { opacity: 1, offset: o(c.line + 30) }, { opacity: 1, offset: o(c.line + c.brk) }, { opacity: 0, offset: o(c.line + c.brk + 120) }, { opacity: 0, offset: 1 }], { duration: T, fill: 'both' }));
    return e;
  };
  const edges = [edge(0), edge(1)];
  if (screen && !rev) {
    // The screen has its own header: the bars go under the flash's peak, or fade as they arrive.
    const bars = p.flash ? [{ opacity: 1, offset: 0 }, { opacity: 1, offset: o(end + 45) }, { opacity: 0, offset: o(end + 50) }, { opacity: 0, offset: 1 }]
      : [{ opacity: 1, offset: 0 }, { opacity: 1, offset: o(c.line + c.brk + c.travel * 0.7) }, { opacity: 0, offset: 1 }];
    anims.push(p.top.el.animate(bars, { duration: T, fill: 'both' }), p.bot.el.animate(bars, { duration: T, fill: 'both' }));
  }
  const off = () => [dim, ...edges].forEach((e) => { e.remove(); const i = p.dims.indexOf(e); if (i >= 0) p.dims.splice(i, 1); });
  return Promise.all(anims.map((a) => a.finished.catch(() => {}))).then(() => { off(); return anims; });
}

// ── The modal ───────────────────────────────────────────────────────────────
const CapsuleCtx = createContext(null);
// close() of the capsule around this component (null outside one).
export const useCapsuleClose = () => useContext(CapsuleCtx);

// Keeps what was tapped: open(event | element | origin spec) shows the panel.
//   const cap = useOpenCapsule();
//   <button onClick={cap.open}>…</button>
//   {cap.isOpen && <OpenCapsule {...cap.props}>…</OpenCapsule>}
export function useOpenCapsule() {
  const [origin, setOrigin] = useState(null);
  const open = (o) => setOrigin(o?.currentTarget || o);
  return { isOpen: !!origin, open, origin, props: { origin, onClosed: () => setOrigin(null) } };
}

export default function OpenCapsule({ origin, onClosed, quiet = false, flash = !quiet, label, guide, z = OVERLAY_Z - 1, panelStyle, card = false, bottomGap = null, children }) {
  const [still] = useState(reducedMotion);
  const [s] = useState(() => (typeof window === 'undefined' ? null : spec(origin)));
  const [g] = useState(() => (s ? { ...geom(s.rect, card ? CARD_BAR : 0), card, ...(card && bottomGap ? { gap: bottomGap } : {}) } : null));
  const panelRef = useRef(null);
  const cardRef = useRef(null);
  const dimRef = useRef(null);
  const layerRef = useRef(null);
  const busy = useRef(false);
  const run = useRef(null);
  const moving = !still && !!g;
  const focusIn = () => {
    const el = panelRef.current;
    (el?.querySelector('[data-capsule-focus]') || el)?.focus?.({ preventScroll: true });
  };
  const close = () => {
    if (busy.current) return;
    if (!moving || !run.current) { onClosed?.(); return; }
    busy.current = true;
    if (card && panelRef.current) panelRef.current.style.clipPath = inset(g, fullBox(g));
    dimRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CAPSULE_MS.close, fill: 'forwards' });
    play(run.current.p, g, run.current.lk, 'close', { panel: panelRef.current }).then(() => onClosed?.());
  };
  const closeRef = useRef(close);
  closeRef.current = close;
  useLayoutEffect(() => {
    if (card && g && cardRef.current) {
      // The card's own place, measured before the run: the halves stop at its edges.
      const b = cardRef.current.getBoundingClientRect();
      g.box = { t: b.top, b: b.bottom, l: b.left, r: b.right };
    }
    if (moving) {
      const lk = look(s, g);
      const p = pieces(layerRef.current, s, g, lk, { line: true, flash });
      run.current = { p, lk };
      busy.current = true;
      play(p, g, lk, quiet ? 'quiet' : 'open', { panel: panelRef.current }).then((anims) => {
        // Open: no clip left on the panel (a clip would cut off what blurs the page behind).
        anims.forEach((a) => { if (a.effect?.target === panelRef.current) a.cancel(); });
        if (panelRef.current) panelRef.current.style.clipPath = 'none';
        busy.current = false;
        focusIn();
      });
    } else focusIn();
    if (s?.hide) s.hide.style.visibility = 'hidden';
    const key = (e) => { if (e.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      run.current?.p.remove();
      if (s?.hide) { s.hide.style.visibility = ''; s.hide.focus?.({ preventScroll: true }); }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (typeof document === 'undefined') return null;
  if (card) {
    const body = typeof children === 'function' ? children({ close }) : children;
    const dock = bottomGap ? { maxHeight: `calc(100dvh - ${bottomGap} - ${DOCK_TOP + DOCK_GAP}px)`, pointerEvents: 'auto' } : null;
    return createPortal(
      <CapsuleCtx.Provider value={close}>
        {bottomGap
          ? <div ref={dimRef} aria-hidden="true" className="oc-card-dim" onClick={close} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: bottomGap, zIndex: z, background: DIM }}/>
          : <div ref={dimRef} aria-hidden="true" className="oc-card-dim" style={{ position: 'fixed', inset: 0, zIndex: z, background: DIM, pointerEvents: 'none' }}/>}
        <div ref={panelRef} data-capsule="card" onClick={(e) => { if (e.target === e.currentTarget) close(); }} style={bottomGap ? {
          position: 'fixed', inset: 0, zIndex: z, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', boxSizing: 'border-box', pointerEvents: 'none',
          padding: `${DOCK_TOP}px 16px calc(${bottomGap} + ${DOCK_GAP}px)`, clipPath: moving ? inset(g, lineBox(g)) : undefined,
        } : {
          position: 'fixed', inset: 0, zIndex: z, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, boxSizing: 'border-box',
          clipPath: moving ? inset(g, lineBox(g)) : undefined,
        }}>
          <style dangerouslySetInnerHTML={{ __html: '@keyframes ocDimIn{from{opacity:0}to{opacity:1}}.oc-card-dim{animation:ocDimIn .08s linear both}@media (prefers-reduced-motion: reduce){.oc-card-dim{animation:none}}' }}/>
          <div ref={cardRef} role="dialog" aria-modal="true" aria-label={label} data-guide={guide} tabIndex={-1} style={{
            width: `min(${CARD_W}px, 100%)`, maxHeight: `${Math.round(CARD_MAX_VH * 100)}vh`, display: 'flex', flexDirection: 'column', boxSizing: 'border-box', outline: 'none',
            background: '#07020f', borderRadius: CARD_R, border: '1px solid rgba(242,190,69,0.45)', boxShadow: '0 20px 50px rgba(0,0,0,0.55)',
            paddingTop: g ? g.bt : 0, paddingBottom: g ? g.bb : 0, overflow: 'hidden', ...dock, ...panelStyle,
          }}>
            {body}
          </div>
        </div>
        <div ref={layerRef} aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: z, pointerEvents: 'none' }}/>
      </CapsuleCtx.Provider>,
      document.body,
    );
  }
  return createPortal(
    <CapsuleCtx.Provider value={close}>
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label={label} data-guide={guide} data-capsule={quiet ? 'quiet' : 'open'} tabIndex={-1} style={{
        position: 'fixed', inset: 0, zIndex: z, display: 'flex', flexDirection: 'column', boxSizing: 'border-box', outline: 'none',
        background: '#07020f', paddingTop: g ? g.bt : 0, paddingBottom: g ? g.bb : 0,
        clipPath: moving ? inset(g, lineBox(g)) : undefined, ...panelStyle,
      }}>
        {typeof children === 'function' ? children({ close }) : children}
      </div>
      <div ref={layerRef} aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: z, pointerEvents: 'none' }}/>
    </CapsuleCtx.Provider>,
    document.body,
  );
}

// ── Screens ─────────────────────────────────────────────────────────────────
const pending = {}; // key -> { back } while a screen opened by the capsule is out
let stash = null; // a still copy of that screen, made as it goes
let running = false;
const wait = (ms) => new Promise((res) => { setTimeout(res, ms); });
const appRoot = () => document.getElementById('root') || document.body.firstElementChild;

// A still copy of the whole app (its scroll kept, its animations stopped), in a
// fixed box where the app is. `hide` is left out of the copy.
function snapshot(hide) {
  const root = appRoot();
  const rr = root.getBoundingClientRect();
  const orig = root.querySelectorAll('*');
  const scrolls = [];
  orig.forEach((n, i) => { if (n.scrollTop || n.scrollLeft) scrolls.push([i, n.scrollTop, n.scrollLeft]); });
  hide?.setAttribute('data-capsule-hide', '');
  const c = root.cloneNode(true);
  hide?.removeAttribute('data-capsule-hide');
  freezeImgs(root, c);
  const all = c.querySelectorAll('*');
  all.forEach((n) => { n.removeAttribute('data-guide'); n.removeAttribute('data-testid'); if (n.id) n.removeAttribute('id'); });
  const h = c.querySelector('[data-capsule-hide]');
  if (h) h.style.visibility = 'hidden';
  Object.assign(c.style, { width: '100%', height: '100%' });
  const box = document.createElement('div');
  box.className = 'cap-snap';
  box.setAttribute('inert', '');
  box.style.cssText = `position:fixed;left:${rr.left}px;top:${rr.top}px;width:${rr.width}px;height:${rr.height}px;overflow:hidden;background:#07020f;`;
  box.append(c);
  return { box, restore: () => scrolls.forEach(([i, t, l]) => { if (all[i]) { all[i].scrollTop = t; all[i].scrollLeft = l; } }) };
}

function overlay(key) {
  const root = document.createElement('div');
  root.setAttribute('data-capsule-overlay', key);
  root.setAttribute('aria-hidden', 'true');
  root.style.cssText = `position:fixed;inset:0;z-index:${OVERLAY_Z + 5};overflow:hidden;pointer-events:auto;touch-action:none;-webkit-tap-highlight-color:transparent;`;
  const css = document.createElement('style');
  css.textContent = '.cap-snap *, .cap-snap *::before, .cap-snap *::after { animation: none !important; transition: none !important; }';
  root.append(css);
  return root;
}

const gone = (el, cap) => new Promise((res) => {
  const t0 = performance.now();
  const tick = () => { if (!el?.isConnected || performance.now() - t0 > cap) res(); else requestAnimationFrame(tick); };
  tick();
});

// Opens a screen with the capsule. `go` navigates; `ready` (a lazy screen's
// chunk) is waited for first, never more than 1.5 s. `now` calls go() at the
// tap itself, in the same task (a start that primes the coach's voice needs the
// tap's gesture): the copy is up first, so the change is under it. With no
// `back` nothing closes back (a screen that ends elsewhere). Returns false when it
// did not run (one at a time, or no origin), after calling go() itself.
export function openScreen({ key, origin, go, ready, quiet = false, back, now = false }) {
  if (typeof document === 'undefined') return false;
  const s = running || reducedMotion() ? null : spec(origin);
  if (!s) { if (!running) go(); return false; }
  running = true;
  const g = geom(s.rect, SCREEN_BAR);
  const lk = look(s, g);
  const root = overlay(key);
  const snap = snapshot(s.hide);
  snap.box.style.clipPath = hole(g, lineBox(g));
  root.append(snap.box);
  const p = pieces(root, s, g, lk, { line: true, flash: !quiet });
  document.body.append(root);
  snap.restore();
  if (back) pending[key] = { back };
  const finish = () => { root.remove(); running = false; };
  if (now) {
    try { go(); } catch (e) { finish(); throw e; }
    // A start may await the voice priming (up to 3 s) before it navigates: the
    // still copy holds the page as it is meanwhile.
    gone(s.face || s.hide, 4000).then(() => play(p, g, lk, quiet ? 'quiet' : 'open', { cover: snap.box, screen: true })).then(finish, finish);
    return true;
  }
  Promise.race([Promise.resolve(typeof ready === 'function' ? ready() : null).catch(() => {}), wait(1500)])
    .then(() => { startTransition(() => { go(); }); return gone(s.face || s.hide, 1200); })
    .then(() => play(p, g, lk, quiet ? 'quiet' : 'open', { cover: snap.box, screen: true }))
    .then(finish, finish);
  return true;
}

// A big START into a timer (switch simplify.capsule): `start` runs at the tap
// as before, and the timer is revealed as a quiet capsule (0.5 s, no flash,
// open only). One at a time: a second tap while it runs does nothing. Off,
// or reduced motion: start() alone, exactly as before.
export function capsuleStart(e, start, key = 'start') {
  if (!capsuleOn()) return start();
  openScreen({ key, origin: e?.currentTarget, go: start, quiet: true, now: true });
  return undefined;
}

// In a screen openScreen() opens: as it goes, a still copy of it is kept for
// the close (React runs this before it takes the screen's DOM away).
export function useCapsuleSource(key) {
  useLayoutEffect(() => () => {
    if (!pending[key] || running || reducedMotion()) return;
    stash = { key, snap: snapshot(null) };
    setTimeout(() => { stash = null; }, 0);
  }, [key]);
}

// On Home: the screen that just went back closes into what opened it.
export function useCapsuleReturn() {
  useLayoutEffect(() => {
    const st = stash;
    stash = null;
    if (!st) { Object.keys(pending).forEach((k) => { delete pending[k]; }); return; }
    const pd = pending[st.key];
    delete pending[st.key];
    let s = null;
    try { s = spec(pd?.back?.()); } catch { s = null; }
    const root = overlay(st.key);
    root.append(st.snap.box);
    document.body.append(root);
    st.snap.restore();
    if (!s) {
      root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'both' }).finished.catch(() => {}).then(() => root.remove());
      return;
    }
    running = true;
    const g = geom(s.rect, SCREEN_BAR);
    const lk = look(s, g);
    const p = pieces(root, s, g, lk, { line: false, flash: false });
    if (s.hide) s.hide.style.visibility = 'hidden';
    const finish = () => { if (s.hide) s.hide.style.visibility = ''; root.remove(); running = false; };
    play(p, g, lk, 'close', { panel: st.snap.box }).then(finish, finish);
  }, []);
}
