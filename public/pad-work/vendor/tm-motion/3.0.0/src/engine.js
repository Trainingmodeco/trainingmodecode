/* Training Mode shared motion engine V3. One instance per player; feed it one frame of body points at a time, get standard events back.
   Nothing here touches the camera, the page or a game. The same file runs in the phone browser, in Node tests and in the benchmark. */
import { createNormalizer, mirrorFrame, sideOf } from './landmarks.js'; import { createLimbTracker, ARM_FEATURES, LEG_FEATURES } from './limbs.js'; import { createClassifier } from './classifier.js';
import { createBody } from './body.js'; import { createFitness } from './fitness.js'; import { createDefense } from './defense.js'; import { createFootwork } from './footwork.js'; import { createCalibration } from './calibration.js';
export const VERSION = '3.0.0';
export const TUNING = { minScore: 0.3, noneBias: { arm: 0.7, leg: 1 }, duplicateMs: 220 };
/* technique class + role -> event name */
export function strikeType(cls, role) {
  const R = role.toUpperCase();
  if (cls === 'STRAIGHT') return role === 'lead' ? 'STRIKE_JAB' : 'STRIKE_CROSS';
  if (cls === 'BLOCK') return `DEFENSE_${R}_TEMPLE_BLOCK`; if (cls === 'PARRY') return `DEFENSE_${R}_PARRY`; if (cls === 'CHECK') return `DEFENSE_${R}_SHIN_CHECK`;
  return `STRIKE_${R}_${cls}`;
}
export function createEngine({ stance = 'southpaw', models = {}, mode = 'all', tuning = {}, limbs = {}, fitness = {}, defense = {}, footwork = {}, profile = null } = {}) {
  const Tn = { ...TUNING, ...tuning }, arm = createClassifier(models.arm, ARM_FEATURES), leg = createClassifier(models.leg, LEG_FEATURES), N = createNormalizer(), T = createLimbTracker(limbs), Bd = createBody(), Fi = createFitness(fitness), De = createDefense(defense), Fo = createFootwork(footwork), Ca = createCalibration(profile);
  const subs = new Set(), recent = []; let last = null, lost = false, lastWork = -1e9, lastStrike = {}, B = null;
  const combat = () => mode !== 'fitness', fit = () => mode !== 'combat';
  function emit(out, e) { const side = e.role ? sideOf(e.role, stance) : undefined; const ev = { ...e, side: side && (side === 'L' ? 'left' : 'right'), stance, quality: last?.quality }; out.push(ev); recent.push(ev); if (recent.length > 60) recent.shift(); subs.forEach(f => f(ev)); }
  const busy = (a, b, legs = true) => recent.some(e => e.limb && e.tPeak >= a && e.tPeak <= b && e.type !== 'LIMB_MOVE') || (legs && ['leglead', 'legrear'].some(k => T.limb(k)?.ex?.peakD > 0.6));
  function push(frame) {
    const out = [], g = stance === 'orthodox' && frame.lm ? mirrorFrame(frame) : frame; // every player is read as if the lead side were the right side
    const F = N.push(g); last = F; const q = F.quality;
    const isLost = !F.pts || q.core === 'lost' || (q.upper === 'lost' && q.lower === 'lost'); if (isLost !== lost) { lost = isLost; emit(out, { type: lost ? 'TRACKING_LOST' : 'TRACKING_OK', t: F.t, reason: q.core === 'lost' ? 'body' : q.upper === 'lost' ? 'arms' : 'legs' }); }
    Ca.push(F, stance); if (!F.pts) return out; B = Bd.push(F);
    const L = T.push(F);
    if (combat() && B && !B.floor) for (const e of L) {
      const M = e.kind === 'arm' ? arm : leg; if (!M) continue; const raw = M.score(e.features), sc = raw.map((v, i) => (M.classes[i] === 'NONE' ? v * Tn.noneBias[e.kind] : v)), s = sc.reduce((a, b) => a + b, 0), P = Object.fromEntries(M.classes.map((c, i) => [c, sc[i] / s]));
      const rank = M.classes.map((c, i) => [c, sc[i] / s]).sort((a, b) => b[1] - a[1]), [c, p] = rank[0], key = e.kind + e.role; const base = { t: e.t, tPeak: e.tPeak, tStart: e.tStart, role: e.role, limb: e.kind, scores: P, confidence: p, latencyMs: e.t - e.tPeak, speed: e.speed };
      if (e.kind === 'leg' && c === 'ROUNDHOUSE') { const h = e.peak.ay; base.height = h < -0.55 ? 'LOW' : h < 0.75 ? 'BODY' : 'HEAD'; }
      const swinging = e.kind === 'arm' && ['leglead', 'legrear'].some(k => T.limb(k)?.ex?.peakD > 1); // arms swing for balance during a kick
      const type = swinging || c === 'NONE' || c === 'KNEE_RAISE' || p < Tn.minScore ? 'LIMB_MOVE' : strikeType(c, e.role); if (type !== 'LIMB_MOVE') { if (e.tPeak - (lastStrike[key] ?? -1e9) < Tn.duplicateMs) continue; lastStrike[key] = e.tPeak; lastWork = e.t; }
      emit(out, { type, cls: c, ...base });
      if (c === 'BLOCK' && Math.abs((lastStrike['armlead' ] ?? -1e9) - (lastStrike['armrear'] ?? 1e9)) < 260 && recent.slice(-4).filter(r => r.cls === 'BLOCK').length > 1) emit(out, { type: 'DEFENSE_DOUBLE_SHIELD', t: e.t, tPeak: e.tPeak, confidence: p });
    }
    if (combat()) { for (const d of De.push(B, busy)) { const side = d.role && sideOf(d.role, stance); emit(out, { type: d.move === 'SLIP' ? `DEFENSE_SLIP_${side === 'L' ? 'LEFT' : 'RIGHT'}` : `DEFENSE_${d.move}`, role: d.role, t: F.t, tPeak: d.peak, tStart: d.start, size: d.size, latencyMs: F.t - d.peak }); }
      for (const f of Fo.push(B)) { let m = f.move; if (m.startsWith('SIDE')) m = 'STEP_' + (sideOf(m === 'SIDE_LEAD' ? 'lead' : 'rear', stance) === 'L' ? 'LEFT' : 'RIGHT'); if (F.t - lastWork > 700) emit(out, { type: 'FOOTWORK_' + m, t: F.t, degrees: f.degrees, experimental: true }); } }
    if (fit()) for (const r of Fi.push(B)) { const { exercise, complete, ...rest } = r; emit(out, { type: `FITNESS_${exercise}_${complete ? 'COMPLETE' : 'INCOMPLETE'}`, exercise, ...rest }); }
    return out;
  }
  return { version: VERSION, push, on(f) { subs.add(f); return () => subs.delete(f); }, setStance(s) { if (s !== stance) { stance = s; this.reset(); } }, get stance() { return stance; }, setMode(m) { mode = m; }, selectExercise(n) { Fi.select(n); }, get counts() { return Fi.counts; },
    get body() { return B; }, get frame() { return last; }, get lost() { return lost; }, get recent() { return recent; }, calibration: Ca, reset() { N.reset(true); T.reset(); Bd.reset(); Fi.reset(); De.reset(); Fo.reset(); lastStrike = {}; lastWork = -1e9; } };
}
