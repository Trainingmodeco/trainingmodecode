/* Exercise counters. Each is a small state machine on one body signal, so a repetition is counted once, when it is finished.
   select(name) counts that exercise only (Fitness Rush does this). With nothing selected, the exercises that can be told apart are recognised by themselves. */
import { wave, swing } from './body.js';
export const FITNESS = { squat: 0.27, lunge: 0.45, split: 0.3, lateral: 0.2, kneeRaise: 0.42, tuck: 0.42, jackSpread: 0.3, jackHands: 0.2, calf: 0.065, pushup: 0.22, situp: 0.4, crunch: 0.13, legRaise: 0.8, twist: 0.5, cycle: 0.16, tap: 0.7, plank: 1.3, sideCrunch: 0.25, sprawl: 1.2 };
export const EXERCISES = ['SQUAT', 'LUNGE', 'LATERAL_LUNGE', 'CALF_RAISE', 'KNEE_RAISE', 'HIGH_KNEES', 'TUCK_JUMP', 'JUMPING_JACK', 'PUSHUP', 'SHOULDER_TAP', 'PLANK_UP_DOWN', 'SPRAWL', 'BURPEE', 'MOUNTAIN_CLIMBER', 'CRUNCH', 'SITUP', 'LEG_RAISE', 'RUSSIAN_TWIST', 'BICYCLE_CRUNCH', 'STANDING_CROSS_CRUNCH'];
const AUTO = new Set(['SQUAT', 'LUNGE', 'LATERAL_LUNGE', 'KNEE_RAISE', 'TUCK_JUMP', 'JUMPING_JACK', 'PUSHUP', 'SPRAWL', 'BURPEE']);
export function createFitness(opt = {}) {
  const P = { ...FITNESS, ...opt }; let sel = null, M, ctx, count = {}, last = {};
  function reset() {
    M = { dip: wave({ on: P.squat, off: 0.12, minMs: 350 }), kL: wave({ on: P.kneeRaise, off: 0.2, minMs: 120, maxMs: 2500 }), kR: wave({ on: P.kneeRaise, off: 0.2, minMs: 120, maxMs: 2500 }), tuck: wave({ on: P.tuck, off: 0.2, minMs: 100, maxMs: 1500 }),
      jack: swing({ h: P.jackSpread, minMs: 350 }), calf: swing({ h: P.calf, minMs: 600 }), push: swing({ h: P.pushup, minMs: 350 }), down: wave({ on: P.sprawl, off: 0.8, minMs: 400, maxMs: 12000 }), plank: swing({ h: P.plank, minMs: 1500 }),
      sit: swing({ h: P.situp, minMs: 900 }), crunch: swing({ h: P.crunch, minMs: 600 }), leg: swing({ h: P.legRaise, minMs: 800 }), twA: swing({ h: P.twist, minMs: 350 }), twB: swing({ h: P.twist, minMs: 350 }), cyA: swing({ h: P.cycle, minMs: 350 }), cyB: swing({ h: P.cycle, minMs: 350 }),
      tapA: swing({ h: P.tap, minMs: 500 }), tapB: swing({ h: P.tap, minMs: 500 }), side: swing({ h: P.sideCrunch, minMs: 700 }) };
    ctx = { knee0L: null, knee0R: null, spread0: null, maxGap: 0, maxSide: 0, gap0: null, handsUp: 0, pushups: 0, jump: 0, tuckT: -1e9, jackT: -1e9, downT: -1e9, pend: null, foot: 0 };
  }
  reset();
  function push(B) {
    const out = []; if (!B) return out; const t = B.t, want = n => (sel ? sel === n || (n === 'KNEE_RAISE' && sel === 'HIGH_KNEES') : AUTO.has(n));
    const add = (name, r, extra = {}) => { if (!want(name)) return; if (!r.complete) { out.push({ exercise: name, complete: false, t, rep: r, ...extra }); return; } if (r.peak - (last[name] ?? -1e9) < 200 && name !== 'KNEE_RAISE') return; const gap = r.peak - (last[name] ?? NaN); last[name] = r.peak; count[name] = (count[name] || 0) + 1;
      out.push({ exercise: name, complete: true, t, count: count[name], tStart: r.start, tPeak: r.peak, durationMs: r.end - r.start, cadence: gap > 0 && gap < 8000 ? 60000 / gap : null, range: r.size, ...extra }); };
    const legs = B.legsOk && B.quality.lower !== 'lost', core = B.quality.core !== 'lost'; if (!core) return out; // lost picture: every counter waits where it is
    const ease = (k, v, rate = 0.03) => { ctx[k] = ctx[k] === null ? v : ctx[k] + (v - ctx[k]) * rate; return ctx[k]; };
    /* standing family */
    const r = M.down.push(B.stand ? B.headDrop : 0, t);
    if (B.floor) { ctx.downT = t; ctx.floor0 ??= t; } else if (B.up) ctx.floor0 = null;
    if (!B.floor && legs) {
      const calm = B.hipDrop < 0.1; if (calm) { ease('knee0L', B.kL, B.kL < (ctx.knee0L ?? 9) ? 0.2 : 0.004); ease('knee0R', B.kR, B.kR < (ctx.knee0R ?? 9) ? 0.2 : 0.004); /* the long leg is the rest position */ ease('gap0', B.ankGap); if (B.spread < (ctx.spread0 ?? 9) + 0.3) ease('spread0', B.spread); }
      const uL = B.kL - (ctx.knee0L ?? B.kL), uR = B.kR - (ctx.knee0R ?? B.kR), both = Math.min(uL, uR);
      const tk = M.tuck.push(B.hipDrop < 0.15 ? both : 0, t); if (both > 0.3 && B.hipDrop < 0.15) ctx.tuckT = t; if (tk) add('TUCK_JUMP', tk);
      const a = M.kL.push(uL, t, { s: 'lead', o: uR }), b = M.kR.push(uR, t, { s: 'rear', o: uL }); // a squat or lunge raises both knees towards the hip: the other leg must stay long
      for (const q of [a, b]) if (q && q.data.o < 0.25 && t - ctx.tuckT > 350 && ctx.maxHip < 0.3) add('KNEE_RAISE', q, { role: q.data.s });
      ctx.maxHip = Math.max((ctx.maxHip ?? 0) * 0.93, B.hipDrop);
      const hands = Math.min(B.shY - B.wLy, B.shY - B.wRy); ctx.handsUp = Math.max(hands, ctx.handsUp - 0.04); ctx.handsLow = Math.min(hands, (ctx.handsLow ?? hands) + 0.03);
      const j = M.jack.push(B.spread, t, hands); if (j && Math.max(j.data, ctx.handsUp) > P.jackHands && ctx.handsLow < 0 && B.hipDrop < 0.35) { ctx.jackT = t; add('JUMPING_JACK', j); }
    }
    if ((B.up || M.dip.phase !== 'rest') && legs && !B.floor) {
      if (B.hipDrop > 0.12) { ctx.maxGap = Math.max(ctx.maxGap, B.ankGap - (ctx.gap0 ?? 0)); ctx.maxSide = Math.max(ctx.maxSide, Math.abs(B.hipX - B.ankX)); ctx.maxDip = Math.max(ctx.maxDip || 0, B.hipDrop); }
      const d = M.dip.push(B.hipDrop, t);
      if (d) { const name = ctx.maxGap > P.split && d.size > P.lunge ? 'LUNGE' : ctx.maxSide > P.lateral ? 'LATERAL_LUNGE' : 'SQUAT'; if (t - ctx.downT > 600 && t - ctx.tuckT > 500) add(sel && ['SQUAT', 'LUNGE', 'LATERAL_LUNGE'].includes(sel) ? sel : name, d, { looksLike: name }); }
      if (M.dip.phase === 'rest') { ctx.maxGap = ctx.maxSide = 0; }
      if (sel === 'CALF_RAISE') { const c = M.calf.push(-B.headY, t); if (c && c.size < 0.35) add('CALF_RAISE', c); }
      if (sel === 'STANDING_CROSS_CRUNCH') { const c = M.side.push(B.headY, t); if (c) add('STANDING_CROSS_CRUNCH', c); }
    }
    /* floor family */
    if (B.floor || !B.up || M.push.dir > 0 || (sel && !AUTO.has(sel) && sel !== 'HIGH_KNEES')) {
      const handsDown = Math.min(B.wLy, B.wRy) > B.shY + 0.15, chest = B.shY - (B.wLy + B.wRy) / 2; const p = handsDown || M.push.dir > 0 ? M.push.push(chest, t) : null; if (p && B.handsOk && (sel === 'PUSHUP' || ctx.floor0 != null) && p.start > (ctx.floor0 ?? t) - 120) { /* getting down to the floor is not a push-up */ ctx.pushups++; add('PUSHUP', p); }
      if (sel === 'SITUP') { const q = M.sit.push(-B.headY, t); if (q) add('SITUP', q); } if (sel === 'CRUNCH') { const q = M.crunch.push(-B.headY, t); if (q) add('CRUNCH', q); }
      if (sel === 'LEG_RAISE') { const q = M.leg.push(-B.ankY, t); if (q) add('LEG_RAISE', q); }
      if (sel === 'RUSSIAN_TWIST') { const x = (B.wLx + B.wRx) / 2 - B.hipX; for (const q of [M.twA.push(x, t), M.twB.push(-x, t)]) if (q) add('RUSSIAN_TWIST', q); }
      if (sel === 'BICYCLE_CRUNCH' || sel === 'MOUNTAIN_CLIMBER') for (const q of [M.cyA.push(B.kL, t), M.cyB.push(B.kR, t)]) if (q) add(sel, q);
      if (sel === 'SHOULDER_TAP') for (const q of [M.tapA.push(B.shY - B.wLy, t), M.tapB.push(B.shY - B.wRy, t)]) if (q) add('SHOULDER_TAP', q);
    }
    if (sel === 'PLANK_UP_DOWN' && !B.up) { const q = M.plank.push(B.shY, t); if (q) add('PLANK_UP_DOWN', q); }
    /* down to the floor and back up: a sprawl, or a burpee when the chest reached the floor or a jump follows */
    if (B.floor) ctx.deep = Math.max(ctx.deep || 0, B.headDrop);
    if (r && r.complete && ctx.deep) { ctx.pend = { r, t, deep: ctx.deep || r.size, n: ctx.pushups }; ctx.deep = 0; } if (B.floor === false && !M.down.active) { if (!ctx.pend) ctx.pushups = 0; }
    if (ctx.pend) { const jump = B.hipDrop < -0.18; if (jump || t - ctx.pend.t > 450 || M.down.active) { const burpee = jump || ctx.pend.deep > 2.9; if (ctx.pend.n < 2 || sel) add(sel === 'SPRAWL' || sel === 'BURPEE' ? sel : burpee ? 'BURPEE' : 'SPRAWL', { ...ctx.pend.r }, { looksLike: burpee ? 'BURPEE' : 'SPRAWL' }); ctx.pend = null; ctx.pushups = 0; } }
    return out;
  }
  return { push, reset, select(n) { if (n && !EXERCISES.includes(n)) throw new Error('Unknown exercise ' + n); sel = n || null; count = {}; last = {}; reset(); }, get selected() { return sel; }, get counts() { return { ...count }; }, params: P };
}
