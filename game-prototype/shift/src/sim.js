// The fight itself. No drawing, no sound, no clock: same state + same inputs = same result.
// State is plain JSON, so any view (side-on, first person) can draw it and it can be saved mid-fight.
import { MOVES, COMMANDS, KICKS, POV, SUPER, lengthOf } from './moves.js';

export const WORLD = { w: 1080, near: 104, far: 470, edge: 90 };
export const RULES = { round: 45 * 60, wins: 1, intro: 66, over: 170, hp: 100 }; // the opening bout: one short round
export const WALK = { forward: 3.1, back: 2.5 };
export const PARRY = { window: 16, miss: 21, done: 13, late: 7 }; // ticks: how long it catches, the cost of guessing wrong, the recovery, and the grace after a block
export const JUMP = { crouch: 4, vy: 15.2, v: 4.6, gravity: .8 };
// x and y are the stick (y up is 1). press is a button (sq, x, o, tri), dash, back, or the name of a strike.
export const NO_INPUT = { x: 0, y: 0, guard: false, press: null };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// The app's fighterProfile.js output -> this game's numbers. No profile = an even fighter.
export function statsFrom(profile) {
  const d = profile?.derived;
  if (!d) return { dmg: 1, stam: 100, regen: 0.34, meter: 1, reach: 0, combo: 5, comboDmg: 1 };
  return {
    dmg: clamp(d.strikeDamageMultiplier, .7, 1.8), stam: clamp(55 + d.staminaPoolSeconds * 1.5, 70, 145),
    regen: clamp(.2 + d.staminaRegenPerSecond * .09, .2, .5), meter: clamp(d.hitXpMultiplier, 1, 2.5),
    reach: clamp(d.strikeRangeBonus, 0, .15), combo: clamp(d.maxComboLength, 3, 12), comboDmg: clamp(d.comboDamageMultiplier, 1, 1.6),
  };
}
const fighter = (x, face, stats) => ({ x, y: 0, vy: 0, jx: 0, lag: 0, spinT: 0, face, stats, hp: RULES.hp, stam: stats.stam, meter: 0, wins: 0,
  state: 'idle', t: 0, move: null, landed: 0, vx: 0, stun: 0, buf: null, bufT: 0, combo: 0, gassed: false, calm: 0, diag: 0, low: 0, caught: null, checked: false });

export function createMatch({ seed = 1, profiles = [], wins = RULES.wins, ticks = RULES.round, practice = false, cinematic = false } = {}) {
  const s = { tick: 0, practice, cinematic, super: null, rng: seed >>> 0 || 1, phase: 'intro', phaseT: 0, round: 1, wins, ticks, clock: ticks, freeze: 0, winner: null, last: null,
    f: [fighter(WORLD.w / 2 - 170, 1, statsFrom(profiles[0])), fighter(WORLD.w / 2 + 170, -1, statsFrom(profiles[1]))] };
  if (practice) s.f[0].meter = 100;
  return s;
}
export function random(s) { s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0; return s.rng / 4294967296; }

const set = (f, state) => { f.state = state; f.t = 0; };
const FREE = new Set(['idle', 'walk', 'guard']);
export const canAct = f => FREE.has(f.state);

