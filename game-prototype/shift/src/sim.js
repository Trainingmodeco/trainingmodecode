// The fight itself. No drawing, no sound, no clock: same state + same inputs = same result.
// State is plain JSON, so any view (side-on, first person) can draw it and it can be saved mid-fight.
import { MOVES, STYLES, ORDER, KICKS, POV, SUPER, lengthOf } from './moves.js'; import { lockedFor, shareOf, INSTEAD, LEARNED } from './card.js';

export const WORLD = { w: 1080, near: 104, far: 470, fpFar: 270, edge: 90 };
export const RULES = { round: 45 * 60, wins: 1, intro: 66, over: 170, hp: 100 }; // the opening bout: one short round
export const WALK = { forward: 3.1, back: 2.5 };
export const PARRY = { window: 16, miss: 21, done: 13, late: 7, check: 30 }; // ticks: how long it catches, the cost of guessing wrong, the recovery, the grace after a block, and how long a raised knee (camera, check) waits for the kick
export const WEAVE = { from: 2, to: 19, len: 25, cost: 3, counter: 1.3, open: 42 }; // punches miss between from and to. A strike within `open` ticks of making one miss hits harder
export const GROUND = { time: 150, gap: 13, most: 4, dmg: 4, escape: 6 }; // after a takedown: how long it lasts, ticks between punches, how many, and the presses that get you out
export const FP = { close: 130, foe: 85 }; // first person: a strike from too far away steps in, at most this far. The opponent less, so stepping back is a way out
export const JUMP = { crouch: 4, vy: 15.2, v: 4.6, gravity: .8 };
// x and y are the stick (y up is 1). press is a button (sq, x, o, tri), dash, back, style (next style), check (knee up), or the name of a strike.
// lean (first person only): -1 left, 1 right, 2 duck.
export const NO_INPUT = { x: 0, y: 0, guard: false, press: null };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// A fighter card (card.js) -> this game's numbers. No card = an even fighter with every move open.
// TOP is a fully trained fighter. Training only adds: the lowest card is the even fighter.
const EVEN = { dmg: 1, stam: 100, regen: .34, meter: 1, reach: 0, combo: 5, comboDmg: 1, tough: 1, wind: 0 };
const TOP = { dmg: ['power', 1.26], comboDmg: ['speed', 1.7], combo: ['speed', 10], stam: ['stamina', 140], wind: ['stamina', 21], meter: ['technique', 2.1], reach: ['technique', .12], regen: ['grit', .46], tough: ['grit', .87] };
export function statsFrom(card) {
  const o = { ...EVEN, learned: card?.learned || [], locked: lockedFor(card) }; if (!card) return o;
  for (const [k, [stat, top]] of Object.entries(TOP)) o[k] = EVEN[k] + (top - EVEN[k]) * shareOf(card.stats[stat]);
  o.combo = Math.round(o.combo); return o;
}
const fighter = (x, face, stats) => ({ x, y: 0, vy: 0, jx: 0, lag: 0, spinT: 0, face, stats, hp: RULES.hp, stam: stats.stam, meter: 0, wins: 0,
  state: 'idle', t: 0, move: null, landed: 0, vx: 0, stun: 0, buf: null, bufT: 0, combo: 0, gassed: false, calm: 0, diag: 0, low: 0, caught: null, checked: false, style: 'kickboxing', lean: 0, slip: 0, leg: 0, body: false, ground: null, close: 0, winded: false });

