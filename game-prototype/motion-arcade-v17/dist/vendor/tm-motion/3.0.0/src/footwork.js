/* EXPERIMENTAL: steps were recorded as drills without marked repetitions, and too many steps are reported during other movement; the engine marks these events experimental and drops them around strikes.
   Steps and pivots. Distance to the camera is read from the player's own torso size, so it needs no calibrated room. */
import { FILTER, oneEuro } from './landmarks.js';
export const FOOTWORK = { depth: 0.17, side: 0.6, pivot: 45, holdMs: 350 };
export function createFootwork(opt = {}) {
  const P = { ...FOOTWORK, ...opt }; let a = null, sx = null, x0 = null, yaw = null, pv = 0; const fs = oneEuro({ ...FILTER, minCutoff: 0.8 });
  const zig = () => { let lo = null, hi = null, dir = 0; return { reset() { lo = hi = null; dir = 0; }, push(v, h) { if (lo === null) { lo = hi = v; return 0; } lo = Math.min(lo, v); hi = Math.max(hi, v); if (dir <= 0 && v > lo + h) { dir = 1; hi = v; return 1; } if (dir >= 0 && v < hi - h) { dir = -1; lo = v; return -1; } if (dir > 0) lo = hi - 1e9 > 0 ? lo : Math.min(hi, lo); return 0; } }; };
  const Z = zig(), X = zig(); let W = 0;
  return { params: P, reset() { Z.reset(); X.reset(); yaw = null; }, push(B) {
    const out = []; if (!B || !B.up || B.hipDrop > 0.35 || B.quality.core === 'lost') return out;
    const ln = Math.log(fs.f(B.raw, B.t, 0.3)), d = Z.push(ln, P.depth); if (d) out.push({ move: d > 0 ? 'ADVANCE' : 'RETREAT' });
    const s = X.push(B.hipX, P.side); if (s) out.push({ move: s > 0 ? 'SIDE_REAR' : 'SIDE_LEAD' }); // stance frame: + = towards the rear side
    if (Number.isFinite(B.yaw)) { if (yaw === null) yaw = B.yaw; const dy = B.yaw - yaw; if (Math.abs(dy) > P.pivot) { pv ||= B.t; if (B.t - pv > P.holdMs) { out.push({ move: 'PIVOT', degrees: dy }); yaw = B.yaw; pv = 0; } } else { pv = 0; if (Math.abs(dy) < 20) yaw += dy * 0.02; } }
    return out;
  } };
}