function begin(f, name, out, i) {
  const m = MOVES[name]; if (!m) return false;
  if (m.spend && f.meter < m.spend) return false;
  if (f.gassed && m.needsWind) return false;
  f.meter -= m.spend || 0; f.stam = Math.max(0, f.stam - m.cost); if (!f.stam) f.gassed = true;
  f.move = name; f.landed = 0; set(f, 'attack'); out.push({ type: m.spend ? 'super' : 'swing', i, move: name }); return m;
}
// A press is remembered for 9 ticks with the direction held at that moment.
// Down-forward still counts for a moment after the thumb leaves it, so the superman punch does not need a perfect diagonal.
// Down, then forward counts too, so both "hold down-forward" and "roll down to forward" work.
const pointing = (f, input) => { const fwd = Math.sign(input.x || 0) === f.face; if (fwd && (input.y < 0 || f.low)) f.diag = 13; else if (f.diag) f.diag--; if (input.y < 0) f.low = 10; else if (f.low) f.low--; };
function remember(f, input) { const d = f.diag > 0 && !!COMMANDS.downForward[input.press]; f.buf = { press: input.press, forward: d || Math.sign(input.x || 0) === f.face, down: d || input.y < 0 }; f.bufT = 9; }
export function commandFor(f, { press, forward, down }) {
  const C = COMMANDS; if (!(press in C.stand)) return press;
  if (f.state === 'jump') return (down && C.airDown[press]) || C.air[press];
  if (f.spinT && C.afterBackStep[press]) return C.afterBackStep[press];
  const fwd = forward || f.state === 'dash';
  return (fwd && down && C.downForward[press]) || (fwd && C.forward[press]) || C.stand[press];
}
function allowed(f, cmd) {
  const m = MOVES[cmd]; if (!m) return canAct(f);
  if (f.state === 'jump') return !!m.air; if (m.air) return false;
  if (canAct(f) || (f.state === 'parry' && f.caught && f.t > 2) || (f.state === 'dash' && f.t > 3) || (f.state === 'back' && cmd === 'spin' && f.t > 4)) return true;
  const now = f.state === 'attack' && MOVES[f.move]; return !!now && f.landed > 0 && now.chain.includes(cmd) && f.combo < f.stats.combo && f.t > now.hits[0].t + 2;
}
// Parry: hold guard, wait for the strike, press any attack. Punches are swatted aside, kicks meet a raised knee, and the attacker stumbles.
const threat = (s, f, i) => { const a = s.f[1 - i], m = a.state === 'attack' && MOVES[a.move]; if (!m) return null; const h = m.hits.at(-1); return a.t < h.t + h.len && Math.abs(a.x - f.x) < h.reach * (1 + a.stats.reach) + 90 ? a : null; };
function parried(s, a, b, i, out) { // i: who parried
  const kick = KICKS.has(a.move); a.move = null; a.stun = 36; a.combo = 0; set(a, 'stumble'); a.vx = -a.face * 9; if (a.y > 0) a.vy = Math.max(a.vy, 3);
  set(b, 'parry'); b.caught = kick ? 'kick' : 'punch'; b.vx = 0; b.buf = null; b.bufT = 0; b.meter = Math.min(100, b.meter + 12 * b.stats.meter); b.stam = Math.min(b.stats.stam, b.stam + 10);
  s.freeze = 11; out.push({ type: 'parry', i, kick, x: b.x + b.face * 58, y: kick ? 130 : 225 });
}
function act(s, f, i, input, out) {
  pointing(f, input); const attacks = !!input.press && !['dash', 'back'].includes(input.press) && !(['tri', 'rush'].includes(input.press) && f.meter >= 100), coming = attacks && threat(s, f, i);
  if (coming && input.guard && canAct(f)) { set(f, 'parry'); f.caught = null; f.checked = KICKS.has(coming.move); f.vx = 0; f.buf = null; f.bufT = 0; return; }
  if (f.state === 'blockstun' && f.t <= PARRY.late && (attacks || (f.buf && f.buf.press !== 'dash' && f.buf.press !== 'back')) && s.f[1 - i].state === 'attack') return parried(s, s.f[1 - i], f, i, out);
  if (input.press) remember(f, input); else if (f.bufT && !--f.bufT) f.buf = null;
  const cmd = f.buf && commandFor(f, f.buf);
  if (cmd && allowed(f, cmd)) {
    f.buf = null; f.bufT = 0;
    if (cmd === 'dash' || cmd === 'back') { if (!f.gassed) { f.stam = Math.max(0, f.stam - 9); set(f, cmd); if (cmd === 'back') f.spinT = 30; out.push({ type: 'dash', i }); return; } }
    else if (cmd === 'rush' && s.cinematic) { if (f.meter >= 100) { charge(s, i, out); return; } }
    else { const got = begin(f, cmd, out, i); if (got) { if (got.flash) s.freeze = got.flash; return; } }
  }
  if (canAct(f) && input.y > 0) { set(f, 'crouch'); f.jx = Math.sign(input.x || 0); f.vx = 0; return; }
  if (canAct(f)) {
    const want = input.guard ? 'guard' : input.x ? 'walk' : 'idle'; if (f.state !== want) set(f, want);
    f.vx = want === 'walk' ? (Math.sign(input.x) === f.face ? WALK.forward : -WALK.back) * f.face * (f.gassed ? .65 : 1) : 0;
  }
}
function advance(f) {
  f.t++; if (f.spinT) f.spinT--;
  let touched = false; if (f.y > 0 || f.vy > 0) { f.y += f.vy; f.vy -= JUMP.gravity; if (f.y <= 0) { f.y = f.vy = 0; touched = true; } }
  const land = lag => { f.move = null; f.vx = 0; f.lag = lag; set(f, 'land'); };
  if (f.state === 'attack') {
    const m = MOVES[f.move], up = m.leap || m.air;
    if (!up) f.vx = m.step && f.t >= m.step.from && f.t < m.step.to ? m.step.v * f.face : 0;
    if (f.t === m.leap?.t) { f.vy = m.leap.vy; f.vx = m.leap.v * f.face; } else if (m.leap && f.t < m.leap.t) f.vx = 0;
    if (f.t === m.dive?.t && !touched) { f.vy = m.dive.vy; f.vx = m.dive.v * f.face; }
    if (touched) land(m.lag || 6); else if (f.t >= lengthOf(m)) { f.move = null; set(f, f.y > 0 ? 'jump' : 'idle'); }
  } else if (f.state === 'crouch') { if (f.t >= JUMP.crouch) { f.vy = JUMP.vy; f.vx = f.jx * JUMP.v; set(f, 'jump'); } }
  else if (f.state === 'jump') { if (touched) land(4); }
  else if (f.state === 'land') { if (f.t >= f.lag) set(f, 'idle'); } else if (f.state === 'dash') { f.vx = f.face * (f.t < 11 ? 10 : 0); if (f.t > 13) set(f, 'idle'); }
  else if (f.state === 'back') { f.vx = -f.face * (f.t < 12 ? 9 : 0); if (f.t > 17) set(f, 'idle'); }
  else if (f.state === 'hurt' || f.state === 'blockstun' || f.state === 'broken') { f.vx *= .82; if (--f.stun <= 0) set(f, 'idle'); }
  else if (f.state === 'stumble') { f.vx *= .88; if (--f.stun <= 0 && f.y <= 0) set(f, 'idle'); }
  else if (f.state === 'parry') { f.vx = 0; if (f.t > (f.caught ? PARRY.done : PARRY.miss)) set(f, 'idle'); }
  else if (f.state === 'down') { f.vx *= .9; if (f.t > 62) set(f, 'rise'); }
  else if (f.state === 'rise') { f.vx = 0; if (f.t > 20) set(f, 'idle'); }
  else if (f.state === 'ko') f.vx *= .92;
  const rest = f.state === 'attack' ? 0 : f.state === 'guard' ? .4 : 1;
  f.stam = Math.min(f.stats.stam, f.stam + f.stats.regen * rest); if (f.gassed && f.stam > f.stats.stam * .4) f.gassed = false;
}
const safe = f => f.state === 'down' || f.state === 'rise' || f.state === 'ko' || (f.state === 'back' && f.t < 9);

