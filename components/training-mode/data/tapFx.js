// The tap effects inside Fit Mode, Fight Mode and on Home (the owner, 2026-12-07,
// "BUILD IT" on the hub-fx2 mock-up): the pure part, the settings and the
// timeline maths. The hook and the overlay that draw them are shared/TapFx.jsx.
//
// Four kinds, each the owner's last saved values (tapFxSettings.json, a frozen
// copy of the mock-up's setup2 v536):
//   fit    Fit Mode's rows (today's mission, Build Workout, Programs, Coach's Tapes, Cardio)
//   fight  Fight Mode's rows (the ladder, Practice, Conditioning)
//   top    Home's today's card
//          each: GLOW 0..rise, HOLD rise..hold, ARRIVE (the next screen) at hold
//   arcade Home's Training Arcade banner and the concept cards in Fit and Fight:
//          GLOW, PIXELATE, FLASH, ARRIVE at their sum
// Behind the `tapFx` switch (data/retentionFlags). Off, every one of these taps
// opens its screen at once, exactly as before.
//
// Units: the mock-up stage is a 390 x 844 CSS phone (its canvas is a 2x render).
// Glow sizes are CSS pixels as they are; the pixel block is a share of the
// screen width (block / 390), so it looks the same at 360, 390 and 430 wide.
import SETTINGS from './tapFxSettings.json';
import { retentionOn } from './retentionFlags';

export const TAP_FX = SETTINGS;
export const TAP_FX_KINDS = ['fit', 'fight', 'top', 'arcade'];
// The mock-up's phone width, the unit its sizes were set in.
export const MOCK_W = 390;
// Reduced motion: no glow animation and no mosaic, open after this long (the
// Home hub's own reduced-motion delay, shared/HomeModePicker).
export const REDUCED_MS = 150;

// On for everyone (the owner, 2026-12-08). Read once per mount (a useState
// initialiser), like every switch. `tm_tapfx_off` = '1' holds it off: the test
// scripts set it so a tap opens a screen at once (the smoke test, the guide
// demos); nothing in the app writes it.
const heldOffForTests = () => { try { return localStorage.getItem('tm_tapfx_off') === '1'; } catch { return false; } };
export const tapFxOn = () => retentionOn('tapFx') && !heldOffForTests();

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// The mock-up's curves.
export const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 2.2);
export const easeIn = (t) => Math.pow(clamp(t, 0, 1), 1.8);

// The cue sheet: [{ name, t, end }] in ms, as the mock-up's events(kind).
export function timeline(kind, cfg = TAP_FX[kind]) {
  if (kind === 'arcade') {
    const g = cfg.glow, p = cfg.pix, f = cfg.flash;
    return [
      { name: 'TAP', t: 0, end: 0 }, { name: 'GLOW', t: 0, end: g }, { name: 'PIXELATE', t: g, end: g + p },
      { name: 'FLASH', t: g + p, end: g + p + f }, { name: 'ARRIVE', t: g + p + f, end: g + p + f },
    ];
  }
  return [{ name: 'TAP', t: 0, end: 0 }, { name: 'GLOW', t: 0, end: cfg.rise }, { name: 'HOLD', t: cfg.rise, end: cfg.hold }, { name: 'ARRIVE', t: cfg.hold, end: cfg.hold }];
}
// When the next screen is in place (the total).
export const arriveAt = (kind, cfg = TAP_FX[kind]) => timeline(kind, cfg).find((e) => e.name === 'ARRIVE').t;
// When the original handler runs. A row's at ARRIVE. The Arcade's at the FLASH,
// behind the full-strength flash, so the next screen is already underneath as
// the flash fades and is fully in view at ARRIVE (the mock-up shows its
// destination at the flash's start the same way).
export const navAt = (kind, cfg = TAP_FX[kind]) => (kind === 'arcade' ? cfg.glow + cfg.pix : arriveAt(kind, cfg));

// The phase at t ms, for the data-tapfx attribute: glow | hold | pixelate | flash.
export function phaseAt(kind, t, cfg = TAP_FX[kind]) {
  const ev = timeline(kind, cfg);
  const cur = ev.filter((e) => e.end > e.t && t >= e.t && t < e.end).pop();
  return cur ? cur.name.toLowerCase() : t >= arriveAt(kind, cfg) ? 'arrive' : 'glow';
}

// One frame of a row's glow (the mock-up's glowShape) at t ms: every number the
// overlay draws. level is the rise, t01 the progress through the hold (for the
// quick brightness pop, the Home hub's own flash: bright a quarter of the way
// in, then it settles).
export function glowFrame(cfg, t, { dim = true, pop = true, rise = cfg.rise, hold = cfg.hold } = {}) {
  const level = ease(rise > 0 ? t / rise : 1);
  const t01 = clamp(hold > 0 ? t / hold : 1, 0, 1);
  const curve = t01 < 0.25 ? t01 / 0.25 : 1 - 0.92 * ((t01 - 0.25) / 0.75);
  return {
    level,
    dim: dim ? ((cfg.dim || 0) / 100) * level * 0.8 : 0,
    pop: pop ? clamp(0.5 * ((cfg.pop || 0) / 100) * curve, 0, 1) : 0,
    fill: 0.14 * level,
    halo: 0.95 * level,
    haloWidth: cfg.size * 0.7,
    blur: cfg.size * 0.55,
    edge: level,
  };
}

// The pixel block in CSS pixels on a screen this wide.
export const blockPx = (cfg, screenW) => Math.max(2, Math.round((cfg.block * screenW) / MOCK_W));
// The block at progress p (0..1) through PIXELATE: from 1px up to the full block.
export const blockAt = (B, p) => Math.max(1, Math.round(1 + (B - 1) * ease(p)));

export const hex = (h) => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lerp = (a, b, t) => a + (b - a) * t;
// The mock-up's tint: each block's brightness maps onto dark..pixc, mixed in
// by p (fully by about 0.9). Works on an RGBA array in place.
export function tintPixels(d, p, cfg) {
  const tint = clamp(Math.pow(p, 1.05) * 1.1, 0, 1), Y = hex(cfg.pixc), D = hex(cfg.dark);
  for (let i = 0; i < d.length; i += 4) {
    const l = clamp(((0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255) * 1.25, 0, 1), k = Math.pow(l, 0.85);
    d[i] = lerp(d[i], lerp(D[0], Y[0], k), tint);
    d[i + 1] = lerp(d[i + 1], lerp(D[1], Y[1], k), tint);
    d[i + 2] = lerp(d[i + 2], lerp(D[2], Y[2], k), tint);
  }
  return d;
}
