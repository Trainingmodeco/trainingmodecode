// After-workout suggestion (concept, docs/retention/SUGGESTION-CONCEPT.md): the
// rule module data/suggestions.js. Every owner rule: after combos or bag work,
// cardio or a cool-down; after a full-body workout, a stretch or cardio; no abs
// in the last week, abs; a 15 to 20 minute cardio circuit; the gates (no card
// after a stopped session, recovery only after a long or boss session), and
// free vs Pro. Ends with a voice report (not a failure: the card is not wired
// and nothing is recorded): every line it would say, planned against the real
// banks, and the keys still to record. Run with `npm run test:suggestions`
// (`--json <file>` writes the missing keys).
import fs from 'node:fs';
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

const S = await import('../components/training-mode/data/suggestions.js');
const SAMPLES = (await import('../components/training-mode/suggest-looks/suggestSamples.js')).SAMPLES;

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };
const section = (t) => console.log(`\n${t}`);
const NOW = new Date(2026, 11, 16, 18, 0).getTime();
const DAY = 86400000;
const ids = (r) => r.items.map((x) => x.id).join(',');
const run = (session, o = {}) => S.suggestNext(session, { now: NOW, pro: true, ...o });
const coreDay = [{ kind: 'quick', focus: 'Core', at: NOW - 2 * DAY }];

section('pure');
const sess = Object.freeze({ kind: 'combo', outcome: 'pass', minutes: 30, groups: Object.freeze([]) });
const a = run(sess, { history: coreDay });
const b = run(sess, { history: coreDay });
check('same input, same answer', JSON.stringify(a) === JSON.stringify(b));
check('reads no storage', store.size === 0);

section('gates: when no card shows');
for (const outcome of ['partial', 'fail', 'validation_failed', 'ended']) {
  const r = run({ kind: 'combo', outcome, minutes: 12 });
  check(`no card after a ${outcome} session (the near-miss panel's place)`, !r.show && r.gate === 'not-finished' && r.items.length === 0 && r.say.length === 0);
}
check('no card after a lesson', run({ kind: 'practice', outcome: 'pass', minutes: 10 }).gate === 'lesson');
check('no card after a session under 3 minutes', run({ kind: 'quick', outcome: 'pass', minutes: 2 }).gate === 'too-short');
check('no card with no session', S.suggestNext(null).gate === 'no-session');

section('after combos or bag work: cardio or a cool-down');
for (const kind of ['combo', 'bag', 'rounds', 'conditioning', 'camp', 'arcade-fight']) {
  const r = run({ kind, outcome: 'pass', minutes: 30 }, { history: coreDay });
  check(`${kind} 30 min: cool-down then cardio circuit`, ids(r) === 'cooldown,circuit', ids(r));
}
const shortBag = run({ kind: 'bag', outcome: 'pass', minutes: 12 }, { history: coreDay, pro: false });
check('bag 12 min: cardio circuit leads, cool-down after', ids(shortBag) === 'circuit,cooldown', ids(shortBag));
const cd = run({ kind: 'bag', outcome: 'pass', minutes: 30 }, { history: coreDay }).items[0];
check('the cool-down needs a new routine, with an existing stand-in', cd.needsNewRoutine && cd.target === 'needs-new-routine' && cd.standIn?.action === 'goCardioMode');
check('the cool-down names the bag', /the bag/.test(cd.why));
check('after combos it names the combos', /combos/.test(run({ kind: 'combo', outcome: 'pass', minutes: 30 }, { history: coreDay }).items[0].why));

