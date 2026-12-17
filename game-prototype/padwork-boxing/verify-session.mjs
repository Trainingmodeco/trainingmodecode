// Unit tests for the session layer's pure logic. Run: node verify-session.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src = fs.readFileSync(new URL('./src/session-layer.js', import.meta.url), 'utf8');
const store = {};
const warns = [];
const ctx = { window: {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, console: { warn: (...a) => warns.push(a) } };
vm.createContext(ctx);
vm.runInContext(src, ctx);                 // no DOM in this context: the DOM half must fail soft, not throw
const T = ctx.window.TMSession;
assert.ok(T, 'helpers exported even when the DOM half is unavailable');
assert.equal(warns.length, 1, 'DOM half stood down with exactly one warning');
assert.equal(warns[0][0], 'session layer disabled');

const day = 864e5, noon = new Date(2026, 11, 20, 12).getTime();
const at = n => ({ t: noon - n * day });

// --- streaks: consecutive local days ending today (or yesterday)
assert.equal(T.streakDays([], noon), 0);
assert.equal(T.streakDays([at(0), at(1), at(2)], noon), 3);
assert.equal(T.streakDays([at(1), at(2)], noon), 2, 'not trained yet today still keeps yesterday\'s streak');
assert.equal(T.streakDays([at(0), at(2)], noon), 1, 'a gap breaks it');
assert.equal(T.streakDays([at(3), at(4)], noon), 0, 'older than yesterday = no live streak');
assert.equal(T.streakDays([at(0), at(0), at(0)], noon), 1, 'many rounds one day = one day');
assert.equal(T.weekDays([at(0), at(1), at(6), at(8)], noon), 3);

// --- personal bests: per drill+mode, early rounds never set the bar, combo ranks by score
const rnd = o => ({ d: 'pads', m: 'touch', hit: 5, score: 0, early: false, ...o });
assert.equal(T.bestBefore([], rnd()), -1, 'no history');
assert.equal(T.bestBefore([rnd({ hit: 7 }), rnd({ hit: 9, early: true })], rnd()), 7, 'early round ignored');
assert.equal(T.bestBefore([rnd({ hit: 9, m: 'camera' })], rnd()), -1, 'touch and camera are separate bars');
assert.equal(T.metricOf(rnd({ d: 'combo', hit: 3, score: 450 })), 450);
assert.equal(T.metricOf(rnd({ d: 'defense', hit: 6 })), 6);

// --- summary + clean-round rule (>= 80% accuracy over at least 6 cues, and not ended early)
const c = { drill: 'pads', mode: 'touch', pace: 'Slow' };
assert.equal(T.summarize({ hit: 8, miss: 2, best: 4, score: 0 }, c, false).clean, true);
assert.equal(T.summarize({ hit: 8, miss: 2 }, c, false).acc, 80);
assert.equal(T.summarize({ hit: 7, miss: 2 }, c, false).clean, false, '78% is not clean');
assert.equal(T.summarize({ hit: 5, miss: 0 }, c, false).clean, false, 'under 6 cues is not clean');
assert.equal(T.summarize({ hit: 9, miss: 1, left: 25 }, c, true).clean, false, 'early is never clean');
assert.equal(T.summarize({ hit: 9, miss: 1, left: 25 }, c, true).sec, 35);
assert.equal(T.summarize({ hit: 9, miss: 1 }, c, false).xp, 45, 'xp formula unchanged: 5/hit + 2/best-streak');
assert.equal(T.summarize({ hit: 0, miss: 0 }, c, false).acc, 0, 'empty round does not divide by zero');

// --- app payload contract
const r1 = T.summarize({ hit: 9, miss: 1, best: 5 }, { drill: 'combo', mode: 'camera', pace: 'Fast' }, false, noon);
const r2 = T.summarize({ hit: 6, miss: 4, best: 2 }, { drill: 'combo', mode: 'camera', pace: 'Fast' }, false, noon + 9e4);
const p = T.payload([r1, r2], 3);
assert.deepEqual([p.v, p.type, p.feature, p.mode, p.difficulty], [1, 'padwork_result', 'practice_mode', 'boxing_combo', 'hard']);
assert.deepEqual([p.roundsPlanned, p.roundsCompleted, p.activeSeconds, p.strikesCalled, p.strikesLanded], [3, 2, 120, 20, 15]);
assert.equal(p.accuracy, 0.75);
assert.equal(p.cleanRounds, 1);
assert.equal(p.cameraVerified, true);
assert.equal(T.payload([r1, { ...r2, cam: false }], 3).cameraVerified, false, 'one touch round = not camera verified');
assert.equal(p.endedEarly, false);
assert.match(p.startedAt, /^\d{4}-\d\d-\d\dT/);
assert.ok(!('xp' in p), 'XP is not sent as authoritative; app recomputes it');
for (const k of Object.keys(p)) assert.ok(!/frame|image|video|landmark/i.test(k), 'payload carries counts only: ' + k);
console.log('PASS — streaks, weekly days, personal bests, clean-round rule, early-round handling, app payload contract, counts-only privacy');
