// The opponent's brain. It sees only what a person would see, and reacts late on purpose.
import { random, canAct, NO_INPUT } from './sim.js';
import { MOVES } from './moves.js';
export const LEVELS = {
  Rookie: { see: 20, block: .22, press: .022, heavy: .25, rush: .01 },
  Fighter: { see: 14, block: .5, press: .045, heavy: .4, rush: .04 },
  Champion: { see: 9, block: .78, press: .08, heavy: .5, rush: .12 },
};
export function createCpu(i, level = 'Fighter') {
  const L = LEVELS[level] || LEVELS.Fighter; let plan = 'in', planT = 0, guard = 0, judged = -1;
  const next = (s, me) => me.move === 'hook' ? 'kick' : random(s) < L.heavy ? 'hook' : 'jab';
  return s => {
    const me = s.f[i], foe = s.f[1 - i], gap = Math.abs(foe.x - me.x);
    if (s.phase !== 'fight') return NO_INPUT;
    if (foe.state === 'attack' && gap < 260) { // decide once per attack, after the reaction delay
      const id = s.tick - foe.t; if (foe.t >= Math.min(L.see, MOVES[foe.move].hits[0].t - 1) && judged !== id) { judged = id; if (random(s) < L.block) guard = 16; }
    }
    if (guard > 0) { guard--; return { x: 0, guard: true, press: null }; }
    if (--planT <= 0) { const r = random(s), tired = me.stam < me.stats.stam * .3; plan = tired ? 'out' : r < .62 ? 'in' : r < .82 ? 'hold' : 'out'; planT = 18 + random(s) * 34; }
    if (!canAct(me) && !(me.state === 'attack' && me.landed)) return NO_INPUT;
    if (me.state === 'attack') return random(s) < L.press * 3 ? { x: 0, guard: false, press: next(s, me) } : NO_INPUT; // carry the string on
    if (gap < 190 && me.meter >= 100 && random(s) < L.rush) return { x: 0, guard: false, press: 'rush' };
    const open = foe.state === 'broken' || (foe.state === 'attack' && foe.t > 20);
    if (gap < 215 && !me.gassed && random(s) < L.press * (open ? 4 : 1)) return { x: 0, guard: false, press: gap > 182 ? 'kick' : random(s) >= L.heavy ? 'jab' : random(s) < .6 ? 'hook' : 'kick' };
    if (gap > 300 && random(s) < .012) return { x: 0, guard: false, press: 'dash' };
    return { x: plan === 'in' && gap > 150 ? me.face : plan === 'out' && gap < 300 ? -me.face : 0, guard: false, press: null };
  };
}
