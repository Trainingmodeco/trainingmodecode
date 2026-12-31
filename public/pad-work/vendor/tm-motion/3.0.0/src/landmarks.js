/* Landmarks: filtering, body-size units, stance frame, tracking quality. No DOM, no camera, no game.
   Input frame: {t (ms), lm: 33 x [x, y, z, visibility] in 0..1 image units (NOT mirrored), wl: 33 x [x, y, z] metres or null, aspect: width / height}.
   Units everywhere after this file: the player's own torso length (shoulder centre to hip centre). */
export const IDX = {
  L: { s: 11, e: 13, w: 15, h: 23, k: 25, a: 27, heel: 29, toe: 31, idx: 19, pinky: 17 },
  R: { s: 12, e: 14, w: 16, h: 24, k: 26, a: 28, heel: 30, toe: 32, idx: 20, pinky: 18 }
};
export const other = s => (s === 'L' ? 'R' : 'L');
/* MediaPipe's anatomical left and right landmark pairs. */
export const SWAP = [0, 4, 5, 6, 1, 2, 3, 8, 7, 10, 9, 12, 11, 14, 13, 16, 15, 18, 17, 20, 19, 22, 21, 24, 23, 26, 25, 28, 27, 30, 29, 32, 31];
/* southpaw: lead = right. orthodox: lead = left. */
export const leadSide = stance => (stance === 'southpaw' ? 'R' : 'L');
export const roleOf = (side, stance) => (side === leadSide(stance) ? 'lead' : 'rear');
export const sideOf = (role, stance) => (role === 'lead' ? leadSide(stance) : other(leadSide(stance)));
/* A true mirror of a person: reflect x and swap the anatomical pairs. Applying it twice gives the input back. */
export function mirrorFrame(f) {
  return { ...f, lm: f.lm && SWAP.map(j => { const p = f.lm[j].slice(); p[0] = 1 - p[0]; return p; }), wl: f.wl && SWAP.map(j => { const p = f.wl[j].slice(); p[0] = -p[0]; return p; }) };
}
export const hyp = Math.hypot;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function angle(a, b, c) {
  const u = a.map((v, i) => v - b[i]), v = c.map((q, i) => q - b[i]), d = hyp(...u) * hyp(...v);
  return d > 1e-9 ? Math.acos(clamp(u.reduce((s, q, i) => s + q * v[i], 0) / d, -1, 1)) * 180 / Math.PI : NaN;
}
export const FILTER = { minCutoff: 1.2, beta: 0.35, dCutoff: 1.0 }; // the values tuned for Pad Work v2, unchanged
export function oneEuro(P = FILTER) {
  let x = null, dx = 0, t = 0; const a = (c, dt) => { const r = 2 * Math.PI * c * dt; return r / (r + 1); };
  return { f(v, ts, scale = 1) {
    if (x === null || !(ts > t)) { x = v; dx = 0; t = ts; return v; }
    const dt = Math.min(0.2, (ts - t) / 1000); t = ts; dx += a(P.dCutoff, dt) * ((v - x) / dt - dx);
    x += a(P.minCutoff + P.beta * Math.abs(dx) / Math.max(1e-6, scale), dt) * (v - x); return x;
  }, reset() { x = null; } };
}
/* Bending or turning only ever makes the torso look shorter, so the body size is the long end of the last three seconds, not the middle. */
const high = a => { const b = a.map(q => q[1]).sort((x, y) => x - y); return b[Math.floor((b.length - 1) * 0.75)]; };

/* Tracking quality with hysteresis: a joint becomes trusted at `enter` and stays trusted down to `exit`, so it does not flicker.
   A body part is lost only after `graceMs` without it. Losing tracking is information, never a miss. */
export const QUALITY = { enter: 0.55, exit: 0.35, graceMs: 400, resetMs: 700, margin: 0.06 };
const PARTS = { upper: [11, 12, 13, 14, 15, 16], core: [11, 12, 23, 24], lower: [23, 24, 25, 26, 27, 28] };

export function createNormalizer(opt = {}) {
  const Q = { ...QUALITY, ...opt.quality }, filt = Array.from({ length: 33 }, () => [oneEuro(), oneEuro()]), wf = Array.from({ length: 33 }, () => [oneEuro(), oneEuro(), oneEuro()]);
  let ok = new Array(33).fill(false), hist = [], scale = NaN, held = opt.scale || NaN, wscale = NaN, lastT = -1; const seen = { upper: -1e9, core: -1e9, lower: -1e9 };
  function reset(keepScale) { filt.forEach(f => f.forEach(g => g.reset())); wf.forEach(f => f.forEach(g => g.reset())); ok = ok.map(() => false); if (!keepScale) { hist = []; scale = NaN; } lastT = -1; }
  function push(fr) {
    const t = fr.t, lm = fr.lm, asp = fr.aspect || 1;
    if (lastT >= 0 && t - lastT > Q.resetMs) reset(true);
    if (lm) ok = lm.map((p, i) => (p[3] ?? 1) >= (ok[i] ? Q.exit : Q.enter) && p[0] > -Q.margin && p[0] < 1 + Q.margin && p[1] > -Q.margin && p[1] < 1 + Q.margin); else ok = ok.map(() => false);
    for (const k in PARTS) if (PARTS[k].every(i => ok[i])) seen[k] = t;
    const quality = {}; for (const k in PARTS) quality[k] = PARTS[k].every(i => ok[i]) ? 'good' : t - seen[k] <= Q.graceMs ? 'degraded' : 'lost';
    if (!lm) return { t, pts: null, ok, quality, scale };
    const S = [(lm[11][0] + lm[12][0]) * asp / 2, (lm[11][1] + lm[12][1]) / 2], H = [(lm[23][0] + lm[24][0]) * asp / 2, (lm[23][1] + lm[24][1]) / 2], raw = hyp(S[0] - H[0], S[1] - H[1]);
    const upright = H[1] - S[1] > 0.8 * raw; // the torso only measures body size when it stands up; on the floor the last standing size is kept
    if (ok[11] && ok[12] && ok[23] && ok[24] && raw > 0.03 && upright) { hist.push([t, raw]); while (hist[0][0] < t - 3000) hist.shift(); scale = high(hist); held = scale; }
    else if (!(scale > 0)) scale = held > 0 ? held : raw > 0.03 ? raw : NaN;
    if (!(scale > 0)) return { t, pts: null, ok, quality, scale };
    const pts = lm.map((p, i) => [filt[i][0].f(p[0] * asp, t, scale), filt[i][1].f(p[1], t, scale), p[2]]);
    let world = null;
    if (fr.wl) { world = fr.wl.map((p, i) => p.map((v, c) => wf[i][c].f(v, t, 1)));
      const m = c => (world[11][c] + world[12][c] - world[23][c] - world[24][c]) / 2, ws = hyp(m(0), m(1), m(2)); if (ws > 0.15) wscale = wscale > 0 ? wscale * 0.95 + ws * 0.05 : ws; }
    const dt = lastT >= 0 ? Math.max(1, t - lastT) / 1000 : 1 / 30; lastT = t;
    const mid = (a, b) => [(pts[a][0] + pts[b][0]) / 2, (pts[a][1] + pts[b][1]) / 2];
    return { t, dt, pts, world, ok, quality, scale, wscale: wscale || 0.5, sh: mid(11, 12), hip: mid(23, 24), upright, aspect: asp };
  }
  return { push, reset, get scale() { return scale; } };
}
