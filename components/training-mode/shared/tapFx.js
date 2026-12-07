// Tap transitions (owner, 2026-12-07, from the "Hub Transitions" bench).
// The owner tuned four looks on the bench page and asked for all four in the
// app; the numbers below are the bench's saved settings as they stood then.
//
//   fit    Fit Mode rows (and today's mission card on the Fit hub)
//   fight  Fight Mode rows and the two skill tiles
//   top    today's card on Home
//          -> glow and hold: the rest of the screen dims, the card gets a
//             blurred halo in colour A, a bright flash a quarter of the way in,
//             and a hard edge in colour B; after `hold` ms the screen opens.
//   arcade the Training Arcade card on Home and the concept cards
//          -> a short glow on the card, then the whole screen pixelates into
//             a two-colour palette (dark to pixel colour) with scanlines, then
//             a white flash that fades as the next screen appears.
//
// The Home FIT MODE / FIGHT MODE cards keep their own flash (HomeModePicker).
//
// Use: onClick={tapFx.wrap('fit', handler)} on the element that should glow,
// or tapFx.wrap('top', handler, '[data-guide="home-continue"]') to glow a
// parent (the closest match of the selector). One transition runs at a time;
// a second tap while one runs is ignored. With reduced motion the handler runs
// at once.

export const TAP_FX = {
  fit: { a: '#c4166d', b: '#ffda24', size: 9, rise: 195, hold: 500, dim: 60, pop: 60 },
  fight: { a: '#0000ff', b: '#ffea00', size: 14, rise: 300, hold: 500, dim: 60, pop: 60 },
  top: { a: '#ffffff', b: '#d9c125', size: 14, rise: 405, hold: 500, dim: 90, pop: 38 },
  arcade: { a: '#ffd24a', b: '#ffffff', size: 24, glow: 180, block: 13, pix: 620, flash: 100, pixc: '#ffdd78', dark: '#4d088a', flashColor: '#ffffff', scan: true },
};

const NS = 'http://www.w3.org/2000/svg';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 2.2);
const easeIn = (t) => Math.pow(clamp(t, 0, 1), 1.8);
const reducedMotion = () => { try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const hasDom = () => typeof window !== 'undefined' && typeof document !== 'undefined' && !!document.body;
const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, String(v)); return e; };
const hex = (h) => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255); };

let busy = false;
export const tapFxBusy = () => busy;

// A full-screen layer above everything (the app's sheets sit at 900-1000).
function layer() {
  const d = document.createElement('div');
  d.setAttribute('aria-hidden', 'true');
  d.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none;';
  document.body.appendChild(d);
  return d;
}

// One frame of the glow on a card: `level` 0..1 is the rise, `t01` the way
// through the hold (for the flash), `dimOn` darkens the rest of the screen.
function drawGlow(svg, r, cfg, level, t01, dimOn) {
  svg.textContent = '';
  const W = window.innerWidth, H = window.innerHeight, rx = Math.min(r.rx, r.h / 2, r.w / 2);
  const rect = (attrs) => mk('rect', { x: r.x, y: r.y, width: r.w, height: r.h, rx, ...attrs });
  const dim = dimOn ? ((cfg.dim || 0) / 100) * level * 0.8 : 0;
  if (dim > 0) {
    // the screen with the card cut out (even-odd), rounded like the card
    const { x, y, w, h } = r, k = rx;
    const card = `M${x + k} ${y}H${x + w - k}A${k} ${k} 0 0 1 ${x + w} ${y + k}V${y + h - k}A${k} ${k} 0 0 1 ${x + w - k} ${y + h}H${x + k}A${k} ${k} 0 0 1 ${x} ${y + h - k}V${y + k}A${k} ${k} 0 0 1 ${x + k} ${y}Z`;
    svg.append(mk('path', { d: `M0 0H${W}V${H}H0Z ${card}`, fill: '#000', 'fill-opacity': dim, 'fill-rule': 'evenodd' }));
  }
  const pop = (cfg.pop || 0) / 100;
  const curve = t01 < 0.25 ? t01 / 0.25 : 1 - 0.92 * ((t01 - 0.25) / 0.75);
  if (pop > 0) svg.append(rect({ fill: '#ffffff', 'fill-opacity': clamp(0.5 * pop * curve, 0, 1), stroke: 'none', style: 'mix-blend-mode:screen' }));
  const halo = rect({ fill: 'none', stroke: cfg.a, 'stroke-width': cfg.size * 0.7, 'stroke-opacity': 0.95 * level, 'stroke-linejoin': 'round', style: `filter:blur(${cfg.size * 0.55}px);mix-blend-mode:screen` });
  svg.append(rect({ fill: cfg.a, 'fill-opacity': 0.14 * level, stroke: 'none' }), halo, rect({ fill: 'none', stroke: cfg.b, 'stroke-width': 2.5, 'stroke-opacity': level, 'stroke-linejoin': 'round' }));
}

function boxOf(el) {
  const b = el.getBoundingClientRect();
  let rx = 14;
  try { rx = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 14; } catch { /* keep 14 */ }
  return { x: b.left, y: b.top, w: b.width, h: b.height, rx };
}

function glowHold(kind, el, go) {
  const cfg = TAP_FX[kind];
  const r = boxOf(el);
  const host = layer();
  const svg = mk('svg', { width: '100%', height: '100%', style: 'position:absolute;inset:0;overflow:visible' });
  host.appendChild(svg);
  const t0 = performance.now();
  const step = (now) => {
    const t = now - t0;
    drawGlow(svg, r, cfg, ease(t / cfg.rise), clamp(t / cfg.hold, 0, 1), true);
    if (t < cfg.hold) { requestAnimationFrame(step); return; }
    busy = false;
    try { go(); } finally { requestAnimationFrame(() => host.remove()); }
  };
  requestAnimationFrame(step);
}