section('after a full-body workout: a stretch or cardio');
const full = run({ kind: 'build', outcome: 'pass', minutes: 35, groups: ['Chest', 'Back', 'Quads', 'Hamstrings', 'Core'] });
check('full body 35 min: stretch then cardio circuit', ids(full) === 'stretch,circuit', ids(full));
check('the stretch needs a new routine, stand-in the mobility block', full.items[0].needsNewRoutine && full.items[0].standIn?.action === 'goMobility');
check('the stretch says why (full body)', full.items[0].rule === 'full-body');
check('Quick Mission FULL BODY is full body', S.isFullBody({ focus: 'Full Body' }) && S.trainedCore({ focus: 'Full Body' }));
check('upper alone is not full body', !S.isFullBody({ groups: ['Chest', 'Biceps'] }));
const qmFull = run({ kind: 'quick', outcome: 'pass', minutes: 20, focus: 'Full Body' });
check('QM full body 20 min: stretch, then a 15-minute cardio circuit', ids(qmFull) === 'stretch,circuit' && qmFull.items[1].minutes === 15, ids(qmFull));

section('no abs this week: abs');
const upper = run({ kind: 'build', outcome: 'pass', minutes: 20, groups: ['Chest', 'Triceps'] });
check('upper body, no core in 7 days: abs leads', upper.items[0].id === 'abs', ids(upper));
check('abs opens a 10-minute Quick Mission CORE', upper.items[0].target.action === 'goQuickMissionActive' && upper.items[0].target.with.quickMissionConfig.focus === 'CORE' && upper.items[0].minutes === 10);
check('core 2 days ago: no abs', !run({ kind: 'build', outcome: 'pass', minutes: 20, groups: ['Chest'] }, { history: coreDay }).items.some((x) => x.id === 'abs'));
check('core 8 days ago: abs again', run({ kind: 'build', outcome: 'pass', minutes: 20, groups: ['Chest'] }, { history: [{ kind: 'quick', focus: 'Core', at: NOW - 8 * DAY }] }).items.some((x) => x.id === 'abs'));
check('this session trained core: no abs', !run({ kind: 'quick', outcome: 'pass', minutes: 15, focus: 'Core' }).items.some((x) => x.id === 'abs'));
check('a row with no groups and no focus does not count as core', !S.coreInWindow([{ kind: 'build', at: NOW - DAY }], NOW));
check('a row from the future does not count', !S.coreInWindow([{ focus: 'Core', at: NOW + DAY }], NOW));
const combosNoAbs = run({ kind: 'combo', outcome: 'pass', minutes: 30 });
check('combos 30 min with no abs: cool-down, cardio, then abs (3 at most)', ids(combosNoAbs) === 'cooldown,circuit,abs', ids(combosNoAbs));
check('the abs line comes with "No abs this week."', upper.say.includes(S.SAY.noAbs));

section('the cardio circuit: 15 to 20 minutes');
check('20 minutes after a session under 20', S.circuitMinutes(S.circuitCfg(20)) === 20);
check('15 minutes after a longer one', S.circuitMinutes(S.circuitCfg(15)) === 15);
for (const m of [3, 10, 19, 20, 30, 44]) {
  const it = run({ kind: 'combo', outcome: 'pass', minutes: m }, { history: coreDay }).items.find((x) => x.id === 'circuit');
  check(`after ${m} min: ${it?.minutes} min, between 15 and 20`, it && it.minutes >= 15 && it.minutes <= 20 && it.minutes === (m < 20 ? 20 : 15));
}
check('it opens Cardio Mode on ROUNDS · CUSTOM', (() => { const t = S.TARGETS.circuit(20); return t.action === 'goCardioMode' && t.with.entry.setup.categoryId === 'rounds' && t.with.entry.setup.roundFormat === 'custom'; })());
check('no circuit when the session had its cardio finisher', !run({ kind: 'quick', outcome: 'pass', minutes: 20, focus: 'Upper', cardioDone: true }).items.some((x) => x.id === 'circuit'));
const cardio = run({ kind: 'cardio', outcome: 'pass', minutes: 25 }, { history: coreDay });
check('after cardio: cool-down then stretch, no more cardio', ids(cardio) === 'cooldown,stretch', ids(cardio));

