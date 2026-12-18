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
const { SAMPLES, PRO_SAMPLES, HINT_SAMPLES } = await import('../components/training-mode/suggest-looks/suggestSamples.js');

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


// ── PRO: the personal layer ────────────────────────────────────────────────
const iso = (ms) => new Date(ms).toISOString();
const row = (daysAgo, type, extra = {}, now = NOW) => ({ type, completedAt: iso(now - daysAgo * DAY), completedCount: 1, totalCount: 1, xpEarned: 50, ...extra });
const facts = (rows, session, o = {}) => S.athleteFacts({ rows, session, now: NOW, weekSettings: { target: 4 }, ...o });
const pro = (session, rows, o = {}, fo = {}) => S.suggestPro(session, facts(rows, session, fo), { now: NOW, ...o });
// A steady athlete: every other day for 5 weeks, 30 min, upper/legs/core in turn.
const steady = [];
for (let d = 35, i = 0; d >= 2; d -= 2, i++) steady.push(row(d, 'Fit Mode', { kind: 'build', groups: [['Chest', 'Back'], ['Quads', 'Hamstrings'], ['Core']][i % 3], minutes: 30 }));

section('pro: pure, and the same gates as free');
const proSess = Object.freeze({ kind: 'build', outcome: 'pass', minutes: 18, groups: Object.freeze(['Chest']) });
check('same input, same answer', JSON.stringify(pro(proSess, steady)) === JSON.stringify(pro(proSess, steady)));
check('reads no storage', store.size === 0);
for (const outcome of ['partial', 'fail', 'ended']) check(`no Pro card after a ${outcome} session`, !pro({ kind: 'combo', outcome, minutes: 20 }, steady).show);
check('no Pro card after a lesson', pro({ kind: 'lesson', outcome: 'pass', minutes: 10 }, steady).gate === 'lesson');

section('pro: what the facts read from rows kept today');
check('a bonus row is no training', S.rowFacts({ type: 'Hybrid Training Bonus', completedAt: iso(NOW), completedCount: 1, xpEarned: 40 }) === null);
check('a refused row is no training', S.rowFacts(row(1, 'Combo Coach', { unverified: true })) === null);
check('Cardio minutes from completedTimeSeconds', S.rowFacts(row(1, 'Cardio', { completedTimeSeconds: 1500 })).minutes === 25);
check('Quick Mission SOLO minutes from elapsedSec', S.rowFacts(row(1, 'Quick Mission', { elapsedSec: 600 })).minutes === 10);
check('Combo Coach counts as fight work', S.rowFacts(row(1, 'Combo Coach')).regions.has('fight'));
check('a Fit row with no groups is unknown', S.rowFacts(row(1, 'Fit Mode')).unknown === true);
check('a Fit row stamped with groups is known', S.rowFacts(row(1, 'Fit Mode', { groups: ['Core'] })).regions.has('core'));
check('a HARD Fit row is hard', S.rowFacts(row(1, 'Fit Mode', { difficulty: 'Hard', groups: ['Chest'] })).hard);

section('pro: coach\'s pick from the athlete\'s gap, in their own numbers');
const noCore = steady.map((r) => (r.groups?.[0] === 'Core' && Date.parse(r.completedAt) > NOW - 15 * DAY ? { ...r, groups: ['Quads'] } : r));
const gp = pro(proSess, noCore);
check('no core in 14 days: CORE leads', gp.items[0].id === 'pro-core', ids(gp));
check('the reason is in their numbers: "Core: 0 of the last 14 days."', /^Core: 0 of the last 14 days\./.test(gp.items[0].because), gp.items[0].because);
check('the free ABS pick is folded into it (no double core)', !gp.items.some((x) => x.id === 'abs'));
check('sized to the minutes usually left (30 - 18 = 12)', gp.items[0].minutes === 12 && gp.items[0].target.with.quickMissionConfig.duration === 12, gp.items[0].minutes);
check('it says how many minutes are left of the usual', /12 minutes left of your usual 30/.test(gp.items[0].because));
check('light weights at home: the mission is Hybrid', pro(proSess, noCore, {}, { equipment: ['LIGHT_WEIGHTS'] }).items[0].target.with.quickMissionConfig.workoutType === 'Hybrid');
check('no gear: Bodyweight', gp.items[0].target.with.quickMissionConfig.workoutType === 'Bodyweight');
check('core trained 3 days ago: no core gap', !pro(proSess, steady).items.some((x) => x.id === 'pro-core'));
const unknownRows = [...noCore, row(3, 'Fit Mode', { minutes: 30 })];
check('a row of the window with no groups: no body-part claim', !pro(proSess, unknownRows).items.some((x) => /^pro-(core|upper|lower)$/.test(x.id)));
check('it never claims a gap it cannot know: free ABS still offered', pro(proSess, unknownRows).items.some((x) => x.id === 'abs' || x.id === 'pro-finisher'));
const fullFinisher = pro({ ...proSess, minutes: 10 }, steady, {}, { profile: { goal: 'Build Strength' } });
check('no gap but minutes left: a FINISHER sized to them', fullFinisher.items[0].id === 'pro-finisher' && fullFinisher.items[0].minutes === 20, ids(fullFinisher));
check('the finisher says why: usual minutes', /usually train 30 minutes\. 20 left/.test(fullFinisher.items[0].because));
check('sizes stay 5 to 20', [1, 4, 5, 12, 20, 33].every((m) => { const c = S.sizedCircuitCfg(m); const t = S.circuitMinutes(c); return t >= 5 && t <= 20; }));
check('goal sets the regions: a fighter is not told about upper body', !S.GOAL_REGIONS['Train Like a Fighter'].includes('upper'));
const fightGap = pro({ kind: 'quick', outcome: 'pass', minutes: 20, focus: 'Core' }, steady, {}, { profile: { goal: 'Train Like a Fighter', discipline: 'Muay Thai' }, equipment: ['HEAVY_BAG'] });
check('a fighter with no rounds in 14 days: MUAY THAI ROUNDS on the bag', fightGap.items[0].id === 'pro-fight' && fightGap.items[0].title === 'MUAY THAI ROUNDS' && fightGap.items[0].target.with.preset === 'Bag', `${ids(fightGap)} ${fightGap.items[0].title}`);
const weakest = S.athleteFacts({ rows: steady.map((r) => (r.groups?.includes('Hamstrings') ? { ...r, groups: ['Quads'] } : r)), now: NOW });
check('weakest muscle of the month: hamstrings 0 of 30', weakest.weakestMuscle?.muscle === 'hamstrings' && weakest.weakestMuscle.days === 0, JSON.stringify(weakest.weakestMuscle));