const SECOND = 30; // second wind: once a fight, below this much health, cardio gives some of it back
export function createMatch({ seed = 1, cards = [], wins = RULES.wins, ticks = RULES.round, practice = false, cinematic = false, styles = [], fp = false, tell = 30 } = {}) {
  const s = { tick: 0, practice, cinematic, super: null, fp, tell, rng: seed >>> 0 || 1, phase: 'intro', phaseT: 0, round: 1, wins, ticks, clock: ticks, freeze: 0, winner: null, last: null,
    f: [fighter(WORLD.w / 2 - 170, 1, statsFrom(cards[0])), fighter(WORLD.w / 2 + 170, -1, statsFrom(cards[1]))] };
  s.f.forEach((f, i) => { if (STYLES[styles[i]]) f.style = styles[i]; });
  if (practice) { s.f[0].meter = 100; s.f[0].stats.locked = []; } // everything can be tried on the silhouette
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
const styleOf = f => STYLES[f.style];
function remember(f, input) { const d = f.diag > 0 && !!styleOf(f).downForward?.[input.press]; f.buf = { press: input.press, forward: d || Math.sign(input.x || 0) === f.face, down: d || input.y < 0 || !!input.lean }; f.bufT = 9; }
// A special move that is not open yet is stepped over, so the button still throws something.
const shut = (f, m) => !!f.stats?.locked.includes(m), openIn = (f, m) => (m && !shut(f, m) ? m : null), known = (f, m) => (shut(f, m) ? INSTEAD[m] : m);
export function commandFor(f, { press, forward, down }) {
  const C = styleOf(f); if (!(press in C.stand)) return known(f, press);
  if (f.state === 'jump') return (down && openIn(f, C.airDown?.[press])) || C.air[press];
  if (f.state === 'attack' && openIn(f, C.again?.[f.move]?.[press])) return C.again[f.move][press];
  if (f.spinT && openIn(f, C.back?.[press])) return C.back[press];
  const fwd = forward || f.state === 'dash', low = down || f.state === 'weave';
  return (fwd && low && openIn(f, C.downForward?.[press])) || (low && openIn(f, C.down[press])) || (fwd && C.forward[press]) || C.stand[press];
}
function allowed(f, cmd) {
  const m = MOVES[cmd]; if (!m) return canAct(f);
  if (f.state === 'jump') return !!m.air; if (m.air) return false;
  if (canAct(f) || (f.state === 'parry' && f.caught && f.t > 2) || (f.state === 'dash' && f.t > 3) || (f.state === 'back' && f.t > 4 && Object.values(styleOf(f).back || {}).includes(cmd)) || (f.state === 'weave' && f.t > 3)) return true;
  const now = f.state === 'attack' && MOVES[f.move]; if (now && Object.values(styleOf(f).again?.[f.move] || {}).includes(cmd)) return f.t > now.hits[0].t + 4;
  return !!now && f.landed > 0 && now.chain.includes(cmd) && f.combo < f.stats.combo && f.t > now.hits[0].t + 2;
}
// Parry: hold guard, wait for the strike, press any attack. Punches are swatted aside, kicks meet a raised knee, and the attacker stumbles.
const threat = (s, f, i) => { const a = s.f[1 - i], tell = a.state === 'tell' && a.t > a.lag - 9, m = (a.state === 'attack' || tell) && MOVES[a.move]; if (!m) return null; const h = m.hits.at(-1); if (tell) return Math.abs(a.x - f.x) < h.reach + 90 ? a : null; return a.t < h.t + h.len && Math.abs(a.x - f.x) < h.reach * (1 + a.stats.reach) + 90 ? a : null; };
function parried(s, a, b, i, out) { // i: who parried
  const kick = KICKS.has(a.move), sprawl = a.move === 'shoot'; a.move = null; a.stun = 36; a.combo = 0; set(a, 'stumble'); a.vx = -a.face * 9; if (a.y > 0) a.vy = Math.max(a.vy, 3);
  set(b, 'parry'); b.caught = kick ? 'kick' : 'punch'; b.vx = 0; b.buf = null; b.bufT = 0; b.meter = Math.min(100, b.meter + 12 * b.stats.meter); b.stam = Math.min(b.stats.stam, b.stam + 10);
  s.freeze = 11; out.push({ type: 'parry', i, kick, sprawl, x: b.x + b.face * 58, y: kick ? 130 : 225 });
}
function act(s, f, i, input, out) {
  if (f.ground) return grapple(s, f, i, input, out);
  if (s.fp && !i && input.press === 'knee' && ['tell', 'attack'].includes(s.f[1].state) && KICKS.has(s.f[1].move)) input = { ...input, press: 'check' }; // a knee lifted into a kick is a check
  if (input.press === 'check') { input = { ...input, press: null }; if (canAct(f) || f.state === 'weave') { set(f, 'parry'); f.caught = null; f.checked = true; f.lag = PARRY.check; f.vx = 0; return; } }
  pointing(f, input); const attacks = !!input.press && !['dash', 'back'].includes(input.press) && !(['tri', 'rush'].includes(input.press) && f.meter >= 100), coming = attacks && threat(s, f, i);
  if (coming && input.guard && canAct(f)) { set(f, 'parry'); f.caught = null; f.lag = PARRY.window; f.checked = KICKS.has(coming.move); f.vx = 0; f.buf = null; f.bufT = 0; return; }
  if (f.state === 'blockstun' && f.t <= PARRY.late && (attacks || (f.buf && f.buf.press !== 'dash' && f.buf.press !== 'back')) && s.f[1 - i].state === 'attack') return parried(s, s.f[1 - i], f, i, out);
  if (input.press) remember(f, input); else if (f.bufT && !--f.bufT) f.buf = null;
  let cmd = f.buf && commandFor(f, f.buf); if (s.fp && cmd === 'shoot') cmd = 'knee';
  if (cmd && allowed(f, cmd)) {
    f.buf = null; f.bufT = 0;
    if (cmd === 'dash' || cmd === 'back') { if (!f.gassed) { f.stam = Math.max(0, f.stam - 9); set(f, cmd); if (cmd === 'back') f.spinT = 30; out.push({ type: 'dash', i }); return; } }
    else if (cmd === 'rush' && s.cinematic) { if (f.meter >= 100) { charge(s, i, out); return; } }
    else if (s.fp && i && MOVES[cmd] && !MOVES[cmd].spend) { if (!(f.gassed && MOVES[cmd].needsWind)) { f.landed = 0; f.lag = f.state === 'attack' ? Math.round(s.tell * .6) : s.tell; f.move = cmd; f.vx = 0; set(f, 'tell'); out.push({ type: 'tell', i, move: cmd }); return; } }
    else { const got = begin(f, cmd, out, i); if (got && s.fp && !i) { const h = got.hits[0]; f.close = clamp(Math.abs(s.f[1].x - f.x) - h.reach + 14, 0, FP.close) / (h.t - 1); } if (got) { if (got.flash) s.freeze = got.flash; return; } }
  }
  if (canAct(f) && !input.guard && (input.lean || (styleOf(f).weave && input.y < 0 && !s.fp))) { set(f, 'weave'); f.lean = input.lean || 0; f.vx = 0; f.stam = Math.max(0, f.stam - WEAVE.cost); return; }
  if (canAct(f) && input.y > 0) { set(f, 'crouch'); f.jx = Math.sign(input.x || 0); f.vx = 0; return; }
  if (canAct(f)) {
    const want = input.guard ? 'guard' : input.x ? 'walk' : 'idle'; if (f.state !== want) set(f, want);
    f.vx = want === 'walk' ? (Math.sign(input.x) === f.face ? WALK.forward : -WALK.back) * f.face * (f.gassed ? .65 : 1) * (f.leg ? .6 : 1) : 0;
  }
}
function advance(f, foe) {
  f.t++; if (f.spinT) f.spinT--; if (f.slip) f.slip--; if (f.leg) f.leg--;
  let touched = false; if (f.y > 0 || f.vy > 0) { f.y += f.vy; f.vy -= JUMP.gravity; if (f.y <= 0) { f.y = f.vy = 0; touched = true; } }
  const land = lag => { f.move = null; f.vx = 0; f.lag = lag; set(f, 'land'); };
  if (f.state === 'attack') {
    const m = MOVES[f.move], up = m.leap || m.air;
    if (!up) f.vx = m.step && f.t >= m.step.from && f.t < m.step.to ? m.step.v * f.face : 0;
    if (f.close && f.t < m.hits[0].t) f.vx += f.close * f.face;
    if (f.t === m.leap?.t) { f.vy = m.leap.vy; f.vx = m.leap.v * f.face; } else if (m.leap && f.t < m.leap.t) f.vx = 0;
    if (f.t === m.dive?.t && !touched) { f.vy = m.dive.vy; f.vx = m.dive.v * f.face; }
    if (touched) land(m.lag || 6); else if (f.t >= lengthOf(m)) { f.move = null; set(f, f.y > 0 ? 'jump' : 'idle'); }
  } else if (f.state === 'crouch') { if (f.t >= JUMP.crouch) { f.vy = JUMP.vy; f.vx = f.jx * JUMP.v; set(f, 'jump'); } }
  else if (f.state === 'tell') { f.vx = 0; if (f.t >= f.lag) { const m = MOVES[f.move]; f.stam = Math.max(0, f.stam - m.cost); if (!f.stam) f.gassed = true; set(f, 'attack'); const h = m.hits[0]; f.close = clamp(Math.abs(foe.x - f.x) - h.reach + 14, 0, FP.foe) / (h.t - 1); } }
  else if (f.state === 'weave') { f.vx = 0; if (f.t >= WEAVE.len) { f.lean = 0; set(f, 'idle'); } }
  else if (f.state === 'jump') { if (touched) land(4); }
  else if (f.state === 'land') { if (f.t >= f.lag) set(f, 'idle'); } else if (f.state === 'dash') { f.vx = f.face * (f.t < 11 ? 10 : 0); if (f.t > 13) set(f, 'idle'); }
  else if (f.state === 'back') { f.vx = -f.face * (f.t < 12 ? 9 : 0); if (f.t > 17) set(f, 'idle'); }
  else if (f.state === 'hurt' || f.state === 'blockstun' || f.state === 'broken') { f.vx *= .82; if (--f.stun <= 0) set(f, 'idle'); }
  else if (f.state === 'stumble') { f.vx *= .88; if (--f.stun <= 0 && f.y <= 0) set(f, 'idle'); }
  else if (f.state === 'parry') { f.vx = 0; if (f.t > (f.caught ? PARRY.done : Math.max(PARRY.miss, f.lag))) set(f, 'idle'); }
  else if (f.state === 'off') { f.vx = 0; if (f.t > 20) { f.x = f.ground.x; f.ground = null; set(f, 'idle'); } }
  else if (f.state === 'mount' || f.state === 'pinned') f.vx = 0;
  else if (f.state === 'down') { f.vx *= .9; if (f.t > 62) set(f, 'rise'); }
  else if (f.state === 'rise') { f.vx = 0; if (f.t > 20) set(f, 'idle'); }
  else if (f.state === 'ko') f.vx *= .92;
  const rest = f.state === 'attack' ? 0 : f.state === 'guard' ? .4 : 1;
  f.stam = Math.min(f.stats.stam, f.stam + f.stats.regen * rest); if (f.gassed && f.stam > f.stats.stam * .4) f.gassed = false;
}
// On the ground after a takedown. On top: every press is a punch. Underneath: keep pressing to get out.
function takedown(s, a, b, i) {
  const at = b.face < 0 ? Math.min(b.x, WORLD.w - 330) : Math.max(b.x, 330); a.ground = { x: at + a.face * 118, n: 0, last: 0, esc: 0 }; b.ground = { x: at }; a.y = b.y = a.vy = b.vy = 0; a.move = b.move = null; a.buf = b.buf = null; a.bufT = b.bufT = 0; set(a, 'mount'); set(b, 'pinned');
}
function grapple(s, f, i, input, out) {
  const foe = s.f[1 - i]; f.x += (f.ground.x - f.x) * .22; if (f.state === 'off') return; if (f.state === 'pinned') { if (input.press && f.t > 12 && ++foe.ground.esc >= GROUND.escape) standUp(s, foe, f, out, 1 - i, true); return; }
  const g = f.ground; g.last++; if (input.press && f.t > 14 && g.last >= GROUND.gap && g.n < GROUND.most) {
    g.n++; g.last = 0; const was = foe.hp, dmg = GROUND.dmg * f.stats.dmg * foe.stats.tough; foe.hp = Math.max(0, was - dmg); f.combo++; f.meter = Math.min(100, f.meter + 4); out.push({ type: 'hit', i, x: foe.x + f.face * 150, y: 40, move: 'ground', heavy: false, combo: f.combo, dmg, ko: foe.hp <= 0 && !s.practice }); s.freeze = 3;
    if (foe.hp <= 0 && !s.practice) { foe.ground = null; getOff(f, foe); set(foe, 'ko'); foe.t = 30; s.freeze = 20; return; }
  }
  if (f.t >= GROUND.time || (g.n >= GROUND.most && g.last > 22)) standUp(s, f, foe, out, i, false);
}
const getOff = (a, b) => { a.ground = { x: b.x - a.face * 130 }; a.combo = 0; set(a, 'off'); };
function standUp(s, a, b, out, i, escaped) { // a was on top
  b.ground = null; getOff(a, b); set(b, 'rise'); out.push({ type: 'up', i, escaped });
}
const LOW = new Set(['bodyJab', 'bodyHook', 'shoot']), SWEEP = { hook: 1, backfist: 1, overhand: -1 }; // the side of your screen a swinging punch comes from: leaning into it does not work
const lesson = a => (a.stats.learned.includes(a.move) ? LEARNED : 1);
const missed = (a, b) => b.state === 'weave' && b.t >= WEAVE.from && b.t < WEAVE.to && !KICKS.has(a.move) && !LOW.has(a.move) && a.move !== 'rush' && !(Math.abs(b.lean) === 1 && SWEEP[a.move] === b.lean);
const safe = f => f.ground || f.state === 'down' || f.state === 'rise' || f.state === 'ko' || (f.state === 'back' && f.t < 9);

function strike(s, a, i, out) {
  if (a.state !== 'attack') return; const b = s.f[1 - i], m = MOVES[a.move];
  for (let n = 0; n < m.hits.length; n++) {
    const h = m.hits[n]; if (a.t < h.t || a.t >= h.t + h.len || a.landed & (1 << n)) continue;
    if (Math.abs(b.x - a.x) > h.reach * (1 + a.stats.reach) || Math.abs(b.y - a.y) > (h.tall ?? 100) || safe(b)) continue;
    if (missed(a, b)) { a.landed |= 1 << n; b.slip = WEAVE.open; b.meter = Math.min(100, b.meter + 6); out.push({ type: 'slip', i: 1 - i }); continue; }
    if (b.state === 'parry' && !b.caught && b.t < b.lag) return parried(s, a, b, 1 - i, out);
    a.landed |= 1 << n; const x = b.x - a.face * 18, y = a.y + (h.y ?? 200);
    if (h.grab && (s.fp || b.state === 'back')) continue;
    if (!h.grab && (b.state === 'guard' || b.state === 'blockstun')) {
      b.stam = Math.max(0, b.stam - h.guard); b.meter = Math.min(100, b.meter + 4); a.meter = Math.min(100, a.meter + 3 * a.stats.meter); b.vx = a.face * h.push * 1.1; a.combo = 0;
      if (!b.stam) { b.gassed = true; b.stun = 52; set(b, 'broken'); s.freeze = 9; out.push({ type: 'break', i, x, y }); }
      else { b.stun = 11; b.checked = KICKS.has(a.move); set(b, 'blockstun'); s.freeze = 3; out.push({ type: 'block', i, x, y, heavy: h.heavy }); }
      continue;
    }
    if (b.state === 'attack' && MOVES[b.move].armor > b.t) { out.push({ type: 'block', i, x, y }); continue; }
    const counter = (b.state === 'attack' && !b.landed) || b.state === 'tell' || a.slip > 0, slipped = a.slip > 0, stringing = b.state === 'hurt' || b.state === 'broken';
    a.combo = stringing ? a.combo + 1 : 1;
    const dmg = h.dmg * a.stats.dmg * b.stats.tough * lesson(a) * (a.gassed ? .6 : 1) * (slipped ? WEAVE.counter : counter ? 1.25 : 1) * (a.combo > 1 ? a.stats.comboDmg * Math.max(.5, 1 - .1 * (a.combo - 1)) : 1);
    a.slip = 0; b.hp = Math.max(0, b.hp - dmg); b.move = null; b.lean = 0; b.body = (h.y ?? 200) < 170; if (h.wind) { b.stam = Math.max(0, b.stam - h.wind); if (!b.stam) b.gassed = true; } if (h.leg) b.leg = h.leg; b.vx = a.face * h.push; b.stun = h.stun + (counter ? 6 : 0);
    a.meter = Math.min(100, a.meter + (m.spend ? 0 : m.meter * a.stats.meter)); b.meter = Math.min(100, b.meter + dmg * .7);
    if (b.hp <= 0 && !s.practice) { set(b, 'ko'); b.vx = a.face * 9; s.freeze = 22; } else { if (b.y > 0) b.vy = Math.max(b.vy, 4); set(b, h.down || b.y > 0 || b.hp <= 0 ? 'down' : 'hurt'); s.freeze = h.heavy ? 9 : 5; }
    out.push({ type: 'hit', i, x, y, move: a.move, heavy: !!h.heavy, counter, combo: a.combo, dmg, ko: b.hp <= 0 && !s.practice });
    if (h.grab && b.state !== 'ko') { takedown(s, a, b, i); out.push({ type: 'takedown', i }); return; }
  }
}
function spacing(s) {
  const [a, b] = s.f; for (const f of s.f) f.x = clamp(f.x + f.vx, WORLD.edge, WORLD.w - WORLD.edge);
  const down = f => f.state === 'down' || f.state === 'ko' || !!f.ground;
  if (!down(a) && !down(b) && b.x - a.x < WORLD.near) { // fighters never swap sides
    const push = (WORLD.near - (b.x - a.x)) / 2; a.x -= push; b.x += push;
    if (a.x < WORLD.edge) { b.x += WORLD.edge - a.x; a.x = WORLD.edge; } if (b.x > WORLD.w - WORLD.edge) { a.x -= b.x - (WORLD.w - WORLD.edge); b.x = WORLD.w - WORLD.edge; }
  }
  const far = s.fp ? WORLD.fpFar : WORLD.far; if (b.x - a.x > far) { const pull = (b.x - a.x - far) / 2; a.x += pull; b.x -= pull; }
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
  s.f = s.f.map((f, i) => ({ ...fighter(WORLD.w / 2 + (i ? 170 : -170), f.face, f.stats), style: f.style, wins: f.wins, meter: f.meter }));
}

// Practice: no clock, no knockout. The player's super is always ready, and health comes back once a fighter is left alone.
const CALM = 70, busy = f => ['stumble', 'hurt', 'down', 'blockstun', 'broken', 'pinned'].includes(f.state);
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
  const C = styleOf(f), fwd = Math.sign(x) === f.face, low = y < 0; if (POV[press]) return known(f, press); if (press === 'tri') return C.air.tri; if (!(press in C.stand)) return null;
  const cmd = y > 0 ? C.air[press] : S.spin && openIn(f, C.back?.[press]) ? C.back[press] : (((fwd && low) || f.diag > 0) && openIn(f, C.downForward?.[press])) || (low && openIn(f, C.down[press])) || (fwd && C.forward[press]) || C.stand[press];
  return cmd === 'shoot' ? 'knee' : cmd; // no takedowns through your own eyes
}
const flurry = (s, f, last) => { const C = styleOf(f), all = [...new Set([C.stand, C.stand, C.forward, C.down, C.downForward || {}, C.back || {}].flatMap(Object.values))].filter(m => POV[m] && m !== last && !shut(f, m)); return all[Math.floor(random(s) * all.length)]; };
function land(s, S, me, foe, out) {
  const m = POV[S.hit.move], end = S.phase === 'finish', dmg = (end ? SUPER.finish : SUPER.rate * (m.at + 4)) * me.stats.dmg * foe.stats.tough;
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
  if (s.fp && !S.i) { if (!S.buf && !S.hit?.landed) S.buf = flurry(s, me, S.last); } // first person: the super throws by itself
  else { const cmd = input.press && povCommand(S, me, input); if (cmd) S.buf = cmd; }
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
  inputs = inputs.map((q, i) => { if (q?.press !== 'style') return q; const f = s.f[i]; f.style = ORDER[(ORDER.indexOf(f.style) + 1) % ORDER.length]; f.buf = null; out.push({ type: 'style', i, style: f.style }); return { ...q, press: null }; });
  if (s.super) { stepSuper(s, inputs[s.super.i] || NO_INPUT, out); return out; }
  if (s.freeze > 0) { s.freeze--; s.f.forEach((f, i) => { if (inputs[i]?.press) remember(f, inputs[i]); }); return out; }
  s.phaseT++;
  if (s.phase === 'match') return out;
  if (s.phase === 'intro') { if (s.phaseT === 1) out.push({ type: 'round', round: s.round }); if (s.phaseT >= RULES.intro) { s.phase = 'fight'; s.phaseT = 0; out.push({ type: 'fight' }); } return out; }
  const live = s.phase === 'fight';
  s.f.forEach((f, i) => act(s, f, i, live ? inputs[i] || NO_INPUT : NO_INPUT, out));
  if (s.freeze || s.super) return out;
  s.f.forEach((f, i) => advance(f, s.f[1 - i])); if (live) { strike(s, s.f[0], 0, out); strike(s, s.f[1], 1, out); }
  spacing(s);
  if (live && !s.practice) s.f.forEach((f, i) => { if (f.stats.wind && !f.winded && f.hp > 0 && f.hp <= SECOND) { f.winded = true; f.hp += f.stats.wind; f.stam = Math.max(f.stam, f.stats.stam * .6); f.gassed = false; out.push({ type: 'wind', i }); } });
  s.f.forEach((f, i) => { if (canAct(s.f[1 - i]) && f.state !== 'attack') f.combo = 0; });
  if (live && s.practice) keepPractising(s);
  else if (live) {
    s.clock--; if (s.f.some(f => f.hp <= 0)) endRound(s, out, 'KO'); else if (s.clock <= 0) endRound(s, out, 'TIME');
  } else if (s.phaseT >= RULES.over) nextRound(s, out);
  return out;
}
