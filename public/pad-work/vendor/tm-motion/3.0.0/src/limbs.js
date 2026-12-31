/* Limb excursions: every arm and leg has a slowly following rest position (its guard). A technique is a fast trip away from rest and back.
   The segmentation is Pad Work's TM-TRACK v2 (TMTrackCore), kept with its tuned values. New here: it runs in the stance frame, so a limb is
   'lead' or 'rear' and never 'right' or 'left', and it hands the classifier a feature vector of the whole trip instead of only the peak. */
import { IDX, hyp, angle, clamp } from './landmarks.js';
export const LIMB = { armOn: 0.26, armPeak: 0.32, armSpeed: 1.5, legOn: 0.30, legPeak: 0.42, legSpeed: 1.6, restRate: 2, maxGap: 180, hold: 160, maxMs: 2500, rearm: 0.15, settleMs: 350, settleSpeed: 0.9 };
const EXTEND = 0.9; // a punch straight at the camera hardly moves in the picture, but the elbow still opens
/* In the stance frame the body is always a southpaw body: the lead side is the anatomical right. */
export const FRAME = { lead: IDX.R, rear: IDX.L };
const opp = r => (r === 'lead' ? 'rear' : 'lead');
const v3 = (F, i) => (F.world ? F.world[i] : [F.pts[i][0], F.pts[i][1], 0]);
const yawOf = (F, a, b) => { if (!F.world) return 0; const p = F.world[a], q = F.world[b]; return Math.atan2(p[2] - q[2], p[0] - q[0]) * 180 / Math.PI; };
const wrap = d => ((d + 540) % 360) - 180;

export function readArm(F, role) {
  const I = FRAME[role], O = FRAME[opp(role)], s = F.scale, p = F.pts; if (!F.ok[I.w] || !F.ok[I.e] || !F.ok[I.s]) return null;
  const w = p[I.w], e = p[I.e], sh = p[I.s], inX = Math.sign(p[O.s][0] - sh[0]) || 1, c = F.sh; // + = towards the other shoulder
  const W = v3(F, I.w), E = v3(F, I.e), S = v3(F, I.s), ws = F.wscale;
  return { vec: [(w[0] - c[0]) / s, (w[1] - c[1]) / s, F.world ? (W[2] - (F.world[11][2] + F.world[12][2]) / 2) / ws * 0.8 : 0, F.world ? angle(S, E, W) / 180 * EXTEND : 0], evec: [(e[0] - c[0]) / s, (e[1] - c[1]) / s],
    wx: inX * (w[0] - sh[0]) / s, wy: (sh[1] - w[1]) / s, ex: inX * (e[0] - sh[0]) / s, ey: (sh[1] - e[1]) / s, // y up
    wz: -(W[2] - S[2]) / ws, ez: -(E[2] - S[2]) / ws, elbow: angle(S, E, W), wn: F.ok[0] ? (p[0][1] - w[1]) / s : 0, reach: hyp(w[0] - sh[0], w[1] - sh[1]) / s,
    yaw: yawOf(F, I.s, O.s), hipYaw: yawOf(F, I.h, O.h), shY: c[1] / s, hipX: F.hip[0] / s, headX: F.ok[0] ? inX * (p[0][0] - F.hip[0]) / s : 0 };
}
export function readLeg(F, role) {
  const I = FRAME[role], O = FRAME[opp(role)], s = F.scale, p = F.pts; if (!F.ok[I.k] || !F.ok[I.h]) return null;
  const h = F.hip, k = p[I.k], a = F.ok[I.a] ? p[I.a] : null, inX = Math.sign(p[O.h][0] - p[I.h][0]) || 1, H = v3(F, I.h), K = v3(F, I.k), A = v3(F, I.a), ws = F.wscale, oa = F.ok[O.a] ? p[O.a] : null;
  const krel = [(k[0] - h[0]) / s, (k[1] - h[1]) / s], arel = a ? [(a[0] - h[0]) / s, (a[1] - h[1]) / s] : null;
  return { vec: a ? [krel[0] * 0.6, krel[1] * 0.6, arel[0], arel[1]] : krel, partial: !a, kx: inX * krel[0], ky: -krel[1], ax: a ? inX * arel[0] : 0, ay: a ? -arel[1] : -krel[1] - 0.8,
    kz: -(K[2] - H[2]) / ws, az: a ? -(A[2] - H[2]) / ws : 0, knee: a ? angle(H, K, A) : NaN, yaw: yawOf(F, I.s, O.s), hipYaw: yawOf(F, I.h, O.h),
    oax: oa ? inX * (oa[0] - h[0]) / s : 0, oay: oa ? -(oa[1] - h[1]) / s : -1.6, shY: F.sh[1] / s, lean: (F.sh[0] - h[0]) * inX / s };
}