section('pro: recovery call when load is high');
const busy = [...steady.filter((r) => Date.parse(r.completedAt) < NOW - 7 * DAY), ...[1, 2, 3, 4, 5, 6].map((d) => row(d, 'Combo Coach', { kind: 'combo', minutes: 40 }))];
const rec = pro({ kind: 'combo', outcome: 'pass', minutes: 30 }, busy);
check('7 days in a row: recover mode, stretch then cool-down only', rec.mode === 'recover' && ids(rec) === 'stretch,cooldown', `${rec.mode} ${ids(rec)}`);
check('the reason: "7 training days of the last 7."', rec.items[0].because === '7 training days of the last 7.', rec.items[0].because);
check('no more work offered', !rec.items.some((x) => ['circuit', 'abs', 'burpee-hell'].includes(x.id) || x.id.startsWith('pro-')));
check('tomorrow: rest', rec.tomorrow.kind === 'rest');
const heavy = [...steady.filter((r) => Date.parse(r.completedAt) < NOW - 7 * DAY), row(2, 'Fit Mode', { groups: ['Chest'], minutes: 60 }), row(4, 'Fit Mode', { groups: ['Quads'], minutes: 60 })];
const hv = pro({ kind: 'build', outcome: 'pass', minutes: 40, groups: ['Back'] }, heavy);
check('minutes far over the usual week: recover, with both numbers', hv.mode === 'recover' && /160 minutes this week\. Your usual week is \d+\./.test(hv.items[0].because), `${hv.mode} ${hv.items[0]?.because}`);
const hardDays = [...steady.filter((r) => Date.parse(r.completedAt) < NOW - 7 * DAY), row(1, 'Fit Mode', { groups: ['Chest'], minutes: 20, difficulty: 'Hard' }), row(2, 'Fit Mode', { groups: ['Quads'], minutes: 20, difficulty: 'Hard' })];
check('three hard days in a row: recover', pro({ kind: 'classic', outcome: 'pass', minutes: 20, maxEffort: true, focus: 'Upper' }, hardDays).mode === 'recover');
check('a normal week: no recovery call', pro(proSess, steady).mode === 'build');
check('the free recovery-only rule still holds (boss)', pro({ kind: 'arcade-fight', outcome: 'pass', minutes: 30, boss: true }, steady).mode === 'recover');

section('pro: comeback (POWER)');
const old = steady.filter((r) => Date.parse(r.completedAt) < NOW - 12 * DAY);
const cb = pro({ kind: 'quick', outcome: 'pass', minutes: 15, focus: 'Full Body' }, old);
check('first session in 13+ days: comeback, STRETCH first', cb.mode === 'comeback' && cb.items[0].id === 'stretch', `${cb.mode} ${ids(cb)}`);
check('then a short workout of 10 minutes or under', cb.items.length === 2 && cb.items[1].id.startsWith('pro-') && cb.items[1].minutes <= 10 && cb.items[1].minutes >= 5, `${ids(cb)} ${cb.items[1]?.minutes}`);
check('an easy circuit in a comeback is 30 on, 30 off', (() => { const smp = PRO_SAMPLES.sam; const r = S.suggestPro(smp.session, S.athleteFacts({ ...smp.athlete, session: smp.session, now: smp.now }), { now: smp.now }); const c = r.items[1].target.with.entry.setup.cfgByStyle.intervals; return c.workSec === 30 && c.restSec === 30 && S.circuitMinutes(c) <= 10; })());
check('nothing in a comeback card runs over 10 minutes', cb.items.every((x) => x.minutes <= S.COMEBACK_WORK_MAX));
const cbCore = pro({ kind: 'build', outcome: 'pass', minutes: 15, groups: ['Chest'] }, old.filter((r) => !r.groups?.includes('Core')));
check('a short Quick Mission in a comeback is EASY', cbCore.items[1]?.target?.with?.quickMissionConfig ? cbCore.items[1].target.with.quickMissionConfig.difficulty === 'EASY' : true, JSON.stringify(cbCore.items[1]?.target?.with));
const gapDays = (n) => [...steady.filter((r) => Date.parse(r.completedAt) < NOW - (n + 1) * DAY && Date.parse(r.completedAt) < NOW - 30 * DAY), row(n, 'Fit Mode', { groups: ['Core'], minutes: 30 }), row(n + 2, 'Fit Mode', { groups: ['Chest'], minutes: 30 }), row(n + 4, 'Fit Mode', { groups: ['Quads'], minutes: 30 })];
check('7 days since the last session: not a comeback (more than 7 is)', pro(proSess, gapDays(7)).mode !== 'comeback' && S.isComeback(7) === false, pro(proSess, gapDays(7)).mode);
check('8 days since the last session: comeback', pro(proSess, gapDays(8)).mode === 'comeback', pro(proSess, gapDays(8)).mode);
check('the reason counts the days', /^First session in \d+ days\./.test(cb.items[0].because), cb.items[0].because);
check('tomorrow: train again (two in a row)', cb.tomorrow.kind === 'train' && /Two days in a row/.test(cb.tomorrow.why));
check('the chips say POWER 100%', cb.chips.includes('POWER 100%'), cb.chips.join(','));