section('recovery only: a long session, a boss, MAX OUT, three sessions today');
for (const [name, s, o] of [
  ['50 min', { kind: 'build', outcome: 'pass', minutes: 50, groups: ['Chest', 'Quads'] }, {}],
  ['a boss', { kind: 'arcade-fight', outcome: 'pass', minutes: 30, boss: true }, {}],
  ['MAX OUT', { kind: 'classic', outcome: 'pass', minutes: 20, maxEffort: true, focus: 'Upper' }, {}],
  ['third session today', { kind: 'combo', outcome: 'pass', minutes: 10 }, { sessionsToday: 3 }],
]) {
  const r = run(s, o);
  check(`${name}: only cool-down or stretch`, r.show && r.restOnly && r.items.every((x) => x.id === 'cooldown' || x.id === 'stretch'), ids(r));
}

section('short session');
const shortFree = run({ kind: 'quick', outcome: 'pass', minutes: 8, focus: 'Upper' }, { pro: false });
check('8 min upper, free: more work first (abs, cardio), stretch last', ids(shortFree) === 'abs,circuit,stretch', ids(shortFree));
const shortPro = run({ kind: 'quick', outcome: 'pass', minutes: 8, focus: 'Upper' }, { pro: true, limit: 4 });
check('8 min upper, Pro: also BURPEE HELL (a Pro classic)', shortPro.items.some((x) => x.id === 'burpee-hell' && x.pro));

section('free vs Pro');
check('a free athlete never sees a Pro target', [3, 8, 12, 14].every((m) => !run({ kind: 'quick', outcome: 'pass', minutes: m, focus: 'Lower' }, { pro: false, limit: 9 }).items.some((x) => x.pro)));
check('BURPEE HELL target is marked Pro', S.TARGETS.burpeeHell.pro === true);
check('every other target is free', ['abs', 'walkOff', 'mobility'].every((k) => !S.TARGETS[k].pro) && !S.TARGETS.circuit(15).pro);

section('shape');
for (const [name, smp] of Object.entries(SAMPLES)) {
  const r = S.suggestNext(smp.session, { history: smp.history, pro: smp.pro, now: smp.now, sessionsToday: smp.sessionsToday || 0 });
  const okShape = r.items.every((x) => x.id && x.title && x.why && Number.isFinite(x.minutes) && (x.target === 'needs-new-routine' ? x.needsNewRoutine && x.standIn : !x.needsNewRoutine && x.target.action));
  check(`sample ${name}: ${r.show ? ids(r) : `no card (${r.gate})`}, 3 at most, well formed`, okShape && r.items.length <= S.LIMIT && (smp.expect ? ids(r) === smp.expect : true), smp.expect);
}

section('spoken lines follow the voice rule (names and numbers in their own sentence)');
for (const l of S.allSpokenLines()) check(`"${l}"`, /^(Up next: [A-Za-z ]+\.|\d+ minutes\.|[A-Z][a-z ]+\.)$/.test(l));

// The voice report: every line planned against the real banks.
section('voice report (not wired, nothing recorded: informational)');
const { planClips, planLine } = await import('../components/training-mode/data/voiceClips.js');
const banks = Object.fromEntries(['female', 'male'].map((v) => {
  const m = JSON.parse(fs.readFileSync(new URL(`../public/voice/${v}/manifest.json`, import.meta.url), 'utf8'));
  return [v, { voice: v, base: `/voice/${v}/`, clips: Object.assign(Object.create(null), m.clips), buffers: new Map() }];
}));
const missing = new Map();
for (const line of S.allSpokenLines()) {
  for (const v of ['female', 'male']) {
    if (planClips(banks[v], line)) continue;
    for (const p of planLine(banks[v], line).missing) { const e = missing.get(p) || { voices: new Set(), line }; e.voices.add(v); missing.set(p, e); }
  }
}
for (const line of S.allSpokenLines()) console.log(`  ${[...missing.values()].some((e) => e.line === line) ? 'NEEDS' : 'plays'} ${line}`);
console.log(`  ${missing.size} keys to record: ${[...missing.keys()].map((k) => JSON.stringify(k)).join(', ')}`);
const ji = process.argv.indexOf('--json');
if (ji > 0) fs.writeFileSync(process.argv[ji + 1], JSON.stringify([...missing].map(([key, e]) => ({ key, voices: [...e.voices], line: e.line })), null, 1));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
