// The fight itself. No drawing, no sound, no clock: same state + same inputs = same result.
// State is plain JSON, so any view (side-on, first person) can draw it and it can be saved mid-fight.
import { MOVES, lengthOf } from './moves.js';

export const WORLD = { w: 1080, near: 104, far: 470, edge: 90 };
export const RULES = { round: 45 * 60, wins: 1, intro: 66, over: 170, hp: 100 }; // the opening bout: one short round
export const WALK = { forward: 3.1, back: 2.5 };
export const NO_INPUT = { x: 0, guard: false, press: null };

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
const fighter = (x, face, stats) => ({ x, face, stats, hp: RULES.hp, stam: stats.stam, meter: 0, wins: 0,
  state: 'idle', t: 0, move: null, landed: 0, vx: 0, stun: 0, buf: null, bufT: 0, combo: 0, gassed: false });

export function createMatch({ seed = 1, profiles = [], wins = RULES.wins, ticks = RULES.round } = {}) {
  return { tick: 0, rng: seed >>> 0 || 1, phase: 'intro', phaseT: 0, round: 1, wins, ticks, clock: ticks, freeze: 0, winner: null, last: null,
    f: [fighter(WORLD.w / 2 - 170, 1, statsFrom(profiles[0])), fighter(WORLD.w / 2 + 170, -1, statsFrom(profiles[1]))] };
}
export function random(s) { s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0; return s.rng / 4294967296; }

const set = (f, state) => { f.state = state; f.t = 0; };
const FREE = new Set(['idle', 'walk', 'guard']);
export const canAct = f => FREE.has(f.state);

function begin(f, name, out, i) {
  const m = MOVES[name]; if (!m) return false;
  if (m.spend && f.meter < m.spend) return false;
  if (f.gassed && name === 'kick') return false;
  f.meter -= m.spend || 0; f.stam = Math.max(0, f.stam - m.cost); if (!f.stam) f.gassed = true;
  f.move = name; f.landed = 0; set(f, 'attack'); out.push({ type: m.spend ? 'super' : 'swing', i, move: name }); return m;
}
function act(s, f, i, input, out) {
  if (input.press) { f.buf = input.press; f.bufT = 9; } else if (f.bufT && !--f.bufT) f.buf = null;
  const m = f.move && MOVES[f.move], chain = f.state === 'attack' && f.landed > 0 && m.chain.includes(f.buf) && f.combo < f.stats.combo && f.t > m.hits[0].t + 2;
  if (f.buf && (canAct(f) || chain)) {
    const cmd = f.buf; f.buf = null; f.bufT = 0;
    if (cmd === 'dash' || cmd === 'back') { if (!f.gassed) { f.stam = Math.max(0, f.stam - 9); set(f, cmd); out.push({ type: 'dash', i }); return; } }
    else { const got = begin(f, cmd, out, i); if (got) { if (got.flash) s.freeze = got.flash; return; } }
  }
  if (canAct(f)) {
    const want = input.guard ? 'guard' : input.x ? 'walk' : 'idle'; if (f.state !== want) set(f, want);
    f.vx = want === 'walk' ? (Math.sign(input.x) === f.face ? WALK.forward : -WALK.back) * f.face * (f.gassed ? .65 : 1) : 0;
  }
}
function advance(f) {
  f.t++;
  if (f.state === 'attack') {
    const m = MOVES[f.move]; f.vx = m.step && f.t >= m.step.from && f.t < m.step.to ? m.step.v * f.face : 0;
    if (f.t >= lengthOf(m)) { f.move = null; set(f, 'idle'); }
  } else if (f.state === 'dash') { f.vx = f.face * (f.t < 11 ? 10 : 0); if (f.t > 13) set(f, 'idle'); }
  else if (f.state === 'back') { f.vx = -f.face * (f.t < 12 ? 9 : 0); if (f.t > 17) set(f, 'idle'); }
  else if (f.state === 'hurt' || f.state === 'blockstun' || f.state === 'broken') { f.vx *= .82; if (--f.stun <= 0) set(f, 'idle'); }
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
    if (Math.abs(b.x - a.x) > h.reach * (1 + a.stats.reach) || safe(b)) continue;
    a.landed |= 1 << n; const x = b.x - a.face * 18;
    if (b.state === 'guard' || b.state === 'blockstun') {
      b.stam = Math.max(0, b.stam - h.guard); b.meter = Math.min(100, b.meter + 4); a.meter = Math.min(100, a.meter + 3 * a.stats.meter); b.vx = a.face * h.push * 1.1; a.combo = 0;
      if (!b.stam) { b.gassed = true; b.stun = 52; set(b, 'broken'); s.freeze = 9; out.push({ type: 'break', i, x }); }
      else { b.stun = 11; set(b, 'blockstun'); s.freeze = 3; out.push({ type: 'block', i, x, heavy: h.heavy }); }
      continue;
    }
    if (b.state === 'attack' && MOVES[b.move].armor > b.t) { out.push({ type: 'block', i, x }); continue; }
    const counter = b.state === 'attack' && !b.landed, stringing = b.state === 'hurt' || b.state === 'broken';
    a.combo = stringing ? a.combo + 1 : 1;
    const dmg = h.dmg * a.stats.dmg * (a.gassed ? .6 : 1) * (counter ? 1.25 : 1) * (a.combo > 1 ? a.stats.comboDmg * Math.max(.5, 1 - .1 * (a.combo - 1)) : 1);
    b.hp = Math.max(0, b.hp - dmg); b.move = null; b.vx = a.face * h.push; b.stun = h.stun + (counter ? 6 : 0);
    a.meter = Math.min(100, a.meter + (m.spend ? 0 : m.meter * a.stats.meter)); b.meter = Math.min(100, b.meter + dmg * .7);
    if (b.hp <= 0) { set(b, 'ko'); b.vx = a.face * 9; s.freeze = 22; } else { set(b, h.down ? 'down' : 'hurt'); s.freeze = h.heavy ? 9 : 5; }
    out.push({ type: 'hit', i, x, heavy: !!h.heavy, counter, combo: a.combo, dmg, ko: b.hp <= 0 });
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

// One tick. Changes s and returns what happened, for sound and effects.
export function step(s, inputs) {
  const out = []; s.tick++;
  if (s.freeze > 0) { s.freeze--; s.f.forEach((f, i) => { const p = inputs[i]?.press; if (p) { f.buf = p; f.bufT = 9; } }); return out; }
  s.phaseT++;
  if (s.phase === 'match') return out;
  if (s.phase === 'intro') { if (s.phaseT === 1) out.push({ type: 'round', round: s.round }); if (s.phaseT >= RULES.intro) { s.phase = 'fight'; s.phaseT = 0; out.push({ type: 'fight' }); } return out; }
  const live = s.phase === 'fight';
  s.f.forEach((f, i) => act(s, f, i, live ? inputs[i] || NO_INPUT : NO_INPUT, out));
  if (s.freeze) return out;
  s.f.forEach(advance); if (live) { strike(s, s.f[0], 0, out); strike(s, s.f[1], 1, out); }
  spacing(s);
  s.f.forEach((f, i) => { if (canAct(s.f[1 - i]) && f.state !== 'attack') f.combo = 0; });
  if (live) {
    s.clock--; if (s.f.some(f => f.hp <= 0)) endRound(s, out, 'KO'); else if (s.clock <= 0) endRound(s, out, 'TIME');
  } else if (s.phaseT >= RULES.over) nextRound(s, out);
  return out;
}