section('pro: late session');
const lateNow = new Date(2026, 11, 16, 22, 30).getTime();
const morning = steady.map((r) => { const d = new Date(r.completedAt); d.setHours(7, 0, 0, 0); return { ...r, completedAt: d.toISOString() }; });
const lt = S.suggestPro({ ...proSess, minutes: 20 }, S.athleteFacts({ rows: morning, session: { ...proSess, minutes: 20 }, now: lateNow }), { now: lateNow });
check('22:30 for a morning athlete: stretch leads', lt.mode === 'late' && lt.items[0].id === 'stretch', `${lt.mode} ${ids(lt)}`);
check('it names both hours', /22:30, later than your usual 07:00/.test(lt.items[0].because), lt.items[0].because);
check('nothing over 10 minutes late at night, apart from recovery', lt.items.every((x) => x.minutes <= 10));
const at = (h, m = 0) => new Date(2026, 11, 16, h, m).getTime();
check('the late window opens at 18:00 for a morning athlete', S.isLate(18, 7) && !S.isLate(17.98, 7));
check('22:00 is late, and so is after it (23:30, 01:00)', S.isLate(22, 7) && S.isLate(23.5, 7) && S.isLate(1, 7) && !S.isLate(4, 7));
check('never for someone who usually trains in the evening (17:00 or later)', !S.isLate(20, 17) && !S.isLate(22, 19) && S.isLate(20, 16.9));
check('no usual hour known: the window alone decides', S.isLate(19, null) && !S.isLate(12, null));
const evening = steady.map((r) => { const d = new Date(r.completedAt); d.setHours(19, 0, 0, 0); return { ...r, completedAt: d.toISOString() }; });
const proAt = (rows, h) => S.suggestPro({ ...proSess, minutes: 20 }, S.athleteFacts({ rows, session: { ...proSess, minutes: 20 }, now: at(h) }), { now: at(h) });
check('a morning athlete at 18:30: late (stretch leads)', proAt(morning, 18.5).mode === 'late', proAt(morning, 18.5).mode);
check('a morning athlete at 17:30: not late', proAt(morning, 17.5).mode === 'build', proAt(morning, 17.5).mode);
check('an evening athlete at 20:00: not late', proAt(evening, 20).mode === 'build', proAt(evening, 20).mode);

section('pro: tomorrow and the week streak');
const thisWeek = (target) => S.athleteFacts({ rows: steady, session: proSess, now: NOW, weekSettings: { target } }).week.thisWeek;
const tight = pro(proSess, steady, {}, { weekSettings: { target: 6 } });
const tw = thisWeek(6);
check('when the week needs every day left, tomorrow says the streak', 6 - tw.done >= 6 - tw.todayIndex ? tight.tomorrow.streak && /more day/.test(tight.tomorrow.why) : true, JSON.stringify(tight.tomorrow));
check('and the coach says "Keep the streak alive."', !tight.tomorrow.streak || tight.say.includes(S.SAY_PRO.streak));
const restPlan = pro(proSess, steady, {}, { gamePlan: { restDays: ['thu'] }, weekSettings: { target: 2 } });
check('the game plan says rest tomorrow (Thursday): tomorrow is rest', restPlan.tomorrow.kind === 'rest' && /plan/.test(restPlan.tomorrow.why), JSON.stringify(restPlan.tomorrow));
check('a second session today is never sold as a streak-saver (today already counts)', !pro(proSess, steady).items.some((x) => /streak/i.test(x.because || '')));

for (const [name, smp] of Object.entries(PRO_SAMPLES)) {
  const r = S.suggestPro(smp.session, S.athleteFacts({ ...smp.athlete, session: smp.session, now: smp.now }), { now: smp.now });
  if (r.tomorrow?.region) check(`athlete ${name}: tomorrow (${r.tomorrow.title}) repeats none of today's picks`, !r.items.some((x) => x.region === r.tomorrow.region));
}

section('pro: learning (too few sessions)');
const lr = pro({ kind: 'bag', outcome: 'pass', minutes: 12 }, [row(2, 'Fight Focus', { justTrain: true, minutes: 12 })]);
check('1 session banked: free picks, a line saying Pro is learning', lr.mode === 'learning' && lr.learning.need === 2 && lr.items.length <= S.LIMIT && /2 more sessions/.test(lr.learning.line), lr.learning?.line);

section('pro: shape');
for (const [name, smp] of Object.entries(PRO_SAMPLES)) {
  const f = S.athleteFacts({ ...smp.athlete, session: smp.session, now: smp.now });
  const r = S.suggestPro(smp.session, f, { now: smp.now });
  const okShape = r.show && r.items.length >= 1 && r.items.length <= S.PRO_LIMIT && r.items.every((x) => x.id && x.title && x.because && Number.isFinite(x.minutes) && (x.target === 'needs-new-routine' ? x.standIn : x.target.action));
  const e = smp.expect || {};
  const okExpect = r.mode === e.mode && (!e.top || r.items[0].id === e.top) && (!e.minutes || r.items[0].minutes === e.minutes) && (!e.second || r.items[1]?.id === e.second);
  check(`athlete ${name}: ${r.mode} · ${ids(r)}`, okShape && okExpect, JSON.stringify({ e, got: { mode: r.mode, top: r.items[0]?.id, min: r.items[0]?.minutes } }));
  check(`athlete ${name}: row reasons fit a 360 px row (30 chars)`, r.items.every((x) => !x.tag || x.tag.length <= 30) && r.chips.every((c) => c.length <= 14), r.items.map((x) => x.tag).join('|') + ' ' + r.chips.join('|'));
  check(`athlete ${name}: the top reason fits two lines (90 chars)`, r.items[0].because.length <= 90, r.items[0].because);
}
const tops = new Set(Object.values(PRO_SAMPLES).map((smp) => { const r = S.suggestPro(smp.session, S.athleteFacts({ ...smp.athlete, session: smp.session, now: smp.now }), { now: smp.now }); return `${r.mode}:${r.items[0].id}`; }));
check('different athletes get different cards', tops.size >= 5, [...tops].join(' '));