function strike(s, a, i, out) {
  if (a.state !== 'attack') return; const b = s.f[1 - i], m = MOVES[a.move];
  for (let n = 0; n < m.hits.length; n++) {
    const h = m.hits[n]; if (a.t < h.t || a.t >= h.t + h.len || a.landed & (1 << n)) continue;
    if (Math.abs(b.x - a.x) > h.reach * (1 + a.stats.reach) || Math.abs(b.y - a.y) > (h.tall ?? 100) || safe(b)) continue;
    if (b.state === 'parry' && !b.caught && b.t < PARRY.window) return parried(s, a, b, 1 - i, out);
    a.landed |= 1 << n; const x = b.x - a.face * 18, y = a.y + (h.y ?? 200);
    if (b.state === 'guard' || b.state === 'blockstun') {
      b.stam = Math.max(0, b.stam - h.guard); b.meter = Math.min(100, b.meter + 4); a.meter = Math.min(100, a.meter + 3 * a.stats.meter); b.vx = a.face * h.push * 1.1; a.combo = 0;
      if (!b.stam) { b.gassed = true; b.stun = 52; set(b, 'broken'); s.freeze = 9; out.push({ type: 'break', i, x, y }); }
      else { b.stun = 11; b.checked = KICKS.has(a.move); set(b, 'blockstun'); s.freeze = 3; out.push({ type: 'block', i, x, y, heavy: h.heavy }); }
      continue;
    }
    if (b.state === 'attack' && MOVES[b.move].armor > b.t) { out.push({ type: 'block', i, x, y }); continue; }
    const counter = b.state === 'attack' && !b.landed, stringing = b.state === 'hurt' || b.state === 'broken';
    a.combo = stringing ? a.combo + 1 : 1;
    const dmg = h.dmg * a.stats.dmg * (a.gassed ? .6 : 1) * (counter ? 1.25 : 1) * (a.combo > 1 ? a.stats.comboDmg * Math.max(.5, 1 - .1 * (a.combo - 1)) : 1);
    b.hp = Math.max(0, b.hp - dmg); b.move = null; b.vx = a.face * h.push; b.stun = h.stun + (counter ? 6 : 0);
    a.meter = Math.min(100, a.meter + (m.spend ? 0 : m.meter * a.stats.meter)); b.meter = Math.min(100, b.meter + dmg * .7);
    if (b.hp <= 0 && !s.practice) { set(b, 'ko'); b.vx = a.face * 9; s.freeze = 22; } else { if (b.y > 0) b.vy = Math.max(b.vy, 4); set(b, h.down || b.y > 0 || b.hp <= 0 ? 'down' : 'hurt'); s.freeze = h.heavy ? 9 : 5; }
    out.push({ type: 'hit', i, x, y, move: a.move, heavy: !!h.heavy, counter, combo: a.combo, dmg, ko: b.hp <= 0 && !s.practice });
  }
}
function spacing(s) {
  const [a, b] = s.f; for (const f of s.f) f.x = clamp(f.x + f.vx, WORLD.edge, WORLD.w - WORLD.edge);
  const down = f => f.state === 'down' || f.state === 'ko';
  if (!down(a) && !down(b) && b.x - a.x < WORLD.near) { // fighters never swap sides
    const push = (WORLD.near - (b.x - a.x)) / 2; a.x -= push; b.x += push;
    if (a.x < WORLD.edge) { b.x += WORLD.edge - a.x; a.x = WORLD.edge; } if (b.x > WORLD.w - WORLD.edge) { a.x -= b.x - (WORLD.w - WORLD.edge); b.x = WORLD.w - WORLD.edge; }
  }
  if (b.x - a.x > WORLD.far) { const pull = (b.x - a.x - WORLD.far) / 2; a.x += pull; b.x -= pull; }
}
function endRound(s, out, how) {
  const [a, b] = s.f, d = a.hp / RULES.hp - b.hp / RULES.hp, w = Math.abs(d) < .001 ? null : d > 0 ? 0 : 1;
  if (w !== null) s.f[w].wins++; s.last = { how, winner: w, perfect: w !== null && s.f[w].hp === RULES.hp };
  s.phase = 'over'; s.phaseT = 0; out.push({ type: 'round-end', ...s.last });
}
function nextRound(s, out) {
  const done = s.f.findIndex(f => f.wins >= s.wins);
  if (done >= 0) { s.phase = 'match'; s.phaseT = 0; s.winner = done; out.push({ type: 'match-end', winner: done }); return; }
  s.round++; s.phase = 'intro'; s.phaseT = 0; s.clock = s.ticks; s.freeze = 0;
  s.f = s.f.map((f, i) => ({ ...fighter(WORLD.w / 2 + (i ? 170 : -170), f.face, f.stats), wins: f.wins, meter: f.meter }));
}

