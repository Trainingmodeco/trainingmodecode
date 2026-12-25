/* Whole-body signals per frame, in torso lengths and in the stance frame (lead side = image left), plus the two counters every movement uses. */
import { IDX, hyp, angle } from './landmarks.js';
const pct = (a, q) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor((b.length - 1) * q)]; };
export function createBody() {
  let hist = [], stand = null, floor = false, floorT = -1e9, yaw0 = null, yawPrev = null;
  function push(F) {
    if (!F.pts) return null;
    const p = F.pts, s = F.scale, ok = F.ok, L = IDX.R, R = IDX.L, t = F.t, y = i => p[i][1] / s, x = i => p[i][0] / s;
    const ank = Math.max(y(27), y(28)), B = { t, quality: F.quality, scale: s, raw: hyp(F.sh[0] - F.hip[0], F.sh[1] - F.hip[1]), headX: x(0), headY: y(0), shX: F.sh[0] / s, shY: F.sh[1] / s, hipX: F.hip[0] / s, hipY: F.hip[1] / s, ankY: ank, ankX: (x(27) + x(28)) / 2,
      spread: Math.abs(x(27) - x(28)), ankGap: Math.abs(y(27) - y(28)), wLy: y(L.w), wRy: y(R.w), wLx: x(L.w), wRx: x(R.w), kL: F.hip[1] / s - y(L.k), kR: F.hip[1] / s - y(R.k), kneeL: angle(p[L.h].slice(0, 2), p[L.k].slice(0, 2), p[L.a].slice(0, 2)), kneeR: angle(p[R.h].slice(0, 2), p[R.k].slice(0, 2), p[R.a].slice(0, 2)),
      elL: angle(p[L.s].slice(0, 2), p[L.e].slice(0, 2), p[L.w].slice(0, 2)), elR: angle(p[R.s].slice(0, 2), p[R.e].slice(0, 2), p[R.w].slice(0, 2)), legsOk: ok[25] && ok[26] && ok[27] && ok[28], headOk: ok[0], handsOk: ok[15] && ok[16] };
    if (F.world) { const a = F.world[L.s], b = F.world[R.s]; let v = Math.atan2(a[2] - b[2], a[0] - b[0]) * 180 / Math.PI; if (yawPrev !== null) { while (v - yawPrev > 180) v -= 360; while (v - yawPrev < -180) v += 360; } yawPrev = v; B.yaw = v; }
    // the lower foot is the one that carries the body, so a high kick is not mistaken for lying down
    // standing level: the tallest fifth of the last four seconds, frozen while the player is down
    B.torsoUp = (B.hipY - B.shY); B.legs = ank - B.hipY; const drop = () => { B.headDrop = stand ? (p[0][1] - stand.head) / s : 0; B.hipDrop = stand ? (F.hip[1] - stand.hip) / s : 0; }; drop();
    const low = B.legs < 0.5 || (B.torsoUp < 0.2 && B.headDrop > 0.9) || B.headDrop > 2.1, up = !low && B.torsoUp > 0.25 && B.legs > 0.6;
    if (up) { hist.push([t, p[0][1], F.hip[1]]); while (hist.length && hist[0][0] < t - 4000) hist.shift(); stand = { head: pct(hist.map(h => h[1]), 0.2), hip: pct(hist.map(h => h[2]), 0.2) }; drop(); }
    if (low) floorT = t; floor = low || (floor && t - floorT < 150); B.floor = floor; B.up = up && !floor; B.stand = stand; return B;
  }
  return { push, reset() { hist = []; stand = null; yawPrev = null; floor = false; } };
}
/* Threshold wave: leaves rest above `on`, counts once when it is back below `off`. partial = it turned back before `on`. */
export function wave({ on, off, partial = on * 0.6, minMs = 180, maxMs = 6000 }) {
  let s = 0, t0 = 0, pk = 0, pkT = 0, data = null;
  return { get active() { return s === 2; }, get phase() { return s ? (pkT && s === 2 ? 'peak' : 'out') : 'rest'; }, reset() { s = 0; },
    push(v, t, d) {
      if (!Number.isFinite(v)) return null;
      if (!s) { if (v > off) { s = 1; t0 = t; pk = v; pkT = t; data = d; } return null; }
      if (v > pk) { pk = v; pkT = t; data = d; } if (v >= on) s = 2;
      if (v < off) { const r = { start: t0, peak: pkT, end: t, size: pk, data, complete: s === 2 && t - t0 >= minMs && t - t0 <= maxMs, incomplete: s === 1 && pk >= partial }; s = 0; return r.complete || r.incomplete ? r : null; }
      if (t - t0 > maxMs) s = 0; return null;
    } };
}
/* Swing counter: needs no resting level. Counts a top when the signal has risen by h and fallen again by h. */
export function swing({ h, minMs = 250 }) {
  let lo = null, hi = null, dir = 0, loT = 0, hiT = 0, last = -1e9, data = null, from = 0;
  return { reset() { lo = hi = null; dir = 0; }, get dir() { return dir; }, push(v, t, d) {
    if (!Number.isFinite(v)) return null; if (lo === null) { lo = hi = v; loT = hiT = t; return null; }
    if (dir <= 0) { if (v < lo) { lo = v; loT = t; } if (v > lo + h) { dir = 1; hi = v; hiT = t; data = d; from = lo; } }
    else { if (v > hi) { hi = v; hiT = t; data = d; } if (v < hi - h) { dir = -1; const r = { start: loT, peak: hiT, end: t, size: hi - from, data, complete: hiT - last >= minMs }; lo = v; loT = t; if (r.complete) { last = hiT; return r; } } }
    return null;
  } };
}