section('free vs Pro, and the quiet hint');
check('the free card is unchanged: the same picks with or without Pro facts', ids(run({ kind: 'combo', outcome: 'pass', minutes: 30 }, { history: coreDay, pro: false })) === 'cooldown,circuit');
const freeR = run({ kind: 'combo', outcome: 'pass', minutes: 30 }, { history: coreDay, pro: false });
// Training days by days ago (0 = today), one session each unless doubled.
const daysRows = (days, doubled = []) => [...days, ...doubled].map((d) => row(d, 'Combo Coach', { kind: 'combo', minutes: 20 }));
// 5 days a week for 2 weeks, 2 days doubled: 12 sessions, 5 + 5 days.
const often = daysRows([0, 1, 2, 3, 4, 7, 8, 9, 10, 11], [0, 7]);
check('frequent: 5 + 5 days, 12 sessions in 14 days', S.frequentTrainer(often, NOW).frequent, JSON.stringify(S.frequentTrainer(often, NOW)));
check('edge: exactly 4 days each week and 12 sessions: frequent', S.frequentTrainer(daysRows([0, 1, 2, 3, 7, 8, 9, 10], [0, 1, 7, 8]), NOW).frequent);
check('edge: 11 sessions: not frequent', !S.frequentTrainer(daysRows([0, 1, 2, 3, 7, 8, 9, 10], [0, 1, 7]), NOW).frequent);
check('edge: 3 days in one of the weeks (even with 12 sessions): not frequent', !S.frequentTrainer(daysRows([0, 1, 2, 7, 8, 9, 10, 11], [0, 1, 2, 7]), NOW).frequent);
check('one strong week only: not frequent (it must hold for 2 weeks)', !S.frequentTrainer(daysRows([0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5]), NOW).frequent);
check('rows older than 14 days do not count', !S.frequentTrainer(often.map((r) => ({ ...r, completedAt: iso(Date.parse(r.completedAt) - 14 * DAY) })), NOW).frequent);
check('a bonus or refused row does not count', !S.frequentTrainer([...daysRows([0, 1, 2, 3, 7, 8, 9, 10], [0, 1, 7]), row(8, 'Combo Coach', { unverified: true })], NOW).frequent);
check('hint: a frequent free athlete, first time: shown', S.proHintDue({ result: freeR, rows: often, now: NOW }));
check('hint: an occasional free athlete: never', !S.proHintDue({ result: freeR, rows: daysRows([0, 2, 4, 7, 9, 11]), now: NOW }));
check('hint: never for Pro, however often', !S.proHintDue({ pro: true, result: freeR, rows: often, now: NOW }));
check('hint: never on a recovery-only card', !S.proHintDue({ result: run({ kind: 'arcade-fight', outcome: 'pass', minutes: 30, boss: true }, { pro: false }), rows: often, now: NOW }));
check('hint: then not again for 30 days (29 no, 30 yes)', !S.proHintDue({ result: freeR, rows: often, lastShownAt: NOW - 29 * DAY, now: NOW }) && S.proHintDue({ result: freeR, rows: often, lastShownAt: NOW - 30 * DAY, now: NOW }));
check('hint copy is one short line', S.PRO_HINT.length <= 50);
for (const [name, smp] of Object.entries(HINT_SAMPLES)) {
  const r = S.suggestNext(smp.session, { history: S.athleteFacts({ rows: smp.rows, now: smp.now }).history, pro: false, now: smp.now });
  check(`hint sample ${name}: note ${smp.expectHint ? 'shown' : 'not shown'}`, S.proHintDue({ result: r, rows: smp.rows, now: smp.now }) === smp.expectHint);
}

section('pro spoken lines follow the voice rule');
for (const l of S.allProSpokenLines()) check(`"${l}"`, /^([A-Z][A-Za-z' ]+: [a-z][a-z ]+\.|[A-Z][a-z' ]+\.|\d+ minutes\.)$/.test(l));

// ── The wired free card (data/suggestCard, stage 1) ─────────────────────────
section('wired: the gate');
const C = await import('../components/training-mode/data/suggestCard.js');
const U = await import('../components/training-mode/data/userStats.js');
check('SUGGEST_CARD is off (owner preview only)', C.SUGGEST_CARD === false);
store.clear();
check('gate off for everyone', C.suggestCardOn() === false);
store.set('tm_owner_preview', '1');
check('gate on in the owner preview', C.suggestCardOn() === true);
store.clear();

section('wired: the hand-off to the end screen');
C.noteFinishedSession({ kind: 'combo', outcome: 'pass', minutes: 30 }, NOW);
check('the end screen takes the finished session once', C.takeFinishedSession(NOW + 2000)?.kind === 'combo' && C.takeFinishedSession(NOW + 2001) === null);
C.noteFinishedSession({ kind: 'combo', outcome: 'pass', minutes: 30 }, NOW);
check('a stale note is dropped', C.takeFinishedSession(NOW + C.NOTE_TTL_MS + 1) === null);
C.noteFinishedSession({ kind: 'combo', outcome: 'pass', minutes: 30 }, NOW); C.clearFinishedSession();
check('a new session start clears the note', C.takeFinishedSession(NOW) === null);
check('nothing noted, nothing taken', C.takeFinishedSession(NOW) === null && !C.hasPendingSession());

section('wired: sessions from what App holds');
const ff = C.fightSession({ cfg: { mode: 'Just Train', rounds: 6, roundMin: 3, restSec: 60, preset: 'Bag 6×3' }, done: 6, total: 6, pass: true });
check('Just Train Bag 6×3: bag, 23 minutes, pass', ff.kind === 'bag' && ff.minutes === 23 && ff.outcome === 'pass', JSON.stringify(ff));
check('a Fight Focus stopped early is not finished', C.fightSession({ cfg: { rounds: 8, roundMin: 3 }, done: 3, total: 8, pass: true }).outcome === 'not-finished');
check('a refused Fight Focus is not finished', C.fightSession({ cfg: { rounds: 3, roundMin: 3 }, done: 3, total: 3, pass: false }).outcome === 'not-finished');
check('Tabata rounds: rounds kind, short', (() => { const x = C.fightSession({ cfg: { mode: 'Technical', rounds: 8, roundMin: 20 / 60, restSec: 10 }, done: 8, total: 8, pass: true }); return x.kind === 'rounds' && x.minutes > 3 && x.minutes < 5; })());
check('Combo Coach: combo', C.comboSession({ cfg: { roundMin: 3 }, done: 5, total: 5, pass: true }).kind === 'combo');
const fit = C.fitSession({ cfg: { duration: 35, muscleGroups: ['Chest', 'Quads'] }, done: 8, total: 8 });
check('Workout Builder: build, groups, minutes', fit.kind === 'build' && fit.minutes === 35 && fit.groups.length === 2 && fit.outcome === 'pass');
check('Workout Builder ended early: not finished', C.fitSession({ cfg: {}, done: 3, total: 8 }).outcome === 'not-finished');
check('a program day: program', C.fitSession({ cfg: { programId: 'ppl' }, done: 1, total: 1 }).kind === 'program');
const qm = C.questSession({ cfg: { focus: 'Core', duration: 10 }, result: {}, pass: true });
check('Quick Mission generated: quick, its focus, its minutes', qm.kind === 'quick' && qm.focus === 'Core' && qm.minutes === 10);
check('Quick Mission at your pace: minutes from the clock', C.questSession({ cfg: { duration: 20 }, result: { elapsedSec: 600 }, pass: true }).minutes === 10);
check('a library (v2) mission has no focus (unknown)', !('focus' in C.questSession({ cfg: { v2: true, focus: 'Core' }, result: {}, pass: true })));
check('a classic: classic, no focus', (() => { const x = C.questSession({ cfg: { focus: 'Core' }, result: {}, pass: true, classic: true }); return x.kind === 'classic' && !x.focus; })());
check('Combat Conditioning on the bag: bag', C.conditioningSession({ mission: { estimatedMinutes: 20, drills: [{ equipment: 'Heavy Bag' }] }, result: { completed: true }, pass: true }).kind === 'bag');
check('Combat Conditioning refused: not finished', C.conditioningSession({ mission: {}, result: { completed: true }, pass: false }).outcome === 'not-finished');
check('Cardio Mode: cardio, minutes from the log', C.cardioSession({ completedTimeSeconds: 1620 }).minutes === 27);

