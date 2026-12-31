import test from 'node:test'; import assert from 'node:assert/strict';
import { povCommand, createMatch, step, NO_INPUT, RULES, statsFrom } from '../src/sim.js';
import { createCpu, createDummy, KITS } from '../src/cpu.js'; import { createMotionInput, readPad, createDoubleTap, throughEyes } from '../src/input.js';
import { MOVES, STRIPS, STYLES, ORDER, LABELS, SHORT, POV, KICKS, lengthOf } from '../src/moves.js';
import { computeFighterProfile } from '../../../game-sync/fighterProfile.js';
const P = press => ({ x: 0, guard: false, press }), G = { x: 0, guard: true, press: null };
const ready = (gap = 150, ...styles) => { const s = createMatch({ styles }); while (s.phase !== 'fight') step(s, []); s.f[0].x = 500; s.f[1].x = 500 + gap; return s; };
const run = (s, n, a = NO_INPUT, b = NO_INPUT) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...step(s, [typeof a === 'function' ? a(i) : a, typeof b === 'function' ? b(i) : b])); return ev; };
const once = c => i => (i ? NO_INPUT : P(c));

test('a jab lands once, costs stamina and builds meter', () => { const s = ready(), ev = run(s, 30, once('jab')); assert.equal(ev.filter(e => e.type === 'hit').length, 1); assert.equal(s.f[1].hp, 95); assert.ok(s.f[0].meter > 0); });
test('a jab out of range misses', () => { const s = ready(300); assert.equal(run(s, 30, once('jab')).filter(e => e.type === 'hit').length, 0); assert.equal(s.f[1].hp, 100); });
test('guard stops the damage but drains stamina', () => { const s = ready(); run(s, 40, once('kick'), G); assert.equal(s.f[1].hp, 100); assert.ok(s.f[1].stam < s.f[1].stats.stam); });
test('guarding too long gets the guard broken', () => { const s = ready(); s.f[1].stam = 20; assert.ok(run(s, 40, once('kick'), G).some(e => e.type === 'break')); });
test('jabs chain on a hit, and the string is capped', () => { const s = ready(120), ev = run(s, 400, i => P(i % 5 ? null : 'jab')).filter(e => e.type === 'hit'); assert.ok(ev.some(e => e.combo > 1)); assert.ok(Math.max(...ev.map(e => e.combo)) <= s.f[0].stats.combo + 1); });
test('the super needs a full meter and knocks down', () => { const s = ready(); run(s, 60, once('rush')); assert.equal(s.f[1].hp, 100); s.f[0].meter = 100; run(s, 90, once('rush')); assert.ok(s.f[1].hp < 80); assert.equal(s.f[1].state, 'down'); assert.ok(s.f[0].meter < 100); });
test('back step avoids a jab', () => { const s = ready(185); run(s, 30, once('jab'), once('back')); assert.equal(s.f[1].hp, 100); });
test('one round decides the opening bout', () => { const s = ready(); s.f[1].hp = 1; run(s, 30, once('jab')); while (s.phase === 'over' || s.freeze) step(s, []); assert.equal(s.phase, 'match'); assert.equal(s.winner, 0); });
test('best of three still works for later matches', () => { const s = createMatch({ wins: 2 }); let n0 = 0; while (s.phase !== 'fight' && n0++ < 200) step(s, []); let ev = []; for (let r = 0; r < 2; r++) { while (s.phase !== 'fight') step(s, []); s.f[0].x = 500; s.f[1].x = 640; s.f[1].hp = 1; ev.push(...run(s, 30, once('jab'))); while (s.phase === 'over' || s.freeze) ev.push(...step(s, [])); } assert.equal(ev.filter(e => e.type === 'round-end' && e.how === 'KO').length, 2); assert.equal(s.winner, 0); assert.equal(s.phase, 'match'); });
test('time over goes to the healthier fighter; a tie gives nobody the round', () => { for (const [hp, w] of [[60, 0], [100, null]]) { const s = ready(400); s.f[1].hp = hp; s.clock = 2; const e = run(s, 3).find(x => x.type === 'round-end'); assert.equal(e.winner, w); assert.equal(e.how, 'TIME'); } });
test('fighters stay in the room and never swap sides', () => { const s = ready(200); for (let i = 0; i < 900; i++) { step(s, [{ x: 1, guard: false, press: i % 40 ? null : 'dash' }, { x: -1, guard: false, press: i % 55 ? null : 'dash' }]); assert.ok(s.f[1].x - s.f[0].x >= 100); assert.ok(s.f[0].x >= 89 && s.f[1].x <= 991); } });
test('saving mid-fight and carrying on gives the same fight', () => { const mk = () => [createCpu(0), createCpu(1)]; const play = cut => { let s = createMatch({ seed: 7 }), c = mk(); for (let i = 0; i < 1500; i++) { if (i === cut) s = JSON.parse(JSON.stringify(s)); step(s, [c[0](s), c[1](s)]); } return JSON.stringify(s); }; assert.equal(play(700), play(-1)); });
test('computer matches always finish, and harder levels win more', () => { let champ = 0; for (let seed = 1; seed <= 24; seed++) { const s = createMatch({ seed: seed * 99991 }), c = [createCpu(0, 'Rookie'), createCpu(1, 'Champion')]; let n = 0; while (s.phase !== 'match' && n++ < 60000) step(s, [c[0](s), c[1](s)]); assert.equal(s.phase, 'match'); champ += s.winner; } assert.ok(champ >= 18, `champion won ${champ}/24`); });
test('every strike has art timing that covers its hits', () => { for (const m of Object.values(MOVES)) for (const h of m.hits) assert.ok(h.t + h.len <= lengthOf(m)); });
test('app training changes the fighter', () => { const u = m => ({ sessions: 20, activeMinutes: m, xpEarned: 0 }), snap = f => ({ userId: 'x', totalXp: 0, level: 1, tier: 'rookie', discipline: 'boxing', features: { ...Object.fromEntries(['workoutBuilder', 'quickMission', 'cardio', 'combatConditioning', 'fightFocus', 'comboCoach'].map(k => [k, u(0)])), practiceMode: { ...u(0), lessonsCompleted: [] }, arcade: { ...u(0), stagesCleared: 0, bossStagesCleared: 0, seriesCleared: [] }, ...f }, streakDays: 0 }); const lift = statsFrom(computeFighterProfile(snap({ workoutBuilder: u(900) }))), run = statsFrom(computeFighterProfile(snap({ cardio: u(900) }))); assert.ok(lift.dmg > run.dmg); assert.ok(run.stam > lift.stam); });
test('motion events become the same commands as buttons', () => { const m = createMotionInput(); m.feed({ type: 'STRIKE_JAB', confidence: .9 }); assert.equal(m.read().press, 'jab'); assert.equal(m.read().press, null); m.feed({ type: 'STRIKE_LEAD_HOOK' }); assert.equal(m.read().press, 'hook'); m.feed({ type: 'STRIKE_REAR_ROUNDHOUSE' }); assert.equal(m.read().press, 'kick'); m.feed({ type: 'DEFENSE_REAR_TEMPLE_BLOCK' }); assert.equal(m.read().guard, true); m.feed({ type: 'STRIKE_JAB', confidence: .2 }); assert.equal(m.read().press, null); m.feed({ type: 'FOOTWORK_ADVANCE' }); assert.equal(m.read(1).x, 1); m.feed({ type: 'TRACKING_LOST' }); assert.deepEqual(m.read(), { x: 0, guard: false, press: null, lean: 0 }); m.feed({ type: 'DEFENSE_SLIP_LEFT' }); assert.equal(m.read().lean, -1); m.feed({ type: 'DEFENSE_REAR_SHIN_CHECK' }); assert.equal(m.read().press, 'check'); m.feed({ type: 'STRIKE_REAR_ROUNDHOUSE', height: 'LOW' }); assert.equal(m.read().press, 'lowKick'); });
test('jab, hook, roundhouse is one real combo from punching range', () => { for (const gap of [110, 130, 150, 170]) { const s = ready(gap); const after = { jab: 'hook', hook: 'kick' }; const ev = run(s, 110, i => P(i === 0 ? 'jab' : s.f[0].landed && s.f[0].state === 'attack' ? after[s.f[0].move] ?? null : null)); const hits = ev.filter(e => e.type === 'hit'); assert.deepEqual(hits.map(e => e.combo), [1, 2, 3], `gap ${gap}`); assert.equal(ev.filter(e => e.type === 'swing').length, 3); } });
test('the kick outreaches the jab, and the hook is short', () => { const lands = (c, gap) => run(ready(gap), 40, once(c)).some(e => e.type === 'hit'); assert.ok(lands('kick', 215)); assert.ok(!lands('jab', 215)); assert.ok(!lands('hook', 215)); });
test('a tired fighter cannot kick', () => { const s = ready(); s.f[0].stam = 1; run(s, 30, once('jab')); assert.ok(s.f[0].gassed); assert.ok(!run(s, 20, once('kick')).some(e => e.type === 'swing')); });
test('every move only asks for drawings that exist', () => { for (const m of Object.values(MOVES)) for (const [cell, , strip = m.strip] of m.cells) assert.ok(cell < STRIPS[strip], `${strip} ${cell}`); });
// The owner's command list, one row per move: the buttons pressed, and the strike that must come out.
const D = (x, y, press) => ({ x, y, guard: false, press }), swing = ev => ev.filter(e => e.type === 'swing' || e.type === 'super').map(e => e.move);
const back = i => (i === 0 ? D(-1, 0, 'back') : i === 12 ? D(0, 0, 'o') : NO_INPUT);
const jumpThen = (press, y = 0) => i => (i === 0 ? D(0, 1, null) : i === 14 ? D(0, y, press) : NO_INPUT);
const hold = (x, y, press) => i => D(x, y, i ? null : press), air = p => jumpThen(p), twice = back2 => i => (i === 0 ? D(-1, 0, 'back') : i === 12 ? D(0, 0, back2) : NO_INPUT);
for (const [style, rows] of Object.entries({
  boxing: { '□': [once('sq'), 'jab'], '✕': [once('x'), 'cross'], '○': [once('o'), 'bodyHook'], '→ □': [hold(1, 0, 'sq'), 'hook'], '→ ✕': [hold(1, 0, 'x'), 'uppercut'], '→ ○': [hold(1, 0, 'o'), 'overhand'], '↓ □': [hold(0, -1, 'sq'), 'bodyJab'], '↓ ○': [hold(0, -1, 'o'), 'bodyHook'], '↑ ○': [air('o'), 'airCross'], '→ → □': [i => (i === 0 ? D(1, 0, 'dash') : i === 6 ? P('sq') : NO_INPUT), 'hook'] },
  kickboxing: { '○': [once('o'), 'kick'], '→ ○': [hold(1, 0, 'o'), 'highKick'], '↓ □': [hold(0, -1, 'sq'), 'sideKick'], '↓ ○': [hold(0, -1, 'o'), 'lowKick'], '↘ ○': [hold(1, -1, 'o'), 'scissor'], '↘ ✕': [hold(1, -1, 'x'), 'dive'], '← ← ○': [back, 'spin'], '↑ □': [air('sq'), 'airJab'], '↑ ✕': [air('x'), 'airCross'], '↑ ○': [air('o'), 'airKick'], '↑ △': [air('tri'), 'airKnee'], '↑ ↓ ○': [jumpThen('o', -1), 'airDive'] },
  muaythai: { '✕': [once('x'), 'elbow'], '→ ✕': [hold(1, 0, 'x'), 'upElbow'], '→ ○': [hold(1, 0, 'o'), 'knee'], '↓ □': [hold(0, -1, 'sq'), 'teep'], '↓ ○': [hold(0, -1, 'o'), 'lowKick'], '↘ ○': [hold(1, -1, 'o'), 'flyKnee'], '↑ ○': [air('o'), 'airKnee'] },
  mma: { '✕': [once('x'), 'cross'], '→ ✕': [hold(1, 0, 'x'), 'overhand'], '→ ○': [hold(1, 0, 'o'), 'shoot'], '↓ □': [hold(0, -1, 'sq'), 'backfist'], '↓ ✕': [hold(0, -1, 'x'), 'uppercut'], '↓ ○': [hold(0, -1, 'o'), 'lowKick'], '↘ ✕': [hold(1, -1, 'x'), 'superman'], '← ← ✕': [twice('x'), 'backfist'], '← ← ○': [back, 'spin'] },
})) for (const [what, [play, want]] of Object.entries(rows)) test(`${style}: ${what} is ${want}`, () => { const s = ready(300, style); assert.deepEqual(swing(run(s, 90, i => (i > 20 ? NO_INPUT : play(i)))), [want]); assert.equal(s.f[0].y, 0); assert.ok(['idle', 'walk'].includes(s.f[0].state), s.f[0].state); });
test('double kicks: press kick again, even if the first one missed', () => { for (const [first, y, want] of [['kick', 0, ['kick', 'kick2']], ['lowKick', -1, ['lowKick', 'highKick']]]) assert.deepEqual(swing(run(ready(300, 'kickboxing'), 90, i => (i === 0 || i === 17 ? D(0, y, 'o') : NO_INPUT))), want, first); });
test('a tap changes the style and nothing else', () => { const s = ready(300, 'boxing'), seen = []; for (let i = 0; i < 4; i++) { for (const e of run(s, 3, once('style'))) if (e.type === 'style') seen.push(e.style); assert.equal(s.f[0].state, 'idle'); } assert.deepEqual(seen, ['kickboxing', 'muaythai', 'mma', 'boxing']); });
test('every style lists real strikes, with names, that the super can throw too', () => { for (const k of ORDER) for (const row of Object.values(STYLES[k])) if (typeof row === 'object') for (const v of Object.values(row).flatMap(r => typeof r === 'object' ? Object.values(r) : [r])) { assert.ok(MOVES[v], v); assert.ok(LABELS[v], v); assert.ok((SHORT[v] || LABELS[v]).length < 10, v); if (!['rush', 'shoot', 'airDive'].includes(v)) assert.ok(POV[v], v); } for (const n of Object.values(KITS).flatMap(Object.values).flat()) assert.ok(MOVES[n], n); });
test('bob and weave: punches miss, kicks and body shots do not, and the answer hits harder', () => {
  const duck = i => (i < 3 ? D(0, -1, null) : NO_INPUT), late = m => i => (i === 1 ? P(m) : NO_INPUT), go = m => { const s = ready(140, 'boxing', 'kickboxing'); const ev = run(s, 40, duck, late(m)); return { s, ev }; };
  for (const m of ['jab', 'cross', 'hook', 'elbow', 'overhand']) { const r = go(m); assert.equal(r.s.f[0].hp, 100, m); assert.ok(r.ev.some(e => e.type === 'slip' && e.i === 0), m); }
  for (const m of ['lowKick', 'kick', 'sideKick', 'bodyJab', 'knee']) assert.ok(go(m).s.f[0].hp < 100, m);
  const s = ready(140, 'boxing'); run(s, 12, duck, late('jab')); const hit = run(s, 30, once('x')).find(e => e.type === 'hit'); assert.equal(hit.counter, true); assert.ok(hit.dmg > MOVES.cross.hits[0].dmg * 1.2);
  const k = ready(140, 'kickboxing'); run(k, 3, duck); assert.notEqual(k.f[0].state, 'weave', 'only boxers weave');
});
test('low kicks slow the walk, body shots take wind', () => { const s = ready(150); run(s, 30, once('lowKick')); assert.ok(s.f[1].leg > 0); const x = s.f[1].x; run(s, 30, NO_INPUT, { x: 1, guard: false, press: null }); const slow = s.f[1].x - x; const q = ready(150); run(q, 30); const x2 = q.f[1].x; run(q, 30, NO_INPUT, { x: 1, guard: false, press: null }); assert.ok(slow < (q.f[1].x - x2) * .8, `${slow}`); const b = ready(150); run(b, 14, once('bodyHook')); assert.ok(b.f[1].stam < 90); });
test('takedown: goes through a guard, then punches on the ground, then both get up', () => {
  const s = ready(170, 'mma'), ev = run(s, 260, i => (i === 0 ? D(1, 0, 'o') : i > 40 && i % 5 === 0 ? P('sq') : NO_INPUT), G); assert.ok(ev.some(e => e.type === 'takedown')); assert.equal(ev.filter(e => e.move === 'ground').length, 4); assert.ok(ev.some(e => e.type === 'up' && !e.escaped));
  assert.ok(100 - s.f[1].hp > 15 && 100 - s.f[1].hp < 32, String(s.f[1].hp)); assert.ok(!s.f[0].ground && !s.f[1].ground); assert.ok(s.f[1].x - s.f[0].x >= 104);
  const out = ready(170, 'mma'), e2 = run(out, 120, once('shoot'), i => (i < 30 || i % 4 ? NO_INPUT : P('sq'))); assert.ok(e2.some(e => e.type === 'up' && e.escaped), 'mashing gets you out');
});
test('takedown: a jump, a back step, a punch first or a parry stops it', () => {
  const none = (foe, gap = 170) => { const s = ready(gap, 'mma'), ev = run(s, 60, once('shoot'), foe); assert.ok(!ev.some(e => e.type === 'takedown')); return ev; };
  none(i => (i ? NO_INPUT : D(0, 1, null))); none(i => (i === 6 ? P('back') : NO_INPUT)); none(i => (i ? NO_INPUT : P('jab'))); assert.ok(none(i => ({ ...G, press: i === 3 ? 'sq' : null })).some(e => e.type === 'parry' && e.sprawl));
});
test('a knockout on the ground ends the round', () => { const s = ready(150, 'mma'); s.f[1].hp = 12; const ev = run(s, 200, i => (i === 0 ? P('shoot') : i % 3 ? NO_INPUT : P('sq'))); assert.ok(ev.some(e => e.type === 'round-end' && e.winner === 0)); });
const eyes = o => { const s = createMatch({ fp: true, cinematic: true, ...o }); while (s.phase !== 'fight') step(s, []); s.f[0].x = 440; s.f[1].x = 590; return s; };
test('first person: every strike is announced first, and each has an answer', () => {
  const play = (move, answer) => { const s = eyes({ tell: 30 }); let told = 0, slip = 0, stop = 0; for (let i = 0; i < 90; i++) for (const e of step(s, [answer(i, s), i ? NO_INPUT : P(move)])) { told += e.type === 'tell'; slip += e.type === 'slip'; stop += e.type === 'parry' || e.type === 'block'; } assert.equal(told, 1); return { hp: s.f[0].hp, slip, stop }; };
  const lean = n => i => ({ ...NO_INPUT, lean: i > 29 && i < 36 ? n : 0 }), check = i => ({ ...NO_INPUT, press: i === 32 ? 'check' : null });
  assert.ok(play('cross', () => NO_INPUT).hp < 100); for (const n of [-1, 1, 2]) { const r = play('cross', lean(n)); assert.equal(r.hp, 100, `lean ${n}`); assert.equal(r.slip, 1); }
  assert.equal(play('hook', lean(-1)).hp, 100); assert.ok(play('hook', lean(1)).hp < 100, 'leaned into the hook'); assert.ok(play('kick', lean(-1)).hp < 100, 'kicks are checked, not slipped');
  for (const [at, p] of [[14, 'check'], [36, 'knee']]) assert.equal(play('kick', i => ({ ...NO_INPUT, press: i === at ? p : null })).hp, 100, `${p} at ${at}`);
  assert.deepEqual([play('kick', check).hp, play('kick', check).stop], [100, 1]); assert.equal(play('teep', () => G).hp, 100);
});
test('first person: a strike from too far steps in, the stick leans, and nobody is taken down', () => {
  const s = eyes({ styles: ['mma'] }); s.f[1].x = 700; assert.ok(run(s, 40, once('sq')).some(e => e.type === 'hit')); assert.deepEqual((({ x, y, lean }) => [x, y, lean])(throughEyes({ x: -1, y: 1, guard: false, press: null })), [1, 0, -1]);
  const k = eyes({ styles: ['mma'] }); assert.deepEqual(swing(run(k, 60, i => D(1, 0, i ? null : 'o'))), ['knee']);
});
test('first person: the super throws a random flurry by itself and the last strike burns', () => {
  const lists = [1, 2].map(seed => { const s = eyes({ seed, styles: ['muaythai'] }); s.f[0].meter = 100; const ev = [...step(s, [P('tri')])]; for (let i = 0; i < 700 && (s.super || !i); i++) ev.push(...step(s, [])); const w = ev.filter(e => e.type === 'pov-swing').map(e => e.move), h = ev.filter(e => e.type === 'pov-hit'); assert.ok(w.length > 9, String(w.length)); assert.equal(h.at(-1).finish, true); assert.equal(h.filter(e => e.finish).length, 1); assert.ok(new Set(w).size > 4); return w.join(); });
  assert.notEqual(lists[0], lists[1]);
});
test('opponents only throw what their style has, and never what is not drawn for them', () => {
  const missing = { fem: ['box', 'kick', 'mma'], reel: ['box', 'kick', 'muay'] };
  for (const [who, style] of [['fem', 'muaythai'], ['reel', 'mma']]) for (const n of Object.values(KITS[style]).flat()) for (const [, , strip = MOVES[n].strip] of MOVES[n].cells) if (n !== 'backfist') assert.ok(!missing[who].includes(strip), `${who} ${n} ${strip}`);
  for (const style of ORDER) { const s = ready(200, style, style), c = [createCpu(0, 'Champion'), createCpu(1, 'Champion')], used = new Set(); for (let n = 0; n < 9000; n++) { s.f.forEach(f => { f.hp = 100; }); s.clock = 900; for (const e of step(s, [c[0](s), c[1](s)])) if (e.type === 'swing') used.add(e.move); } const kit = new Set([...Object.values(KITS[style]).flat(), 'jab', 'uppercut', 'upElbow']); for (const u of used) assert.ok(kit.has(u), `${style} ${u}`); assert.ok(used.size > 5, `${style} ${[...used]}`); }
});
test('directions flip for the fighter on the right', () => { const s = ready(240); assert.deepEqual(swing(run(s, 20, NO_INPUT, i => D(-1, 0, i ? null : 'x'))), ['uppercut']); });
test('triangle is the super only with a full meter', () => { const s = ready(); assert.deepEqual(swing(run(s, 20, once('tri'))), []); s.f[0].meter = 100; assert.deepEqual(swing(run(s, 20, once('tri'))), ['rush']); });
test('every strike can land', () => { for (const [name, m] of Object.entries(MOVES)) { const s = ready(140); s.f[0].meter = 100; const ev = run(s, 90, m.air ? i => (i === 0 ? D(0, 1, null) : i === 22 ? P(name) : NO_INPUT) : once(name)); assert.ok(ev.some(e => e.type === 'hit' && e.i === 0), name); } });
test('a jump clears a teep, and the uppercut catches a jump', () => {
  const up = i => (i ? NO_INPUT : D(0, 1, null)), late = c => i => (i === 9 ? P(c) : NO_INPUT);
  assert.ok(!run(ready(140), 50, late('teep'), up).some(e => e.type === 'hit')); const s = ready(140); const ev = run(s, 66, late('uppercut'), up); assert.ok(ev.some(e => e.type === 'hit')); assert.equal(s.f[1].state, 'down'); assert.equal(s.f[1].y, 0);
});
test('an air jab waits until the fist is down at the head', () => { const s = ready(140); let y = null; run(s, 60, i => { if (y === null && s.f[1].hp < 100) y = s.f[0].y; return jumpThen('sq')(i); }); assert.ok(y !== null && y <= 80, String(y)); });
test('back, back, circle reaches someone who was in punching range', () => { for (const gap of [120, 150, 180]) assert.ok(run(ready(gap), 60, back).some(e => e.type === 'hit'), String(gap)); });
test('no strike string loops', () => { const seen = (n, path = []) => path.includes(n) ? n !== 'jab' : MOVES[n].chain.some(c => seen(c, [...path, n])); for (const n of Object.keys(MOVES)) assert.ok(!seen(n), n); });
test('every fighter always comes back to the floor', () => { for (let seed = 1; seed <= 8; seed++) { const s = createMatch({ seed: seed * 7919 }), c = [createCpu(0, 'Champion'), createCpu(1, 'Champion')]; let n = 0, air = 0; while (s.phase !== 'match' && n++ < 9000) { step(s, c.map(f => f(s))); for (const f of s.f) { assert.ok(f.y >= 0 && f.y < 260); air = f.y > 0 ? air + 1 : 0; assert.ok(air < 200); if (['idle', 'walk', 'guard', 'land', 'rise'].includes(f.state)) assert.equal(f.y, 0); } } } });
test('a DualShock 4 reads the right buttons', () => {
  const g = (down, axes = [0, 0]) => ({ buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: +down.includes(i) })), axes });
  assert.deepEqual((({ x, y, guard }) => ({ x, y, guard }))(readPad(g([15, 13]))), { x: 1, y: -1, guard: false }); assert.equal(readPad(g([5])).guard, true); assert.equal(readPad(g([], [-.9, 0])).x, -1); assert.equal(readPad(g([], [0, -.9])).y, 1);
  const tap = createDoubleTap(); assert.deepEqual([0, 1, 1, 0, 1].map(tap), [null, null, null, null, 'dash']); assert.deepEqual([0, -1, 0, -1].map(tap), [null, null, null, 'back']);
});
test('practice: the dummy takes damage, never ends the round, and health comes back', () => {
  const s = createMatch({ practice: true }), still = createDummy(); while (s.phase !== 'fight') step(s, []); const clock = s.clock; s.f[1].hp = 20; let low = 100, downs = 0;
  for (let i = 0; i < 3000; i++) { s.f[0].x = s.f[1].x - 200; for (const e of step(s, [i % 14 ? NO_INPUT : P('o'), still(s)])) if (e.type === 'round-end' || e.ko) assert.fail('practice ended'); low = Math.min(low, s.f[1].hp); downs += s.f[1].state === 'down'; }
  assert.equal(low, 0); assert.ok(downs); assert.equal(s.clock, clock); assert.equal(s.phase, 'fight'); assert.equal(s.f[0].hp, 100); run(s, 200); assert.equal(s.f[1].hp, 100);
});
test('practice: supers never run out, and a dummy that strikes back cannot knock you out', () => {
  const s = createMatch({ practice: true, seed: 5 }), cpu = createCpu(1, 'Champion'); while (s.phase !== 'fight') step(s, []); let supers = 0, hurt = 0;
  for (let i = 0; i < 4000; i++) for (const e of step(s, [i % 220 ? NO_INPUT : P('tri'), cpu(s)])) { supers += e.type === 'super' && e.i === 0; hurt += e.type === 'hit' && e.i === 1; }
  assert.ok(supers >= 8, String(supers)); assert.ok(hurt > 5); assert.equal(s.phase, 'fight');
});
const fighting = o => { const s = createMatch(o); while (s.phase !== 'fight') step(s, []); s.f[0].x = 440; s.f[1].x = 600; return s; };
const parry = (move, wait, press = 'sq') => { const s = fighting({}), seen = []; s.f[1].x = 610; let states = new Set(), kick; for (let i = 0; i < 70; i++) { for (const e of step(s, [{ ...G, press: i === wait ? press : null }, i ? NO_INPUT : P(move)])) { seen.push(e.type); if (e.type === 'parry') kick = e.kick; } states.add(s.f[1].state); } return { s, seen, states, kick }; };
test('guard plus any attack as the strike comes: parry, no damage, the attacker stumbles back', () => {
  for (const press of ['sq', 'x', 'o', 'tri']) { const r = parry('cross', 4, press); assert.ok(r.seen.includes('parry'), press); assert.equal(r.s.f[0].hp, 100); assert.ok(r.states.has('stumble')); assert.ok(r.s.f[1].x > 625, 'moved back'); assert.equal(r.kick, false); }
});
test('a kick is parried with the knee, and a press just after the block still counts', () => {
  assert.equal(parry('kick', 5, 'x').kick, true); const late = parry('kick', 17, 'x'); assert.ok(late.seen.includes('block') && late.seen.includes('parry'));
  const held = parry('kick', -1); assert.ok(held.seen.includes('block') && !held.seen.includes('parry')); assert.equal(held.s.f[0].checked, true); assert.equal(parry('cross', -1).s.f[0].checked, false);
});
test('guard plus an attack with nothing coming is just an attack, and too early does not catch', () => {
  const s = fighting({}); step(s, [{ ...G, press: 'sq' }, NO_INPUT]); assert.equal(s.f[0].move, 'jab');
  const b = fighting({}); b.f[0].state = 'parry'; b.f[0].lag = 16; b.f[0].t = 17; b.f[1].state = 'attack'; b.f[1].move = 'cross'; b.f[1].t = 7; step(b, [NO_INPUT, NO_INPUT]); assert.ok(b.f[0].hp < 100);
});
test('superman punch forgives a thumb that slides off the diagonal', () => {
  for (const [first, then] of [[1, 1], [1, 0], [0, 1]].map(([a, b]) => [{ x: a, y: -1 }, { x: b, y: 0 }])) { const s = fighting({ styles: ['mma'] }); for (let i = 0; i < 4; i++) step(s, [{ ...NO_INPUT, ...first }]); for (let i = 0; i < 5; i++) step(s, [{ ...NO_INPUT, ...then }]); step(s, [{ ...NO_INPUT, ...then, press: 'x' }]); assert.equal(s.f[0].move, 'superman'); }
  const s = fighting({ styles: ['mma'] }); for (let i = 0; i < 25; i++) step(s, [i < 4 ? { ...NO_INPUT, x: 1, y: -1 } : NO_INPUT]); step(s, [P('x')]); assert.equal(s.f[0].move, 'cross');
});
const superRun = (list, o = {}) => { const s = fighting({ cinematic: true, ...o }), log = []; s.f[0].meter = 100; let t = 0; const clock = s.clock; log.push(...step(s, [P('tri')])); while (s.super && t++ < 900) { const p = s.super.phase === 'charge' ? null : list(t, s); log.push(...step(s, [p || NO_INPUT, G]).map(e => ({ ...e, at: t }))); } return { s, log, t, clock }; };
test('super: charge, about four seconds of strikes, then one slow burning strike that ends it', () => {
  const r = superRun(t => t % 9 ? null : P(['sq', 'x', 'o'][t / 9 % 3])), hits = r.log.filter(e => e.type === 'pov-hit'), swings = r.log.filter(e => e.type === 'pov-swing');
  assert.ok(hits.length > 10, String(hits.length)); assert.equal(hits.filter(e => e.finish).length, 1); assert.equal(hits.at(-1).finish, true); assert.ok(r.t > 330 && r.t < 440, String(r.t));
  assert.ok(hits.at(-1).at - swings.at(-1).at > 25, 'slow motion'); assert.equal(r.s.super, null); assert.equal(r.s.f[1].state, 'down'); assert.equal(r.s.f[0].meter, 0); assert.ok(r.clock - r.s.clock < 3, 'clock waits');
  const lost = 100 - r.s.f[1].hp; assert.ok(lost > 24 && lost < 42, String(lost));
});
test('super: every strike is there, directions work, and doing nothing still throws the burning cross', () => {
  const S = { spin: 0 }, c = (style, press, x = 0, y = 0) => povCommand(S, { face: 1, diag: 0, style }, { press, x, y });
  assert.deepEqual([c('kickboxing', 'sq'), c('kickboxing', 'x'), c('kickboxing', 'o'), c('boxing', 'sq', 1), c('boxing', 'x', 1), c('boxing', 'o', 1), c('mma', 'x', 1, -1), c('kickboxing', 'o', 1, -1), c('boxing', 'sq', 0, -1), c('muaythai', 'x'), c('mma', 'o', 1), c('boxing', 'x', 0, 1), povCommand({ spin: 9 }, { face: 1, diag: 0, style: 'mma' }, { press: 'o' })],
    ['jab', 'cross', 'kick', 'hook', 'uppercut', 'overhand', 'superman', 'scissor', 'bodyJab', 'elbow', 'knee', 'airCross', 'spin']);
  const idle = superRun(() => null), h = idle.log.filter(e => e.type === 'pov-hit'); assert.equal(h.length, 1); assert.equal(h[0].move, 'cross'); assert.equal(h[0].finish, true);
});
test('super: only the burning strike can knock out, and the opponent keeps a blockable super', () => {
  const s = fighting({ cinematic: true }); s.f[0].meter = 100; s.f[1].hp = 4; step(s, [P('tri')]); let early = 0; for (let i = 0; i < 900 && s.phase === 'fight'; i++) { const e = step(s, [i % 8 ? NO_INPUT : P('o')]); if (s.super && s.super.phase === 'pov' && s.f[1].hp <= 0) early++; } assert.equal(early, 0); assert.equal(s.last.how, 'KO');
  const b = fighting({ cinematic: true }); b.f[1].meter = 100; step(b, [NO_INPUT, P('rush')]); assert.equal(b.super.i, 1); let blocked = 0; for (let i = 0; i < 160; i++) for (const e of step(b, [G, NO_INPUT])) blocked += e.type === 'block'; assert.ok(blocked >= 3); assert.equal(b.f[0].hp, 100);
});

test('first person: every announced strike reaches a player who stands still, and stepping back is a way out', () => {
  for (const move of ['sq', 'x', 'o']) { // each button, from the far edge of where the opponent throws
    const s = eyes({ tell: 20 }); s.f[1].x = s.f[0].x + 215; let hit = 0; for (let i = 0; i < 70; i++) for (const e of step(s, [NO_INPUT, i ? NO_INPUT : { ...NO_INPUT, press: move }])) hit += e.type === 'hit'; assert.equal(hit, 1, move);
  }
  const s = eyes({ tell: 20 }); s.f[1].x = s.f[0].x + 215; let hit = 0; for (let i = 0; i < 70; i++) for (const e of step(s, [{ ...NO_INPUT, x: -s.f[0].face }, i ? NO_INPUT : { ...NO_INPUT, press: 'sq' }])) hit += e.type === 'hit'; assert.equal(hit, 0);
});