// Practice: no clock, no knockout. The player's super is always ready, and health comes back once a fighter is left alone.
const CALM = 70, busy = f => ['stumble', 'hurt', 'down', 'blockstun', 'broken'].includes(f.state);
function keepPractising(s) {
  s.f[0].meter = 100;
  for (const f of s.f) { f.calm = busy(f) ? 0 : f.calm + 1; if (f.state === 'rise' && f.hp <= 0) f.hp = RULES.hp; else if (f.calm > CALM) f.hp = Math.min(RULES.hp, f.hp + 4); }
}

// The super. The face slides in (charge). Then the player fights in first person for about four seconds (pov), and the last strike
// burns in slow motion (finish). The opponent's super keeps its side view after the charge, so it can still be blocked or parried.
function charge(s, i, out) {
  const f = s.f[i]; f.meter -= 100; f.move = null; f.vx = 0; f.buf = null; f.bufT = 0; set(f, 'idle');
  s.super = { i, phase: 'charge', t: 0, left: SUPER.time, n: 0, sum: 0, last: null, buf: null, spin: 0, stop: 0, hit: null, react: 0, reactT: 99 }; out.push({ type: 'super', i, move: 'rush' });
}
export function povCommand(S, f, { press, x = 0, y = 0 }) {
  const C = COMMANDS, fwd = Math.sign(x) === f.face; if (POV[press]) return press; if (press === 'tri') return 'superman'; if (!(press in C.stand)) return null;
  if (y > 0) return C.air[press]; if (S.spin && C.afterBackStep[press]) return C.afterBackStep[press];
  return (((fwd && y < 0) || f.diag > 0) && C.downForward[press]) || (fwd && C.forward[press]) || C.stand[press];
}
function land(s, S, me, foe, out) {
  const m = POV[S.hit.move], end = S.phase === 'finish', dmg = (end ? SUPER.finish : SUPER.rate * (m.at + 4)) * me.stats.dmg;
  S.hit.landed = true; S.n++; const was = foe.hp; foe.hp = Math.max(end ? 0 : Math.min(1, was), was - dmg); S.sum += was - foe.hp; S.react = end ? 5 : m.react; S.reactT = 0; S.stop = end ? 0 : m.at > 6 ? 3 : 1;
  out.push({ type: 'pov-hit', i: S.i, move: S.hit.move, n: S.n, heavy: m.at > 6, finish: end, dmg, sum: S.sum });
}
function stepSuper(s, input, out) {
  const S = s.super, me = s.f[S.i], foe = s.f[1 - S.i]; S.t++;
  if (S.phase === 'charge') {
    if (S.t < SUPER.charge) return;
    if (S.i === 0) { S.phase = 'pov'; S.t = 0; out.push({ type: 'pov' }); } else { s.super = null; me.move = 'rush'; me.landed = 0; set(me, 'attack'); }
    return;
  }
  pointing(me, input); S.reactT++; if (S.spin) S.spin--; if (input.press === 'back') S.spin = 30;
  const cmd = input.press && povCommand(S, me, input); if (cmd) S.buf = cmd;
  if (S.stop) { S.stop--; return; }
  if (S.phase === 'pov') S.left--;
  const h = S.hit;
  if (h) {
    const m = POV[h.move], end = S.phase === 'finish'; h.t += end && (!h.landed || S.t < 16) ? SUPER.slow : 1;
    if (!h.landed && h.t >= m.at) { land(s, S, me, foe, out); if (end) S.t = 0; }
    if (end) { if (h.landed && S.t >= SUPER.hold) closeSuper(s, me, foe, out); return; }
    if (h.t >= m.len) S.hit = null;
  }
  const free = !S.hit || (S.hit.landed && S.hit.t > POV[S.hit.move].at + 4), last = S.left <= SUPER.call;
  if (free && (S.buf || S.left <= 0)) {
    const move = S.buf || S.last || 'cross'; S.buf = null; S.hit = { move, t: 0, landed: false }; S.last = move;
    if (last) { S.phase = 'finish'; S.t = 0; } out.push({ type: 'pov-swing', move, finish: last });
  }
}
function closeSuper(s, me, foe, out) {
  out.push({ type: 'pov-end', sum: s.super.sum });
  const mid = clamp((me.x + foe.x) / 2, WORLD.edge + 110, WORLD.w - WORLD.edge - 110); me.x = mid - me.face * 95; foe.x = mid + me.face * 95; me.y = foe.y = me.vy = foe.vy = 0; me.vx = 0;
  me.move = foe.move = null; set(me, 'idle'); foe.vx = me.face * 12; set(foe, foe.hp <= 0 && !s.practice ? 'ko' : 'down'); s.super = null;
}

