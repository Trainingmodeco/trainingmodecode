import test from 'node:test'; import assert from 'node:assert/strict';
import { createMatch, step, NO_INPUT, RULES, statsFrom } from '../src/sim.js';
import { createCpu, createDummy } from '../src/cpu.js'; import { createMotionInput, readPad, createDoubleTap } from '../src/input.js';
import { MOVES, STRIPS, lengthOf } from '../src/moves.js';
import { computeFighterProfile } from '../../../game-sync/fighterProfile.js';
const P = press => ({ x: 0, guard: false, press }), G = { x: 0, guard: true, press: null };
const ready = (gap = 150) => { const s = createMatch(); while (s.phase !== 'fight') step(s, []); s.f[0].x = 500; s.f[1].x = 500 + gap; return s; };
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
test('motion events become the same commands as buttons', () => { const m = createMotionInput(); m.feed({ type: 'STRIKE_JAB', confidence: .9 }); assert.equal(m.read().press, 'jab'); assert.equal(m.read().press, null); m.feed({ type: 'STRIKE_LEAD_HOOK' }); assert.equal(m.read().press, 'hook'); m.feed({ type: 'STRIKE_REAR_ROUNDHOUSE' }); assert.equal(m.read().press, 'kick'); m.feed({ type: 'DEFENSE_REAR_TEMPLE_BLOCK' }); assert.equal(m.read().guard, true); m.feed({ type: 'STRIKE_JAB', confidence: .2 }); assert.equal(m.read().press, null); m.feed({ type: 'FOOTWORK_ADVANCE' }); assert.equal(m.read(1).x, 1); m.feed({ type: 'TRACKING_LOST' }); assert.deepEqual(m.read(), { x: 0, guard: false, press: null }); });
test('jab, hook, roundhouse is one real combo from punching range', () => { for (const gap of [110, 130, 150, 170]) { const s = ready(gap); const after = { jab: 'hook', hook: 'kick' }; const ev = run(s, 110, i => P(i === 0 ? 'jab' : s.f[0].landed && s.f[0].state === 'attack' ? after[s.f[0].move] ?? null : null)); const hits = ev.filter(e => e.type === 'hit'); assert.deepEqual(hits.map(e => e.combo), [1, 2, 3], `gap ${gap}`); assert.equal(ev.filter(e => e.type === 'swing').length, 3); } });
test('the kick outreaches the jab, and the hook is short', () => { const lands = (c, gap) => run(ready(gap), 40, once(c)).some(e => e.type === 'hit'); assert.ok(lands('kick', 215)); assert.ok(!lands('jab', 215)); assert.ok(!lands('hook', 215)); });
test('a tired fighter cannot kick', () => { const s = ready(); s.f[0].stam = 1; run(s, 30, once('jab')); assert.ok(s.f[0].gassed); assert.ok(!run(s, 20, once('kick')).some(e => e.type === 'swing')); });
test('every move only asks for drawings that exist', () => { for (const m of Object.values(MOVES)) for (const [cell, , strip = m.strip] of m.cells) assert.ok(cell < STRIPS[strip], `${strip} ${cell}`); });
// The owner's command list, one row per move: the buttons pressed, and the strike that must come out.
const D = (x, y, press) => ({ x, y, guard: false, press }), swing = ev => ev.filter(e => e.type === 'swing' || e.type === 'super').map(e => e.move);
const back = i => (i === 0 ? D(-1, 0, 'back') : i === 12 ? D(0, 0, 'o') : NO_INPUT);
const jumpThen = (press, y = 0) => i => (i === 0 ? D(0, 1, null) : i === 14 ? D(0, y, press) : NO_INPUT);
for (const [what, play, want] of [
  ['□', once('sq'), 'jab'], ['✕', once('x'), 'cross'], ['○', once('o'), 'kick'],
  ['forward □', i => D(1, 0, i ? null : 'sq'), 'hook'], ['forward ✕', i => D(1, 0, i ? null : 'x'), 'uppercut'], ['forward ○', i => D(1, 0, i ? null : 'o'), 'teep'],
  ['forward, forward □', i => (i === 0 ? D(1, 0, 'dash') : i === 6 ? P('sq') : NO_INPUT), 'hook'],
  ['down-forward ✕', i => D(1, -1, i ? null : 'x'), 'superman'], ['down-forward ○', i => D(1, -1, i ? null : 'o'), 'dive'],
  ['back, back ○', back, 'spin'], ['up □', jumpThen('sq'), 'airJab'], ['up ✕', jumpThen('x'), 'airCross'], ['up ○', jumpThen('o'), 'airKick'], ['up △', jumpThen('tri'), 'airKnee'], ['up, down ○', jumpThen('o', -1), 'airDive'],
]) test(`command: ${what} is ${want}`, () => { const s = ready(240); assert.deepEqual(swing(run(s, 90, play)), [want]); assert.equal(s.f[0].y, 0); assert.ok(['idle', 'walk'].includes(s.f[0].state)); });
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