/* Feature names are fixed: the exported model stores them, and the engine refuses a model made for others. */
export const ARM_FEATURES = ['rear', 'wx', 'wy', 'wz', 'ex', 'ey', 'ez', 'elbow', 'wn', 'reach', 'dwx', 'dwy', 'dwz', 'dex', 'dey', 'dez', 'dElbow', 'yawTurn', 'hipTurn', 'levelDrop', 'dHeadX',
  'maxWy', 'minWy', 'maxElbow', 'minElbow', 'maxEy', 'maxWz', 'rangeWx', 'dipFirst', 'earlyX', 'earlyY', 'earlyZ', 'speed', 'rise', 'dist'];
export const LEG_FEATURES = ['rear', 'kx', 'ky', 'kz', 'ax', 'ay', 'az', 'knee', 'dkx', 'dky', 'dkz', 'dax', 'day', 'daz', 'dKnee', 'yawTurn', 'hipTurn', 'lean', 'dLean',
  'maxKy', 'maxAy', 'maxKnee', 'minKnee', 'maxAz', 'maxAbsAx', 'kneeLead', 'support', 'maxSupport', 'speed', 'rise', 'dist'];
const mx = (P, k) => Math.max(...P.map(f => f[k])), mn = (P, k) => Math.min(...P.map(f => f[k]));
export function armFeatures(role, r, P, pk, meta) {
  const f = P[pk], U = P.slice(0, pk + 1), e = U[Math.floor(pk * 0.4)], d = k => f[k] - r[k];
  const o = { rear: role === 'rear' ? 1 : 0, wx: f.wx, wy: f.wy, wz: f.wz, ex: f.ex, ey: f.ey, ez: f.ez, elbow: f.elbow / 90, wn: f.wn, reach: f.reach, dwx: d('wx'), dwy: d('wy'), dwz: d('wz'), dex: d('ex'), dey: d('ey'), dez: d('ez'),
    dElbow: d('elbow') / 90, yawTurn: clamp(wrap(f.yaw - r.yaw), -150, 150) / 90, hipTurn: clamp(wrap(f.hipYaw - r.hipYaw), -150, 150) / 90, levelDrop: f.shY - r.shY, dHeadX: d('headX'),
    maxWy: mx(U, 'wy'), minWy: mn(U, 'wy'), maxElbow: mx(U, 'elbow') / 90, minElbow: mn(U, 'elbow') / 90, maxEy: mx(U, 'ey'), maxWz: mx(U, 'wz'), rangeWx: mx(U, 'wx') - mn(U, 'wx'), dipFirst: r.wy - mn(U, 'wy'),
    earlyX: e.wx - r.wx, earlyY: e.wy - r.wy, earlyZ: e.wz - r.wz, speed: Math.min(meta.v, 20) / 10, rise: Math.min(meta.rise, 1000) / 500, dist: meta.d };
  return ARM_FEATURES.map(k => (Number.isFinite(o[k]) ? o[k] : 0));
}
export function legFeatures(role, r, P, pk, meta) {
  const f = P[pk], U = P.slice(0, pk + 1), d = k => f[k] - r[k], kPk = U.reduce((b, q, i) => (q.ky > U[b].ky ? i : b), 0), aPk = U.reduce((b, q, i) => (q.ay > U[b].ay ? i : b), 0), fin = v => (Number.isFinite(v) ? v : 150);
  const K = U.map(q => fin(q.knee)), o = { rear: role === 'rear' ? 1 : 0, kx: f.kx, ky: f.ky, kz: f.kz, ax: f.ax, ay: f.ay, az: f.az, knee: fin(f.knee) / 90, dkx: d('kx'), dky: d('ky'), dkz: d('kz'), dax: d('ax'), day: d('ay'), daz: d('az'),
    dKnee: (fin(f.knee) - fin(r.knee)) / 90, yawTurn: clamp(wrap(f.yaw - r.yaw), -150, 150) / 90, hipTurn: clamp(wrap(f.hipYaw - r.hipYaw), -150, 150) / 90, lean: f.lean, dLean: d('lean'), maxKy: mx(U, 'ky'), maxAy: mx(U, 'ay'),
    maxKnee: Math.max(...K) / 90, minKnee: Math.min(...K) / 90, maxAz: mx(U, 'az'), maxAbsAx: Math.max(...U.map(q => Math.abs(q.ax))), kneeLead: clamp((aPk - kPk) / 10, -1, 1), support: f.oay - r.oay, maxSupport: Math.max(...U.map(q => q.oay)) - r.oay,
    speed: Math.min(meta.v, 20) / 10, rise: Math.min(meta.rise, 1000) / 500, dist: meta.d };
  return LEG_FEATURES.map(k => (Number.isFinite(o[k]) ? o[k] : 0));
}