// One tick. Changes s and returns what happened, for sound and effects.
export function step(s, inputs) {
  const out = []; s.tick++;
  if (s.super) { stepSuper(s, inputs[s.super.i] || NO_INPUT, out); return out; }
  if (s.freeze > 0) { s.freeze--; s.f.forEach((f, i) => { if (inputs[i]?.press) remember(f, inputs[i]); }); return out; }
  s.phaseT++;
  if (s.phase === 'match') return out;
  if (s.phase === 'intro') { if (s.phaseT === 1) out.push({ type: 'round', round: s.round }); if (s.phaseT >= RULES.intro) { s.phase = 'fight'; s.phaseT = 0; out.push({ type: 'fight' }); } return out; }
  const live = s.phase === 'fight';
  s.f.forEach((f, i) => act(s, f, i, live ? inputs[i] || NO_INPUT : NO_INPUT, out));
  if (s.freeze || s.super) return out;
  s.f.forEach(advance); if (live) { strike(s, s.f[0], 0, out); strike(s, s.f[1], 1, out); }
  spacing(s);
  s.f.forEach((f, i) => { if (canAct(s.f[1 - i]) && f.state !== 'attack') f.combo = 0; });
  if (live && s.practice) keepPractising(s);
  else if (live) {
    s.clock--; if (s.f.some(f => f.hp <= 0)) endRound(s, out, 'KO'); else if (s.clock <= 0) endRound(s, out, 'TIME');
  } else if (s.phaseT >= RULES.over) nextRound(s, out);
  return out;
}