// The pixelate: an SVG filter on the app's root, its block size grown frame by
// frame, then a two-colour tint mixed in (the bench's dark-to-pixel palette).
function pixFilter(cfg) {
  const svg = mk('svg', { width: 0, height: 0, style: 'position:absolute;width:0;height:0' });
  const f = mk('filter', { id: 'tmfx-pix', x: 0, y: 0, width: '100%', height: '100%', 'color-interpolation-filters': 'sRGB' });
  const flood = mk('feFlood', { x: 0, y: 0, width: 1, height: 1, 'flood-color': '#fff' });
  const comp = mk('feComposite', { width: 1, height: 1 });
  const tile = mk('feTile', { result: 'grid' });
  const pick = mk('feComposite', { in: 'SourceGraphic', in2: 'grid', operator: 'in' });
  const grow = mk('feMorphology', { operator: 'dilate', radius: 0, result: 'px' });
  // luminance x1.25, then onto the palette (dark at 0, pixel colour at 1)
  const gray = mk('feColorMatrix', { in: 'px', type: 'matrix', values: '0.374 0.734 0.143 0 0  0.374 0.734 0.143 0 0  0.374 0.734 0.143 0 0  0 0 0 1 0' });
  const D = hex(cfg.dark), Y = hex(cfg.pixc);
  const table = (i) => Array.from({ length: 9 }, (_, s) => (D[i] + (Y[i] - D[i]) * Math.pow(s / 8, 0.85)).toFixed(3)).join(' ');
  const map = mk('feComponentTransfer', { result: 'tint' });
  map.append(mk('feFuncR', { type: 'table', tableValues: table(0) }), mk('feFuncG', { type: 'table', tableValues: table(1) }), mk('feFuncB', { type: 'table', tableValues: table(2) }));
  const mix = mk('feComposite', { in: 'px', in2: 'tint', operator: 'arithmetic', k1: 0, k2: 1, k3: 0, k4: 0 });
  f.append(flood, comp, tile, pick, grow, gray, map, mix);
  svg.append(f);
  const set = (p) => {
    const bs = Math.max(1, Math.round(1 + (cfg.block - 1) * ease(p)));
    const half = Math.floor(bs / 2);
    flood.setAttribute('x', half); flood.setAttribute('y', half);
    comp.setAttribute('width', bs); comp.setAttribute('height', bs);
    grow.setAttribute('radius', bs > 1 ? half : 0);
    const tint = clamp(Math.pow(p, 1.05) * 1.1, 0, 1);
    mix.setAttribute('k2', (1 - tint).toFixed(3)); mix.setAttribute('k3', tint.toFixed(3));
  };
  set(0);
  return { svg, set };
}

function arcade(el, go) {
  const cfg = TAP_FX.arcade;
  const r = boxOf(el);
  const root = document.getElementById('root') || document.body.firstElementChild;
  const host = layer();
  const glowSvg = mk('svg', { width: '100%', height: '100%', style: 'position:absolute;inset:0;overflow:visible' });
  const scan = document.createElement('div');
  scan.style.cssText = 'position:absolute;inset:0;opacity:0;background:repeating-linear-gradient(0deg,rgba(0,0,0,.18) 0 1px,transparent 1px 3px);';
  const flash = document.createElement('div');
  flash.style.cssText = `position:absolute;inset:0;opacity:0;background:${cfg.flashColor};`;
  const { svg: filt, set } = pixFilter(cfg);
  host.append(filt, glowSvg, scan, flash);
  const prevFilter = root ? root.style.filter : '';
  const gEnd = cfg.glow, pEnd = gEnd + cfg.pix, fEnd = pEnd + cfg.flash;
  let opened = false;
  const open = () => {
    if (opened) return; opened = true;
    if (root) root.style.filter = prevFilter;
    scan.style.opacity = '0';
    flash.style.opacity = '1';
    busy = false;
    go();
  };
  const t0 = performance.now();
  const step = (now) => {
    const t = now - t0;
    if (t < gEnd) drawGlow(glowSvg, r, { ...cfg, dim: 0, pop: 0 }, ease(t / gEnd), t / gEnd, false);
    else if (t < pEnd) {
      glowSvg.textContent = '';
      set(clamp((t - gEnd) / Math.max(1, cfg.pix), 0, 1));
      if (root) root.style.filter = 'url(#tmfx-pix)';
      if (cfg.scan) scan.style.opacity = '1';
    } else if (t < fEnd) {
      open();
      flash.style.opacity = String(1 - easeIn((t - pEnd) / Math.max(1, cfg.flash)));
    } else { open(); host.remove(); return; }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function tapFx(kind, el, go) {
  if (busy) return;
  if (!hasDom() || !el || !TAP_FX[kind] || reducedMotion()) { go(); return; }
  busy = true;
  try {
    if (kind === 'arcade') arcade(el, go);
    else glowHold(kind, el, go);
  } catch {
    busy = false;
    go();
  }
}

// An onClick that plays the transition on the tapped element (or its closest
// `selector` match), then calls the handler with the original event.
tapFx.wrap = (kind, handler, selector) => (e) => {
  if (!handler) return;
  const t = e?.currentTarget;
  const el = selector && t?.closest ? (t.closest(selector) || t) : t;
  e?.persist?.();
  tapFx(kind, el, () => handler(e));
};

