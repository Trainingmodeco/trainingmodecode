// The opponent's brain. It sees only what a person would see, and reacts late on purpose.
import { random, canAct, NO_INPUT } from './sim.js';
import { MOVES, KICKS } from './moves.js';
export const LEVELS = {
  Rookie: { see: 20, block: .22, press: .022, heavy: .25, rush: .01 },
  Fighter: { see: 14, block: .5, press: .045, heavy: .4, rush: .04 },
  Champion: { see: 9, block: .78, press: .08, heavy: .5, rush: .12 },
};
// what each style likes to throw: far = at the end of its reach, near = close, leap = closing the distance, air = after a jump
export const KITS = {
  boxing: { far: ['cross', 'bodyJab', 'jab'], near: ['cross', 'hook', 'hook', 'uppercut', 'bodyHook', 'overhand'], leap: [], air: ['airCross', 'airJab'] },
  kickboxing: { far: ['kick', 'sideKick', 'lowKick', 'cross'], near: ['cross', 'hook', 'kick', 'lowKick', 'highKick', 'uppercut', 'spin'], leap: ['scissor', 'dive'], air: ['airKick', 'airCross', 'airJab'] },
  muaythai: { far: ['teep', 'kick'], near: ['elbow', 'elbow', 'upElbow', 'knee', 'hook', 'kick'], leap: ['flyKnee'], air: ['airKnee', 'airJab'] },
  mma: { far: ['kick', 'cross', 'shoot'], near: ['cross', 'hook', 'backfist', 'shoot', 'uppercut', 'kick'], leap: ['superman'], air: ['airKick', 'airCross'] },
};
export const createDummy = () => () => NO_INPUT; // practice: stands there and takes it
export function createCpu(i, level = 'Fighter') {
  const L = LEVELS[level] || LEVELS.Fighter; let plan = 'in', planT = 0, guard = 0, dodge = 0, judged = -1;
  const say = (press, x = 0, y = 0) => ({ x, y, guard: false, press }), pick = (s, list) => list[Math.floor(random(s) * list.length)];
  const kit = me => KITS[me.style], knows = me => [...kit(me).near, ...kit(me).far];
  const next = (s, me) => { const c = MOVES[me.move].chain.filter(n => n !== 'jab' && knows(me).includes(n) && !(s.fp && n === 'shoot')); return c.length && random(s) < L.heavy * 1.5 ? pick(s, c) : 'jab'; };
  return s => {
    const me = s.f[i], foe = s.f[1 - i], gap = Math.abs(foe.x - me.x);
    if (s.phase !== 'fight') return NO_INPUT;
    if (me.ground) return random(s) < (me.state === 'mount' ? .06 + L.press : .02 + L.press * .5) ? say('sq') : NO_INPUT;
    if (foe.state === 'attack' && gap < 260) { // decide once per attack, after the reaction delay
      const id = s.tick - foe.t; if (foe.t >= Math.min(L.see, MOVES[foe.move].hits[0].t - 1) && judged !== id) { judged = id; if (random(s) < L.block) { if (foe.move === 'shoot') { if (canAct(me)) return say('back'); } else if (me.style === 'boxing' && !KICKS.has(foe.move) && random(s) < .5) dodge = 3; else guard = 16; } }
    }
    if (dodge > 0) { dodge--; return { x: 0, y: -1, guard: false, press: null, lean: s.fp ? 2 : 0 }; }
    if (guard > 0) { guard--; return { x: 0, guard: true, press: null }; }
    if (--planT <= 0) { const r = random(s), tired = me.stam < me.stats.stam * .3; plan = tired ? 'out' : r < .62 ? 'in' : r < .82 ? 'hold' : 'out'; planT = 18 + random(s) * 34; }
    if (me.state === 'jump') return me.vy < 2 && gap < 205 && random(s) < L.press * 5 ? say(pick(s, kit(me).air)) : NO_INPUT;
    if (!canAct(me) && !(me.state === 'attack' && me.landed)) return NO_INPUT;
    if (me.state === 'attack') return random(s) < L.press * 3 ? say(next(s, me)) : NO_INPUT; // carry the string on
    if (gap < 190 && me.meter >= 100 && random(s) < L.rush) return say('rush');
    if (foe.y > 30 && gap < 170 && random(s) < L.block * .12) return say(me.style === 'muaythai' ? 'upElbow' : 'uppercut');
    const open = foe.state === 'broken' || (foe.state === 'attack' && foe.t > 20);
    if (gap < 215 && !me.gassed && random(s) < L.press * (open ? 4 : 1)) { const m = gap > 182 ? pick(s, kit(me).far) : random(s) >= L.heavy ? 'jab' : pick(s, kit(me).near); return say(s.fp && m === 'shoot' ? 'cross' : m); }
    if (gap > 300 && random(s) < .012) return say('dash');
    if (!s.fp && gap > 210 && gap < 340 && !me.gassed && random(s) < L.press * .22) return random(s) < .6 || !kit(me).leap.length ? say(null, me.face, 1) : say(pick(s, kit(me).leap));
    return { x: plan === 'in' && gap > 150 ? me.face : plan === 'out' && gap < 300 ? -me.face : 0, guard: false, press: null };
  };
}