section('wired: the free card from real rows');
const coreRow = { id: 'c', type: 'Quick Mission', completedAt: new Date(NOW - 2 * DAY).toISOString(), completedCount: 5, totalCount: 5, xpEarned: 90, kind: 'quick', focus: 'Core', minutes: 10 };
const oldRow = { id: 'o', type: 'Quick Mission', completedAt: new Date(NOW - 2 * DAY).toISOString(), completedCount: 5, totalCount: 5, xpEarned: 90 };
const upperS = { kind: "build", outcome: "pass", minutes: 18, groups: ["chest", "triceps"] };
check('a stamped core row this week: no ABS', !C.freeSuggestion(upperS, { rows: [coreRow], now: NOW }).items.some((x) => x.id === 'abs'));
check('an old row (no stamp) is unknown, never core: ABS', C.freeSuggestion(upperS, { rows: [oldRow], now: NOW }).items.some((x) => x.id === 'abs'));
const today = (h) => ({ id: `t${h}`, type: 'Fight Focus', completedAt: new Date(NOW - h * 3600000).toISOString(), completedCount: 3, totalCount: 3, xpEarned: 60 });
const third = C.freeSuggestion({ kind: 'combo', outcome: 'pass', minutes: 20 }, { rows: [today(5), today(3), today(0)], now: NOW });
check('the third session today: recovery only', third.restOnly && third.items.every((x) => x.id === 'cooldown' || x.id === 'stretch'), ids(third));
const freeShort = C.freeSuggestion({ kind: 'quick', outcome: 'pass', minutes: 8, focus: 'Lower' }, { rows: [], now: NOW });
check('free: never a Pro pick, at most 3', freeShort.items.length <= 3 && !freeShort.items.some((x) => x.pro), ids(freeShort));
check('free: no card after a stopped session', !C.freeSuggestion({ kind: 'combo', outcome: 'not-finished', minutes: 20 }, { now: NOW }).show);

section('wired: every free target starts a real action');
const starts = [];
C.setSuggestStarter((t) => { starts.push(t.action); return true; });
const freeIds = new Set();
for (const smp of Object.values(SAMPLES)) for (const it of S.suggestNext(smp.session, { history: smp.history, pro: false, now: smp.now }).items) freeIds.add(it.id);
const all = [S.suggestNext({ kind: 'cardio', outcome: 'pass', minutes: 27 }, { now: NOW }), S.suggestNext({ kind: 'bag', outcome: 'pass', minutes: 12 }, { now: NOW }), S.suggestNext({ kind: 'build', outcome: 'pass', minutes: 18, groups: ['chest'] }, { now: NOW })].flatMap((r) => r.items);
for (const it of all) freeIds.add(it.id);
check('the free card offers exactly ABS, CARDIO CIRCUIT, COOL-DOWN, STRETCH', [...freeIds].sort().join(',') === 'abs,circuit,cooldown,stretch', [...freeIds].join(','));
const ACTIONS = new Set(['goQuickMissionActive', 'goCardioMode', 'goMobility', 'goJustTrain']);
for (const it of all) {
  const t = C.launchOf(it);
  check(`${it.id}: launches ${t?.action}${it.needsNewRoutine ? ' (stand-in, labelled STAND-IN)' : ''}`, !!t && ACTIONS.has(t.action) && C.startSuggestion(it) && (!it.needsNewRoutine || !!t.short));
}
const circ = all.find((x) => x.id === 'circuit');
const ce = C.cardioEntry(circ.target.with);
check('the circuit opens Cardio Mode ROUNDS CUSTOM 40/20 and starts at once', ce.autoStart && ce.setup.categoryId === 'rounds' && ce.setup.roundFormat === 'custom' && ce.setup.intervalMode === 'target' && ce.setup.cfgByStyle.intervals.workSec === 40 && ce.setup.cfgByStyle.intervals.restSec === 20);
check('the circuit is its minutes on the clock', [15, 20].every((m) => S.circuitMinutes(S.circuitCfg(m)) === m));
const jt = C.justTrainCfg({ discipline: 'Muay Thai', rounds: 4, roundSec: 180, restSec: 60, preset: 'Bag' });
check('rounds (goJustTrain): a Just Train timer cfg, 4 × 3:00, free flow', jt.mode === 'Just Train' && jt.rounds === 4 && jt.roundMin === 3 && jt.restSec === 60 && jt.blockRounds.length === 4 && jt.preset === 'Bag');
C.setSuggestStarter(null);
check('no starter registered: START does nothing', C.startSuggestion(all[0]) === false);

