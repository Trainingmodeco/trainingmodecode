// The opponent's brain. It sees only what a person would see, and reacts late on purpose.
import { random, canAct, NO_INPUT } from './sim.js';
import { MOVES } from './moves.js';
export const LEVELS = {
  Rookie: { see: 20, block: .22, press: .022, heavy: .25, rush: .01 },
  Fighter: { see: 14, block: .5, press: .045, heavy: .4, rush: .04 },
  Champion: { see: 9, block: .78, press: .08, heavy: .5, rush: .12 },
};
export const createDummy = () => () => NO_INPUT; // practice: stands there and takes it
export function createCpu(i, level = 'Fighter') {
  const L = LEVELS[level] || LEVELS.Fighter; let plan = 'in', planT = 0, guard = 0, judged = -1;
  const say = (press, x = 0, y = 0) => ({ x, y, guard: false, press }), pick = (s, list) => list[Math.floor(random(s) * list.length)];
  const next = (s, me) => { const c = MOVES[me.move].chain.filter(n => n !== 'rush' && n !== 'jab'); return c.length && random(s) < L.heavy * 1.5 ? pick(s, c) : 'jab'; };
  return s => {
    const me = s.f[i], foe = s.f[1 - i], gap = Math.abs(foe.x - me.x);
    if (s.phase !== 'fight') return NO_INPUT;
    if (foe.state === 'attack' && gap < 260) { // decide once per attack, after the reaction delay
      const id = s.tick - foe.t; if (foe.t >= Math.min(L.see, MOVES[foe.move].hits[0].t - 1) && judged !== id) { judged = id; if (random(s) < L.block) guard = 16; }
    }
    if (guard > 0) { guard--; return { x: 0, guard: true, press: null }; }
    if (--planT <= 0) { const r = random(s), tired = me.stam < me.stats.stam * .3; plan = tired ? 'out' : r < .62 ? 'in' : r < .82 ? 'hold' : 'out'; planT = 18 + random(s) * 34; }
    if (me.state === 'jump') return me.vy < 2 && gap < 205 && random(s) < L.press * 5 ? say(pick(s, ['airKick', 'airCross', 'airJab'])) : NO_INPUT;
    if (!canAct(me) && !(me.state === 'attack' && me.landed)) return NO_INPUT;
    if (me.state === 'attack') return random(s) < L.press * 3 ? say(next(s, me)) : NO_INPUT; // carry the string on
    if (gap < 190 && me.meter >= 100 && random(s) < L.rush) return say('rush');
    if (foe.y > 30 && gap < 170 && random(s) < L.block * .12) return say('uppercut');
    const open = foe.state === 'broken' || (foe.state === 'attack' && foe.t > 20);
    if (gap < 215 && !me.gassed && random(s) < L.press * (open ? 4 : 1)) return say(gap > 182 ? pick(s, ['kick', 'teep', 'cross']) : random(s) >= L.heavy ? 'jab' : pick(s, ['cross', 'hook', 'hook', 'uppercut', 'kick', 'spin']));
    if (gap > 300 && random(s) < .012) return say('dash');
    if (gap > 210 && gap < 340 && !me.gassed && random(s) < L.press * .22) return random(s) < .6 ? say(null, me.face, 1) : say(pick(s, ['superman', 'dive']));
    return { x: plan === 'in' && gap > 150 ? me.face : plan === 'out' && gap < 300 ? -me.face : 0, guard: false, press: null };
  };
}