export function createLimbTracker(opt = {}) {
  const P = { ...LIMB, ...opt }, limbs = {}; let level = NaN;
  function step(key, kind, role, f, F, out) {
    const L = limbs[key] ??= { rest: null, erest: null, ex: null, prev: null, seen: -1e9, buf: [] }, t = F.t;
    if (!f) { if (L.ex && t - L.seen > P.maxGap) L.ex = null; L.prev = null; return; }
    L.seen = t; const vec = f.vec; if (L.partial !== !!f.partial) { L.rest = L.ex = L.prev = null; L.partial = !!f.partial; }
    if (!L.rest || L.rest.length !== vec.length) { L.rest = vec.slice(); L.prev = vec; L.restF = f; return; }
    const speed = L.prev ? hyp(...vec.map((v, i) => v - L.prev[i])) / F.dt : 0; L.prev = vec; L.speed = speed; L.buf.push(f); if (L.buf.length > 12) L.buf.shift();
    let d = hyp(...vec.map((v, i) => v - L.rest[i])); if (kind === 'arm' && L.erest) d = Math.max(d, hyp(f.evec[0] - L.erest[0], f.evec[1] - L.erest[1]));
    const on = P[kind + 'On'];
    if (!L.ex) {
      if (d < on) { const k = Math.min(1, P.restRate * F.dt * (speed < 1 ? 1 : 0.15)); L.rest = L.rest.map((r, i) => r + (vec[i] - r) * k); if (f.evec) L.erest = L.erest ? L.erest.map((r, i) => r + (f.evec[i] - r) * k) : f.evec.slice(); if (d < on * 0.6) L.restF = f; }
      else { const path = L.buf.slice(-6); L.ex = { start: t, peakD: d, peakT: t, vmax: speed, rest: L.restF || f, path, pk: path.length - 1, low: kind === 'arm' && !!L.restF && L.restF.wy < -0.45 }; }
      return;
    }
    const x = L.ex; x.vmax = Math.max(x.vmax, speed); x.path.push(f);
    if (x.fired) { // a second technique can start before the hand is fully home: it must first drop, then rise again by `rearm`
      if (d < x.valley) { x.valley = d; x.valleyT = t; x.vk = x.path.length - 1; }
      else if (d > x.valley + P.rearm && x.valley < x.peakD * 0.8) { const path = x.path.slice(Math.max(0, x.vk - 2)); L.ex = { start: x.valleyT, peakD: d, peakT: t, vmax: speed, rest: x.rest, path, pk: path.length - 1, low: false }; return; }
    }
    if (speed > P.settleSpeed) x.still = t;
    if (d > x.peakD) { x.peakD = d; x.peakT = t; x.pk = x.path.length - 1; x.fired = false; x.valley = d; return; }
    if (!x.fired && x.peakD >= P[kind + 'Peak'] && x.vmax >= P[kind + 'Speed'] && (d < x.peakD * 0.9 || (speed < x.vmax * 0.3 && d >= x.peakD * 0.9) || t - x.peakT >= P.hold)) {
      x.fired = true; x.valley = d; x.valleyT = t; x.vk = x.path.length - 1; const meta = { v: x.vmax, d: x.peakD, rise: x.peakT - x.start };
      out.push({ t, tPeak: x.peakT, tStart: x.start, kind, role, excursion: x.peakD, speed: x.vmax, fromLow: x.low, peak: x.path[x.pk], rest: x.rest, features: (kind === 'arm' ? armFeatures : legFeatures)(role, x.rest, x.path, x.pk, meta) });
    }
    // the hand stopped somewhere new (guard moved, arms came up from the sides): that place is the new rest
    if (speed > P.settleSpeed) x.still = t; else if (t - (x.still ?? x.start) > P.settleMs) { L.rest = vec.slice(); if (f.evec) L.erest = f.evec.slice(); L.restF = f; L.ex = null; return; }
    if (d < on * 0.8 || t - x.start > P.maxMs) L.ex = null;
  }
  return { P, push(F) { const out = []; if (!F.pts) return out; for (const role of ['lead', 'rear']) { step('arm' + role, 'arm', role, readArm(F, role), F, out); step('leg' + role, 'leg', role, readLeg(F, role), F, out); } return out; },
    reset() { for (const k in limbs) delete limbs[k]; }, limb: k => limbs[k] };
}