section('wired: the row stamp (backward compatible)');
check('the stamp keeps known small fields only', JSON.stringify(C.rowStamp({ kind: 'build', groups: ['Chest', 'chest', ''], minutes: 34.6, focus: 'x'.repeat(40), cardioDone: true, junk: 1 })) === JSON.stringify({ kind: 'build', groups: ['chest'], focus: 'x'.repeat(24), minutes: 35, cardioDone: true }));
check('an unknown kind is no stamp', C.rowStamp({ kind: 'nap' }) === null && C.rowStamp(null) === null);
store.clear();
U.addFitModeSession(8, 8, 'Normal');
const xpBefore = U.loadStats().xp;
check('stampLastSession merges into the row just banked', U.stampLastSession('Fit Mode', C.rowStamp(fit)) === true);
const r0 = U.loadStats().sessions.at(-1);
check('the row keeps its XP, counts and id, and gains kind, groups, minutes', r0.kind === 'build' && r0.minutes === 35 && r0.groups.join() === 'chest,quads' && r0.completedCount === 8 && r0.xpEarned > 0 && U.loadStats().xp === xpBefore && typeof r0.id === 'string');
check('a row is stamped once', U.stampLastSession('Fit Mode', { kind: 'quick' }) === false && U.loadStats().sessions.at(-1).kind === 'build');
check('another type is left alone', U.stampLastSession('Combo Coach', { kind: 'combo' }) === false);
check('an old row (over a minute) is left alone', (() => { const st = U.loadStats(); st.sessions.push({ ...oldRow, completedAt: new Date(Date.now() - 120000).toISOString() }); localStorage.setItem('tm_user_stats', JSON.stringify(st)); return U.stampLastSession('Quick Mission', { kind: 'quick' }, Date.now()) === false; })());
const W = await import('../components/training-mode/data/weekStreak.js');
check('a stamped row is still a training row (week streak, POWER)', W.isTrainingRow(r0));
U.addCardioSession({ completedTimeSeconds: 1500 });
const cr = U.loadStats().sessions.at(-1);
check('a Cardio row carries kind cardio and its minutes', cr.kind === 'cardio' && cr.minutes === 25);
store.clear();

section('wired: App, the end screens, voiceless');
const src = (f) => fs.readFileSync(new URL(`../components/training-mode/${f}`, import.meta.url), 'utf8');
const app = src('App.jsx');
for (const [fn, type] of [['addFightFocusSession(done', 'Fight Focus'], ['addComboCoachSession(done', 'Combo Coach'], ['addFitModeSession(done', 'Fit Mode'], ['addCombatConditioningSession(', 'Combat Conditioning']]) {
  const i = app.indexOf(fn);
  check(`App stamps the ${type} row right after banking it`, i > 0 && app.slice(i, i + 400).includes(`finishedSession('${type}'`));
}
check('App stamps both Quick Mission runs', (app.match(/finishedQuest\(/g) || []).length === 2);
check('App notes a finished session only with the card on', /if \(s\?\.outcome === 'pass' && suggestCardOn\(\)\) noteFinishedSession\(s\);\s*else clearFinishedSession\(\);/.test(app));
check('a new session start clears the note', /const freshStart = \(dest\) => \{\s*clearFinishedSession\(\);/.test(app));
const mc = src('shared/MissionComplete.jsx');
check('MissionComplete opens the card only on a win with no near-miss panel', mc.includes("suggest && variant === 'success' && !showNearMiss"));
const sheet = src('shared/SuggestSheet.jsx');
check('the card says nothing out loud (no voice import, no speak call)', !/voiceCoach|speak|preloadCoachLines|audioEngine/.test(sheet));
check('the card banks nothing', !/add\w+Session|addBonusXp|saveStats|setItem/.test(sheet));
check('Cardio Mode passes `suggest` only from its own log', (src('CardioMode.jsx').match(/\bsuggest\b\n/g) || []).length === 1);

// ── The PRO layer, wired (data/suggestCard, stage 2) ────────────────────────
section('wired pro: the gate (SUGGEST_PRO, owner preview only)');
store.clear();
check('SUGGEST_PRO is off (owner preview only)', C.SUGGEST_PRO === false);
check('Pro layer off for everyone', C.suggestProOn() === false);
check('stage 1 (layer off): the free card, no note, whatever the entitlement', JSON.stringify(C.cardKind({ layer: false, view: true, entitled: true })) === JSON.stringify({ pro: false, note: false, source: 'stage1' }));
store.set('tm_owner_preview', '1');
check('Pro layer on in the owner preview', C.suggestProOn() === true);
store.clear();
check('layer on: the entitlement decides (Pro)', C.cardKind({ layer: true, view: null, entitled: true }).pro === true);
check('layer on: a free athlete gets the free card, note allowed', (() => { const k = C.cardKind({ layer: true, view: null, entitled: false }); return !k.pro && k.note; })());
check("the owner's switch overrides the entitlement both ways", C.cardKind({ layer: true, view: true, entitled: false }).pro === true && C.cardKind({ layer: true, view: false, entitled: true }).pro === false);

section("wired pro: the owner's view switch (?pro=1), test hosts only");
const pv = (href, owner = true) => C.ownerProView({ href, owner, storage: localStorage });
store.clear();
check('localhost, owner, ?pro=1: Pro view, remembered', pv('http://localhost:8081/?pro=1') === true && store.get(C.PRO_VIEW_KEY) === '1' && pv('http://localhost:8081/') === true);
check('a deploy preview, owner, ?pro=0: free view', pv('https://deploy-preview-110--lovely-hummingbird-5282da.netlify.app/?pro=0') === false);
check('?pro=auto hands it back to the entitlement', pv('http://localhost:8081/?pro=auto') === null && !store.has(C.PRO_VIEW_KEY));
store.clear();
check('REFUSED on the live site: apptrainingmode.com ?pro=1 is ignored and stores nothing', pv('https://apptrainingmode.com/?pro=1') === null && !store.has(C.PRO_VIEW_KEY));
check('REFUSED on the production netlify.app ?pro=1', pv('https://lovely-hummingbird-5282da.netlify.app/?pro=1') === null && !store.has(C.PRO_VIEW_KEY));
store.set(C.PRO_VIEW_KEY, '1');
check('REFUSED on the live site even when a test host stored it', pv('https://apptrainingmode.com/') === null && pv('https://www.apptrainingmode.com/?pro=0') === null && store.get(C.PRO_VIEW_KEY) === '1');
check('REFUSED without the owner flag, even on a test host', pv('http://localhost:8081/?pro=1', false) === null);
check('the switch reads the owner flag itself when not handed it', (() => { store.clear(); const a = C.ownerProView({ href: 'http://localhost/?pro=1', storage: localStorage }); store.set('tm_owner_preview', '1'); const b = C.ownerProView({ href: 'http://localhost/?pro=1', storage: localStorage }); store.clear(); return a === null && b === true; })());

section('wired pro: only what is stored');
store.clear();
check('gear never set: no gear claimed (loadEquipment would assume all)', C.storedEquipment(localStorage).length === 0);
store.set('tm_equipment', JSON.stringify(['HEAVY_BAG']));
check('gear set: read as set', C.storedEquipment(localStorage).join() === 'HEAVY_BAG');
store.clear();
const { ATHLETES, TABATA, row: seedRow } = await import('./suggest-pro-athletes.mjs');
const atStart = (a, plus = 5) => new Date(2026, 11, 18, a.start[0], a.start[1] + plus).getTime();
const ownRow = (now, kind = 'rounds') => ({ id: 'own', type: 'Fight Focus', completedAt: new Date(now - 20000).toISOString(), completedCount: 8, totalCount: 8, xpEarned: 50, kind, minutes: 4 });
const proFor = (a, o = {}) => { const now = o.now || atStart(a); return C.suggestionFor(o.session || TABATA, { kind: { pro: !a.free, note: !!a.free }, rows: [...a.rows(now), ...(o.own === false ? [] : [ownRow(now)])], now, profile: a.profile, gamePlan: a.gamePlan, equipment: a.equipment || [], weekSettings: { target: 4 }, features: o.features || { weeks: true, power: true }, lastHintAt: o.lastHintAt ?? null }); };
check("the session's own row (banked a moment ago) is found and left out of the facts", C.ownRowIndex([seedRow(NOW, 1, 'quick', 10), ownRow(NOW)], TABATA, NOW) === 1 && C.ownRowIndex([seedRow(NOW, 1, 'quick', 10)], TABATA, NOW) === -1);
const twoBanked = C.proSuggestion(TABATA, { rows: [seedRow(NOW, 3, 'rounds', 20), seedRow(NOW, 1, 'rounds', 20), ownRow(NOW)], now: NOW });
check('learning under 3 sessions: 2 banked + this one is still learning ("1 more session")', twoBanked.mode === 'learning' && twoBanked.learning.need === 1 && /1 more session to go/.test(twoBanked.learning.line), twoBanked.learning?.line);
check('learning: no personal claims (no chips, no tomorrow, reasons are the free ones)', twoBanked.chips.length === 0 && !twoBanked.tomorrow && twoBanked.items.every((x) => x.because === x.why));
const MORNING = new Date(2026, 11, 16, 8, 0).getTime();
const noProfile = C.proSuggestion({ kind: 'cardio', outcome: 'pass', minutes: 20 }, { rows: ATHLETES.muayThai.rows(MORNING), now: MORNING, profile: { goal: 'Train Like a Fighter' }, equipment: [] });
const fightPick = noProfile.items.find((x) => x.id === 'pro-fight');
check('no discipline stored: the rounds pick names none ("ROUNDS"), no bag claimed', !!fightPick && fightPick.title === 'ROUNDS' && !/bag/.test(fightPick.why) && fightPick.target.with.discipline === null, JSON.stringify(fightPick && { t: fightPick.title, w: fightPick.why }));
const muayGap = C.proSuggestion({ kind: 'cardio', outcome: 'pass', minutes: 20 }, { rows: ATHLETES.muayThai.rows(MORNING), now: MORNING, profile: ATHLETES.muayThai.profile, equipment: ATHLETES.muayThai.equipment });
check('discipline and bag stored: MUAY THAI ROUNDS on the bag', muayGap.items[0].id === 'pro-fight' && muayGap.items[0].title === 'MUAY THAI ROUNDS' && /on the bag/.test(muayGap.items[0].why) && muayGap.items[0].target.with.preset === 'Bag', ids(muayGap));
const cbPlain = proFor(ATHLETES.comeback);
const cbNoFeat = proFor(ATHLETES.comeback, { features: { weeks: false, power: false } });
check('POWER switched off: the chips never name it', cbPlain.chips.includes('POWER 100%') && !cbNoFeat.chips.some((c) => /POWER/.test(c)), cbNoFeat.chips.join(','));
check('week streak switched off: no streak chip, no streak line tomorrow', !cbNoFeat.chips.some((c) => /STREAK|DAYS$/.test(c)) && !cbNoFeat.tomorrow.streak && !cbNoFeat.say.includes(S.SAY_PRO.streak), JSON.stringify(cbNoFeat.tomorrow));
check('a fractional session (TABATA 3.8 min) gives whole minutes in every reason', Object.values(ATHLETES).every((a) => proFor(a).items.every((x) => !/\d\.\d/.test(`${x.because || ''} ${x.tag || ''}`))));
check('a HARD session is stamped hard (Pro load rule)', C.rowStamp(C.questSession({ cfg: { difficulty: 'Hard', focus: 'Core', duration: 20 }, pass: true })).hard === true && !('hard' in C.rowStamp(C.questSession({ cfg: { difficulty: 'Normal', duration: 20 }, pass: true }))));

section('wired pro: the athletes of the live check');
for (const [name, a] of Object.entries(ATHLETES)) {
  const r = proFor(a);
  if (a.free) { check(`${name}: the free card + the quiet note (${ids(r)})`, !r.pro && r.note === true && r.items.length <= 3 && !r.items.some((x) => x.pro)); continue; }
  const e = a.expect;
  check(`${name}: ${r.mode} · ${ids(r)}`, r.pro && r.mode === e.mode && r.items[0].id === e.top && (!e.second || r.items[1]?.id === e.second), JSON.stringify({ e, got: [r.mode, ids(r)] }));
  check(`${name}: at most 5 picks, each with its reason`, r.items.length <= S.PRO_LIMIT && r.items.every((x) => x.because));
}
check('boxer: CORE sized to the usual minutes left (capped at 20), "Core: 0 of the last 14 days."', (() => { const r = proFor(ATHLETES.boxer); const t = r.items[0]; return t.minutes === 20 && t.target.with.quickMissionConfig.duration === 20 && t.target.with.quickMissionConfig.focus === 'CORE' && /^Core: 0 of the last 14 days\. 26 minutes left of your usual 30\.$/.test(t.because); })());
check('heavy week: "7 training days of the last 7.", tomorrow REST, no more work', (() => { const r = proFor(ATHLETES.heavy); return r.items[0].because === '7 training days of the last 7.' && r.tomorrow.kind === 'rest' && r.items.every((x) => x.id === 'stretch' || x.id === 'cooldown'); })());
check('comeback at 19:31: stretch first, then an EASY 10-minute core mission (comeback beats late)', (() => { const r = proFor(ATHLETES.comeback); const q = r.items[1].target.with.quickMissionConfig; return /^First session in 9 days\./.test(r.items[0].because) && q.duration === 10 && q.difficulty === 'EASY' && q.focus === 'CORE' && q.workoutType === 'Bodyweight'; })());
check('frequent free athlete: the note shows once, then not for 30 days', proFor(ATHLETES.frequentFree).note && !proFor(ATHLETES.frequentFree, { lastHintAt: atStart(ATHLETES.frequentFree) - 29 * DAY }).note && proFor(ATHLETES.frequentFree, { lastHintAt: atStart(ATHLETES.frequentFree) - 30 * DAY }).note);
check('the note is off in stage 1 (layer closed): the free card exactly as before', (() => { const a = ATHLETES.frequentFree; const now = atStart(a); const rows = [...a.rows(now), ownRow(now)]; const r = C.suggestionFor(TABATA, { kind: C.cardKind({ layer: false }), rows, now }); return !r.note && ids(r) === ids(C.freeSuggestion(TABATA, { rows, now })); })());
check('the note is never on a Pro card', !proFor(ATHLETES.boxer).note);

section('wired pro: every Pro pick starts a real action');
const PRO_ACTIONS = new Set(['goQuickMissionActive', 'goCardioMode', 'goMobility', 'goJustTrain']);
const proItems = new Map();
for (const a of Object.values(ATHLETES)) for (const it of proFor(a).items) proItems.set(it.id, it);
for (const smp of Object.values(PRO_SAMPLES)) for (const it of S.suggestPro(smp.session, S.athleteFacts({ ...smp.athlete, session: smp.session, now: smp.now }), { now: smp.now }).items) if (!proItems.has(it.id)) proItems.set(it.id, it);
proItems.set('pro-fight', muayGap.items[0]);
C.setSuggestStarter((t) => PRO_ACTIONS.has(t.action));
for (const [id, it] of proItems) {
  const t = C.launchOf(it);
  const w = t?.with || {};
  const shaped = t?.action === 'goQuickMissionActive' ? !!(w.quickMissionConfig?.duration >= 5 && w.quickMissionConfig.duration <= 20) || w.classic === 'burpee_hell'
    : t?.action === 'goCardioMode' ? !!C.cardioEntry(w)
      : t?.action === 'goJustTrain' ? C.justTrainCfg(w).mode === 'Just Train' : t?.action === 'goMobility';
  check(`${id}: ${t?.label || t?.action}`, !!t && PRO_ACTIONS.has(t.action) && shaped && C.startSuggestion(it));
}
C.setSuggestStarter(null);
check('the Pro card covers the sized mission, the sized circuit, rounds, the classic and both stand-ins', ['pro-core', 'pro-cardio', 'pro-fight', 'burpee-hell', 'stretch', 'cooldown', 'circuit'].every((k) => proItems.has(k)), [...proItems.keys()].join(','));
const NW = await import('../components/training-mode/data/namedWorkouts.js');
check('BURPEE HELL is a real classic (buildNamedMission)', !!NW.buildNamedMission('burpee_hell')?.exercises?.length);
check('App starts a classic pick the way Quick Mission does (buildNamedMission, its own level)', /if \(w\.classic\) \{\s*const m = buildNamedMission\(w\.classic\);/.test(app) && /countType: 'Bodyweight'/.test(app.slice(app.indexOf('if (w.classic)'), app.indexOf('if (w.classic)') + 600)));
check('the sheet decides Pro through cardKind and reads only stored data', /cardKind\(\)/.test(sheet) && /storedEquipment\(\)/.test(sheet) && /loadProfile\(\)/.test(sheet) && /loadGamePlan\(\)/.test(sheet) && /retentionOn\('power'\)/.test(sheet));
check('the Pro card says nothing out loud either (no voice code in the sheet)', !/voiceCoach|speak\(|preloadCoachLines|audioEngine|playClip/.test(sheet));
check('the note timer starts only when the note is really shown', /if \(open && r\?\.note\) markHintShown\(\)/.test(sheet));
store.clear();

// The voice report: every line planned against the real banks.
section("voice report (the card is voiceless for now, nothing recorded: informational)");
const { planClips, planLine } = await import('../components/training-mode/data/voiceClips.js');
const banks = Object.fromEntries(['female', 'male'].map((v) => {
  const m = JSON.parse(fs.readFileSync(new URL(`../public/voice/${v}/manifest.json`, import.meta.url), 'utf8'));
  return [v, { voice: v, base: `/voice/${v}/`, clips: Object.assign(Object.create(null), m.clips), buffers: new Map() }];
}));
const missing = new Map();
const LINES = [...new Set([...S.allSpokenLines(), ...S.allProSpokenLines()])];
for (const line of LINES) {
  for (const v of ['female', 'male']) {
    if (planClips(banks[v], line)) continue;
    for (const p of planLine(banks[v], line).missing) { const e = missing.get(p) || { voices: new Set(), line }; e.voices.add(v); missing.set(p, e); }
  }
}
for (const line of LINES) console.log(`  ${[...missing.values()].some((e) => e.line === line) ? 'NEEDS' : 'plays'} ${line}`);
console.log(`  ${missing.size} keys to record: ${[...missing.keys()].map((k) => JSON.stringify(k)).join(', ')}`);
const ji = process.argv.indexOf('--json');
if (ji > 0) fs.writeFileSync(process.argv[ji + 1], JSON.stringify([...missing].map(([key, e]) => ({ key, voices: [...e.voices], line: e.line })), null, 1));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
