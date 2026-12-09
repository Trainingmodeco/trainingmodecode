// Quick Mission v2: the gate, the move catalog, the 11 launch missions, the
// 15 SOLO-only missions (12-26), the owner's three (27-29), UPPER LOWER DIPS
// (30) and OVERTIME 20 (31), the shelf, swaps and safety, the voice and
// timing helpers, integrity sizing (ungated fix a), SOLO maths, XP by time,
// the round timer, the until-the-bell-is-down end, shelf prefs and the tape
// line.
// Run with `npm run test:missions`.
import { isDeepStrictEqual } from 'node:util';
import { createHash } from 'node:crypto';

const store = new Map();
const memStore = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k),
};
globalThis.localStorage = memStore;
const G = await import('../components/training-mode/data/qmV2.js');
const M = await import('../components/training-mode/data/missionMoves.js');
const L = await import('../components/training-mode/data/loadoutMissions.js');
const S = await import('../components/training-mode/data/missionSolo.js');
const N = await import('../components/training-mode/data/namedWorkouts.js');
const T = await import('../components/training-mode/data/tapes.js');
const I = await import('../components/training-mode/utils/missionIntegrity.js');
const O = await import('../components/training-mode/shared/sessionOutcome.js');
const US = await import('../components/training-mode/data/userStats.js');

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };
const reset = () => store.clear();
const eq = isDeepStrictEqual;
const show = (v) => JSON.stringify(v);
const build = (id, opts) => L.buildLoadoutMission(id, opts);
const LEVELS = ['beginner', 'standard', 'elite'];
const items = (m) => m.exercises.flatMap(sl => (Array.isArray(sl.list) ? sl.list : [sl]));
const keyItems = (m, key) => items(m).filter(it => it.swapKey === key);
const doses = (m) => L.cardRows(m).map(r => r.dose);
const ctxFor = (m, round, idx) => ({ round, idx, rounds: m.rounds, slotsPerRound: m.exercises.length, format: m.format });

// ── gate ────────────────────────────────────────────────────────────────────
reset();
check('1 gate follows QM_V2_FOR_EVERYONE without the owner flag', G.qmV2Enabled() === G.QM_V2_FOR_EVERYONE);
store.set('tm_owner_preview', '1');
check('2 owner preview turns it on', G.qmV2Enabled() === true);
reset();

// ── catalog ─────────────────────────────────────────────────────────────────
const PATTERNS = ['hinge', 'squat', 'lunge', 'push', 'pull', 'press', 'clean', 'sprawl', 'burpee', 'punch', 'kick', 'knee', 'core', 'cardio'];
const ids = M.MOVES.map(m => m.id);
// 158: the 156 before MAX OUT, plus sit-up and db-floor-press (test 80).
check('3 158 unique move ids', M.MOVES.length === 158 && new Set(ids).size === 158, `${M.MOVES.length}`);
const badField = M.MOVES.filter(m => {
  const cadOk = m.cadence === null || (['elite', 'standard', 'beginner'].every(l => Number.isInteger(m.cadence[l]) && m.cadence[l] >= 500 && m.cadence[l] <= 6000) && Object.keys(m.cadence).length === 3);
  const manual = m.cadence === null && (m.unit === 'reps' || m.unit === 'cal');
  return !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.id) || !m.name || !m.say || !PATTERNS.includes(m.pattern) || !M.GEAR_TAGS.includes(m.gear)
    || !['reps', 'secs', 'cal', 'm'].includes(m.unit) || !cadOk
    || (m.timedOnly && !(m.cadence === null && m.unit === 'secs'))
    || (manual && !m.estMs)
    || !Array.isArray(m.cues) || m.cues.length < 2 || m.cues.length > 4 || m.cues.some(c => !c || c.length > 140)
    || !Array.isArray(m.alts) || m.alts.length < 1 || m.alts.length > 4 || m.alts.some(a => !M.ALT_KINDS.includes(a.kind))
    || (m.sides && !['switch', 'alternate'].includes(m.sides))
    || (m.sides === 'switch' && !(typeof m.switchMs === 'number' && m.switchMs >= 1000 && m.switchMs <= 5000));
});
check('3 every catalog field is valid', badField.length === 0, badField.map(m => m.id).join(', '));
const badAlt = M.MOVES.flatMap(m => m.alts.filter(a => !M.moveById(a.id) || a.id === m.id).map(a => `${m.id}→${a.id}`));
check('4 every alt exists and none points to itself', badAlt.length === 0, badAlt.join(', '));
const STOPS = [
  ['hindu-squat', 'heels-down-hindu-squat', 'Knee pain?'],
  ['dive-bomber', 'knee-dive-bomber', 'Shoulder pinch or low-back pain?'],
  ['hindu-push-up', 'knee-hindu-push-up', 'Shoulder pinch or low-back pain?'],
  ['sprawl', 'level-change-drop', 'Wrist pain?'],
  ['switch-kick', 'alt-low-kick', 'Hamstring or groin twinge?'],
  ['windshield-wiper-punches', 'half-arc-wiper-punches', 'Shoulder pinch?'],
  ['bb-back-squat', 'bb-front-rack-lunge', 'Sore shoulders?'],
];
check('5 stop-rule pairs with their labels', STOPS.every(([from, to, label]) => M.moveById(from)?.alts.some(a => a.id === to && a.stop === label)));
const wiper = M.moveById('windshield-wiper-punches');
check('6 required moves exist', ['lunge-to-teep', 'windshield-wiper-punches', 'switch-kick', 'hindu-squat', 'hindu-push-up', 'dive-bomber', 'sprawl', 'one-two', 'burpee'].every(id => M.moveById(id))
  && wiper.timedOnly === true && wiper.cadence === null);
const cueHas = (id, s) => M.moveById(id).cues.some(c => c.includes(s));
check('7 cue text: Hindu push-up, dive bomber, wipers', cueHas('hindu-push-up', 'straight back') && cueHas('dive-bomber', 'reverse the same path') && cueHas('windshield-wiper-punches', 'one pass every 2 seconds'));

// ── missions ────────────────────────────────────────────────────────────────
const IDS = ['iron_clock_16', 'one_bell_300', 'five_round_bout', 'best_of_3', 'steel_plating', 'checkpoint_20', 'room_12', 'hit_combo_21', 'tutorial_stage', 'turbo_button', 'quota_300'];
const TITLES = ['IRON CLOCK 16', 'ONE-BELL 300', 'FIVE ROUND BOUT', 'BEST OF 3', 'STEEL PLATING', 'CHECKPOINT 20', 'ROOM 12', '21-HIT COMBO', 'TUTORIAL STAGE', 'TURBO BUTTON', 'QUOTA 300'];
// 12-26: the researched barbell, bell and mixed missions, SOLO only for now.
const SOLO_IDS = ['honor_rounds', 'ko_sprint_30', 'overhead_rush', 'burnout_21', 'stance_breaker_9', 'rookie_round_8',
  'first_bell', 'continue_bell', 'carry_on_15', 'surge_20_10', 'midline_lock', 'leg_sweep', 'charge_up_12', 'oxygen_debt', 'hot_laps'];
const SOLO_TITLES = ['HONOR ROUNDS', 'KO SPRINT 30', 'OVERHEAD RUSH', 'BURNOUT 21', 'STANCE BREAKER 9', 'ROOKIE ROUND 8',
  'FIRST BELL', 'CONTINUE? · BELL', 'CARRY-ON 15', 'SURGE 20/10', 'MIDLINE LOCK', 'LEG SWEEP', 'CHARGE UP 12', 'OXYGEN DEBT', 'HOT LAPS'];
// 27-29: the owner's own workouts, GUIDED and SOLO.
const OWN_IDS = ['bar_fight', 'touch_the_sky', 'no_continues'];
const OWN_TITLES = ['BAR FIGHT', 'TOUCH THE SKY', 'NO CONTINUES'];
// 30-31: the owner's UPPER LOWER DIPS and the catalog's OVERTIME 20, GUIDED and SOLO.
const NEW_IDS = ['upper_lower_dips', 'overtime_20'];
const NEW_TITLES = ['UPPER LOWER DIPS', 'OVERTIME 20'];
// The first 31 (every loop below runs over these). 32-36 are MAX OUT, a format of
// its own: scripts/test-max-out.mjs tests them end to end; here only their place
// on the shelf and in the counts is pinned.
const ALL_IDS = [...IDS, ...SOLO_IDS, ...OWN_IDS, ...NEW_IDS];
const MAX_IDS = ['boss_rush', 'health_bar', 'combo_meter', 'tank_mode', 'dual_wield'];
const MAX_TITLES = ['BOSS RUSH', 'HEALTH BAR', 'COMBO METER', 'TANK MODE', 'DUAL WIELD'];
const EVERY_ID = [...ALL_IDS, ...MAX_IDS];
check('8 36 defs, ids and titles in launch order', eq(L.LOADOUT_MISSIONS.map(d => d.id), EVERY_ID) && eq(L.LOADOUT_MISSIONS.map(d => d.title), [...TITLES, ...SOLO_TITLES, ...OWN_TITLES, ...NEW_TITLES, ...MAX_TITLES])
  && L.LOADOUT_MISSIONS.every((d, i) => d.launch === i + 1));
const soloOnlyDef = (id) => id === 'hit_combo_21' || SOLO_IDS.includes(id);
check('8 only 21-HIT and 12-26 are SOLO only; guided help everywhere else', L.LOADOUT_MISSIONS.every(d => (soloOnlyDef(d.id) ? d.guided === false && d.guidedHelp === '' && d.introSay === '' : d.guided === true && d.guidedHelp.length > 0))
  && ['five_round_bout', 'best_of_3', 'room_12', 'overtime_20'].every(id => L.missionDefById(id).guidedHelp === L.GUIDED_HELP_AMRAP));

const RULE_KIND = { forTime: 'time', amrap: 'roundsReps', emom: 'minutesHeld', intervals: 'reps' };
const paceOk = (format, p) => LEVELS.every(l => (format === 'emom'
  ? p[l] && typeof p[l].held === 'number' && typeof p[l].of === 'number' && (p[l].setSec === null || typeof p[l].setSec === 'number')
  : typeof p[l] === 'number'));
reset();
const built = {};
const problems = [];
for (const id of IDS) {
  built[id] = {};
  for (const lv of LEVELS) {
    const m = build(id, { level: lv });
    built[id][lv] = m;
    const tag = `${id}/${lv}`;
    if (!m) { problems.push(`${tag} null`); continue; }
    const its = items(m);
    if (its.some(it => !M.moveById(it.moveId))) problems.push(`${tag} unknown move`);
    const baseByKey = {};
    its.forEach(it => { if (baseByKey[it.swapKey] && baseByKey[it.swapKey] !== it.baseMoveId) problems.push(`${tag} key ${it.swapKey} two bases`); baseByKey[it.swapKey] = it.baseMoveId; });
    if (its.some(it => it.defaultMoveId !== it.baseMoveId) || m.scaled !== false) problems.push(`${tag} not at base with no gear set`);
    if (m.exercises.some(sl => !Array.isArray(sl.list) && !('cadenceMs' in sl))) problems.push(`${tag} slot missing cadenceMs`);
    if (m.exercises.some(sl => sl.window != null && sl.window !== 60)) problems.push(`${tag} window`);
    if (m.exercises.some(sl => Array.isArray(sl.list) && sl.mode === 'reps' && sl.list.some(st => 'sides' in st))) problems.push(`${tag} complex step has sides`);
    if (!eq(JSON.parse(JSON.stringify(m)), m)) problems.push(`${tag} JSON round-trip`);
    if (!paceOk(m.format, m.pace)) problems.push(`${tag} pace types`);
    if (m.scoreRule.kind !== RULE_KIND[m.format]) problems.push(`${tag} scoreRule`);
    if (m.format === 'forTime' && !(m.capSec > 0)) problems.push(`${tag} capSec`);
  }
}
check('9 every mission × level builds clean', problems.length === 0, problems.join('; '));

const CLOCKS = {
  iron_clock_16: [960, 720, 960], one_bell_300: [1800, 1200, 1800], five_round_bout: [1140, 660, 1140], best_of_3: [660, 480, 660],
  steel_plating: [1200, 600, 1200], checkpoint_20: [1200, 720, 1440], room_12: [720, 600, 720], hit_combo_21: [900, 600, 900],
  tutorial_stage: [480, 450, 660], turbo_button: [520, 510, 520], quota_300: [900, 900, 1800],
};
// XP by time (owner-approved): a mission on a clock pays about 10 XP a
// minute worked (+30 for a finish) when that beats 15 a slot. The four AMRAPs
// moved: FIVE ROUND BOUT 105 → 180 (15 min of work), BEST OF 3 75 → 120,
// ROOM 12 45 → 150, 21-HIT COMBO 45 → 180 (STANDARD). Every EMOM and interval
// clock still pays by its slots, which is more, so its figure is unchanged.
const XP = {
  iron_clock_16: [270, 210, 270], one_bell_300: [480, 300, 480], five_round_bout: [180, 120, 180], best_of_3: [120, 90, 120],
  steel_plating: [330, 180, 330], checkpoint_20: [330, 210, 390], room_12: [150, 130, 150], hit_combo_21: [180, 130, 180],
  tutorial_stage: [210, 210, 300], turbo_button: [270, 270, 270], quota_300: [255, 255, 480],
};
const ORDER = ['standard', 'beginner', 'elite'];
const clockBad = [];
const xpBad = [];
IDS.forEach(id => ORDER.forEach((lv, i) => {
  const m = built[id][lv];
  if (m.clockSec !== CLOCKS[id][i] || S.missionClockSec(m) !== CLOCKS[id][i]) clockBad.push(`${id}/${lv} ${m.clockSec}`);
  if (S.fullRunXp(m) !== XP[id][i]) xpBad.push(`${id}/${lv} ${S.fullRunXp(m)}`);
}));
check('10 clocks for every mission × level', clockBad.length === 0, clockBad.join(', '));
check('10 full-run XP for every mission × level', xpBad.length === 0, xpBad.join(', '));
check('10 STEEL ELITE is 20 slots', S.totalSlots(built.steel_plating.elite) === 20);

const repsTotal = (m) => m.exercises.reduce((n, sl) => n + (sl.reps || 0), 0) * m.rounds;
check('11 one_bell_300 totals 300 / 180', repsTotal(built.one_bell_300.standard) === 300 && repsTotal(built.one_bell_300.beginner) === 180);
check('11 quota_300 totals 90 / 150 / 300', repsTotal(built.quota_300.beginner) === 90 && repsTotal(built.quota_300.standard) === 150 && repsTotal(built.quota_300.elite) === 300);
check('11 quota beginner counts burpees at 4 s', built.quota_300.beginner.exercises[0].cadenceMs === 4000);
const tutCad = (lv, key) => keyItems(built.tutorial_stage[lv], key)[0].cadenceMs;
check('11 tutorial standard cadences', tutCad('standard', 'teep') === 3000 && tutCad('standard', 'one-two') === 1000 && tutCad('standard', 'sprawl') === 3000 && tutCad('standard', 'hindu-squat') === 2500);
check('11 tutorial elite cadences and the burnout', tutCad('elite', 'sprawl') === 2500 && tutCad('elite', 'hindu-squat') === 2000
  && built.tutorial_stage.elite.exercises[5].count === false && built.tutorial_stage.elite.exercises[5].name === 'One-Two Burnout');
const steelSum = (m) => m.exercises[0].list.reduce((n, st) => n + st.reps * st.cadenceMs, 0);
// Spec test 11 reads `pace.standard.setSec`, but 7.1 says each level's Σ matches the setSec of its OWN tier.
check('11 steel complex counts 12 / 15 / 18 s, each level matching its own tier',
  steelSum(built.steel_plating.elite) === 12000 && steelSum(built.steel_plating.standard) === 15000 && steelSum(built.steel_plating.beginner) === 18000
  && LEVELS.every(lv => built.steel_plating[lv].pace[lv].setSec === steelSum(built.steel_plating[lv]) / 1000));

const BANNED = ['Chief', 'Navy Seal', 'CrossFit', 'Tabata', 'Ten Count', 'Street Fighter', 'Dragon Ball', 'Dan John', 'Armor Building', 'Pendlay'];
const knownAs = L.LOADOUT_MISSIONS.map(d => d.knownAs).filter(Boolean);
const strings = [];
const walk = (v, key) => {
  if (key === 'knownAs') return;
  if (typeof v === 'string') strings.push(v);
  else if (Array.isArray(v)) v.forEach(x => walk(x));
  else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => walk(x, k));
};
IDS.forEach(id => LEVELS.forEach(lv => walk(built[id][lv])));
M.MOVES.forEach(m => { strings.push(m.name, m.say, ...(m.say1 ? [m.say1] : []), ...m.cues, ...m.alts.filter(a => a.stop).map(a => a.stop)); });
const banned = strings.filter(s => BANNED.some(b => (b === 'Chief' ? /\bchief\b/i.test(s) : s.toLowerCase().includes(b.toLowerCase())))
  || knownAs.some(k => s.includes(k)));
check('12 no franchise or person names in user text', banned.length === 0, banned.join(' | '));

check('13 level overrides', built.steel_plating.elite.loadoutLine.startsWith('2 KETTLEBELLS')
  && eq(LEVELS.map(lv => built.quota_300[lv].difficulty), ['Hard', 'Hard', 'Brutal'])
  && built.tutorial_stage.elite.difficulty === 'Normal'
  && built.hit_combo_21.beginner.excludeAlts.includes('bb-back-squat'));
check('14 card copy: eyebrow, AMRAP names, no tape mention', IDS.every(id => L.missionCardModel(built[id].standard).eyebrow.startsWith('Mission · '))
  && IDS.every(id => LEVELS.every(lv => built[id][lv].exercises.every(sl => !(Array.isArray(sl.list) && sl.mode === 'timed') || sl.name === 'AMRAP')))
  && L.LOADOUT_MISSIONS.every(d => !/tape/i.test(d.note)));

// ── shelf ───────────────────────────────────────────────────────────────────
const shelf = L.shelfEntries();
check('15 shelf: 53 entries, v2 first', shelf.length === 53 && shelf.slice(0, 36).every(e => e.kind === 'v2') && shelf.slice(36).every(e => e.kind === 'classic')
  && eq(shelf.slice(0, 36).map(e => e.id), EVERY_ID)
  && shelf.slice(0, 36).every(e => e.soloOnly === soloOnlyDef(e.id)));
const loCount = (lo) => L.filterShelf(shelf, { loadout: lo }).length;
// MAX OUT added one each to none, bell and barbell, and two to mixed.
check('16 loadout counts', loCount('none') === 21 && loCount('bell') === 12 && loCount('barbell') === 11 && loCount('mixed') === 9,
  ['none', 'bell', 'barbell', 'mixed'].map(loCount).join('/'));
const tAll = L.themeCounts(shelf, 'all');
check('17 theme counts', tAll.all === 53 && tAll.maxout === 5 && tAll.striking === 10 && tAll.burpees === 5 && tAll.century === 4
  && L.themeCounts(shelf, 'barbell').striking === 1 && L.themeCounts(shelf, 'bell').striking === 1
  && L.themeCounts(shelf, 'barbell').burpees === 2 && L.themeCounts(shelf, 'bell').burpees === 1
  && ['none', 'bell', 'barbell'].every(lo => L.themeCounts(shelf, lo).maxout === 1) && L.themeCounts(shelf, 'mixed').maxout === 2, show(tAll));
const empty = L.emptyShelfCopy({ loadout: 'barbell', theme: 'striking' });
check('18 empty shelf copy', empty.text === 'No striking missions for BARBELL yet.' && empty.action?.label === 'SHOW NO GEAR' && empty.action?.loadout === 'none');
const TAGS = {
  murph: ['mixed', ['century']], half_murph: ['mixed', ['century']],
  sally_squats: ['none', []], sally_pushups: ['none', []], deadly_seven: ['none', []], hell_general: ['none', []],
  hell_mma: ['none', ['striking']], strike_fitness_easy: ['none', ['striking']], strike_fitness_mid: ['none', ['striking']], strike_fitness_adv: ['none', ['striking']],
  pushup_division: ['none', []], abs_3_level: ['none', []], fitness_test: ['none', []], burpee_hell: ['none', ['burpees']],
  legendary_squat: ['none', ['century']], hero_training: ['mixed', []], chaos_engine: ['mixed', []],
};
const LOS = L.LOADOUTS.map(l => l.id);
const THS = L.THEMES.map(t => t.id);
check('19 every classic has a valid loadout and themes', N.NAMED_WORKOUTS.length === 17 && N.NAMED_WORKOUTS.every(w => LOS.includes(w.loadout) && w.loadout !== 'all'
  && Array.isArray(w.themes) && w.themes.every(t => THS.includes(t) && t !== 'all')));
check('19 back-tags hold (and CLASSIC_TAGS covers all 17)', Object.entries(TAGS).every(([id, [lo, th]]) => {
  const w = N.namedWorkoutById(id);
  return w && w.loadout === lo && eq(w.themes, th) && eq(N.CLASSIC_TAGS[id], { loadout: lo, themes: th });
}) && Object.keys(N.CLASSIC_TAGS).length === 17);
check('19 every classic still builds; chaos engine is weighted', N.NAMED_WORKOUTS.every(w => {
  const m = N.buildNamedMission(w.id);
  return m && m.exercises.length > 0 && m.format === 'Auto' && m.named === w.id;
}) && N.buildNamedMission('chaos_engine').workoutType === 'Weighted');
check('19 classicMeta', eq(L.classicMeta(N.namedWorkoutById('hell_mma')), { loadout: 'none', loadoutLabel: 'NO GEAR', themes: ['striking'], accentTag: 'STRIKING' })
  && L.classicMeta(N.namedWorkoutById('murph')).loadoutLabel === 'MIXED');
// The Mission Library's row line: minutes (at the default level), loadout,
// then how it runs. A classic's tag (Training Mode, Day Zero) is not a format.
// TOUCH THE SKY reads COMPLEX (its own formatLabel: it runs the for-time clock but is not a race).
const FORMATS = new Set([...Object.values(L.FORMAT_LABEL), 'FOR TIME', 'CHALLENGE', 'ROUNDS', 'NON-STOP', 'INTERVALS', 'CIRCUIT', 'TEST', 'COMPLEX']);
const rowLines = shelf.map(e => L.shelfEntryLine(e));
// A MAX OUT row also names the level it opens on (a 4th part, MAX REPS rows only).
check('19 library rows: minutes · loadout · format', rowLines.every(l => { const p = l.split(' · '); return (p.length === 3 || (p.length === 4 && p[2] === 'MAX REPS' && /^(BEGINNER|STANDARD|ELITE)$/.test(p[3]))) && /^~\d+ MIN$/.test(p[0]) && FORMATS.has(p[2]); })
  && L.shelfEntryLine(shelf[0]) === '~16 MIN · BARBELL · EMOM' && L.shelfEntryLine({ kind: 'classic', id: 'murph', loadout: 'mixed' }) === '~55 MIN · MIXED · FOR TIME',
  rowLines.filter(l => !FORMATS.has(l.split(' · ')[2])).join(' | '));

// ── swaps ───────────────────────────────────────────────────────────────────
reset();
check('20 gear: never set → no gear', eq([...L.gearProfile()], ['none']));
const turboStd = build('turbo_button');
const wiperIds = () => L.swapOptions(turboStd, 'wipers').map(o => o.id);
const noBag1 = !wiperIds().includes('bag-speed-punches');
store.set('tm_equipment', '[]');
const noBag2 = eq([...L.gearProfile()], ['none']) && !wiperIds().includes('bag-speed-punches');
store.set('tm_equipment', '["HEAVY_BAG"]');
const bag3 = eq(new Set(L.gearProfile()), new Set(['none', 'bag'])) && wiperIds().includes('bag-speed-punches');
check('20 gear: [] → no gear; HEAVY_BAG → bag; wiper swaps follow it', noBag1 && noBag2 && bag3);
reset();

const sprawlOpts = L.swapOptions(turboStd, 'sprawl');
check('21 TURBO sprawl options: ≤ 4, known labels, stop rule first', sprawlOpts.length > 0 && sprawlOpts.length <= 4
  && sprawlOpts.every(o => Object.values(M.ALT_LABEL).includes(o.label) && o.label === M.ALT_LABEL[o.kind])
  && sprawlOpts[0].id === 'level-change-drop' && sprawlOpts[0].stop === 'Wrist pain?', show(sprawlOpts.map(o => o.id)));

const quota = build('quota_300');
const quotaSb = L.swapMissionMove(quota, 'burpee', 'step-back-burpee');
check('22 QUOTA → step-back burpees: 10 reps, scaled, one entry, same slots', quotaSb.exercises[0].reps === 10 && quotaSb.scaled === true
  && quotaSb.swaps.length === 1 && eq(quotaSb.swaps[0], { swapKey: 'burpee', from: 'burpee', to: 'step-back-burpee' })
  && S.totalSlots(quotaSb) === S.totalSlots(quota) && quota.scaled === false && quota.exercises[0].moveId === 'burpee');
const quotaBack = L.swapMissionMove(quotaSb, 'burpee', 'burpee');
check('22 restoring burpees: not scaled, no swaps, slot deep-equals', quotaBack.scaled === false && quotaBack.swaps.length === 0 && eq(quotaBack.exercises[0], quota.exercises[0]));

const turboBurpee = L.swapMissionMove(turboStd, 'sprawl', 'burpee');
check('23 TURBO sprawl → burpee stays timed 20 s', keyItems(turboBurpee, 'sprawl').every(sl => sl.mode === 'timed' && sl.work === 20 && sl.moveId === 'burpee' && sl.scaled === true));
const check20 = build('checkpoint_20');
const rowed = L.swapMissionMove(check20, 'shadowbox', 'row-cal');
const rowSlot = rowed.exercises[3];
check('23 CHECKPOINT shadowbox → row: 12 CAL, manual, window rest from the row', rowSlot.mode === 'reps' && rowSlot.reps === 12 && rowSlot.unit === 'CAL'
  && rowSlot.cadenceMs === null && M.countBeats(rowSlot) === null && !('work' in rowSlot)
  && rowSlot.rest === M.windowRest(rowSlot, 12 * S.UNIT_SEC.CAL), show(rowSlot));
const hit = build('hit_combo_21');
const hitLunge = L.swapMissionMove(hit, 'back-squat', 'bb-front-rack-lunge');
const hitBack = L.swapMissionMove(hitLunge, 'back-squat', 'bb-back-squat');
check('23 21-HIT back squats → front-rack lunges ×2, and back', keyItems(hitLunge, 'back-squat')[0].reps === 6 && keyItems(hitBack, 'back-squat')[0].reps === 3
  && M.slotDose(keyItems(hitLunge, 'back-squat')[0]) === '6 (3/leg)');

const halfArc = L.swapMissionMove(turboStd, 'wipers', 'half-arc-wiper-punches');
store.set('tm_equipment', '["HEAVY_BAG"]');
const bagged = L.swapMissionMove(turboStd, 'wipers', 'bag-speed-punches');
reset();
check('24 wiper calls kept on half-arc, dropped on the bag', keyItems(halfArc, 'wipers').every(sl => eq(sl.calls, L.W20))
  && keyItems(bagged, 'wipers').every(sl => sl.moveId === 'bag-speed-punches' && !('calls' in sl)));

const tuck = build('turbo_button', { swaps: { sprawl: 'burpee-tuck-jump' } });
check('25 chain: a stored pick two steps away sticks', keyItems(tuck, 'sprawl').length === 4 && keyItems(tuck, 'sprawl').every(sl => sl.moveId === 'burpee-tuck-jump' && sl.mode === 'timed' && sl.work === 20) && tuck.scaled === true);
check('25 chain: tuck jumps are offered from burpees', L.swapOptions(turboBurpee, 'sprawl').some(o => o.id === 'burpee-tuck-jump'));
check('25 chain: SOLO and Setup agree', eq(L.swapMissionMove(turboBurpee, 'sprawl', 'burpee-tuck-jump'), tuck));
const boHeels = build('best_of_3', { swaps: { squat: 'heels-down-hindu-squat' } });
check('25 chain: BEST OF 3 squats → heels-down Hindu squats keeps 10', keyItems(boHeels, 'squat')[0].moveId === 'heels-down-hindu-squat' && keyItems(boHeels, 'squat')[0].reps === 10);
const roomDiamond = build('room_12', { swaps: { 'push-up': 'diamond-push-up' } });
check('25 chain: diamond push-ups offer push-ups only', eq(L.swapOptions(roomDiamond, 'push-up').map(o => o.id), ['push-up']));
// A pick that only became legal after another row moved off its move (rule 2):
// Setup's rebuild from the map must keep it, whatever order the map holds.
const hitFront = L.swapMissionMove(hit, 'front-squat', 'plate-goblet-squat');
const hitLive = L.swapMissionMove(hitFront, 'back-squat', 'bb-front-squat');
check('25 chain: a pick freed by another row sticks, SOLO and Setup agree',
  L.swapOptions(hitFront, 'back-squat').some(o => o.id === 'bb-front-squat')
  && keyItems(hitLive, 'back-squat')[0].moveId === 'bb-front-squat'
  && eq(build('hit_combo_21', { swaps: { 'front-squat': 'plate-goblet-squat', 'back-squat': 'bb-front-squat' } }), hitLive)
  && eq(build('hit_combo_21', { swaps: { 'back-squat': 'bb-front-squat', 'front-squat': 'plate-goblet-squat' } }), hitLive));
const tutLive = ['reverse-lunge-knee-drive', 'reverse-lunge', 'air-squat', 'hindu-squat']
  .reduce((m, id) => L.swapMissionMove(m, 'teep', id), L.swapMissionMove(build('tutorial_stage'), 'hindu-squat', 'heels-down-hindu-squat'));
check('25 chain: TUTORIAL teep → Hindu squats after the squat row moved off them',
  keyItems(tutLive, 'teep')[0].moveId === 'hindu-squat'
  && eq(build('tutorial_stage', { swaps: { 'hindu-squat': 'heels-down-hindu-squat', teep: 'hindu-squat' } }), tutLive));

const room = build('room_12');
const roomReach = L.reachableMoves(room, 'lunge');
const roomSquat = L.swapMissionMove(room, 'lunge', 'air-squat');
check('26 ROOM 12 (quiet): air squats reachable, jump squats never', roomReach.has('air-squat') && !roomReach.has('jump-squat')
  && !L.swapOptions(roomSquat, 'lunge').some(o => o.id === 'jump-squat') && L.isSwapAllowed(room, 'lunge', 'jump-squat') === false);
const quotaTuck = (lv) => L.swapOptions(built.quota_300[lv], 'burpee').some(o => o.id === 'burpee-tuck-jump');
check('26 QUOTA: tuck-jump burpees only at ROOKIE 90', quotaTuck('beginner') && !quotaTuck('standard') && !quotaTuck('elite'));
const hitBeg = built.hit_combo_21.beginner;
check('26 21-HIT beginner: back squats never come back', !L.reachableMoves(hitBeg, 'back-squat').has('bb-back-squat') && L.isSwapAllowed(hitBeg, 'back-squat', 'bb-back-squat') === false);

// Fixtures: a flying knee, a box move. Never on the shelf.
M._registerTestMoves([
  { id: 'fx-knee', name: 'Fixture Knees', say: 'fixture knees', pattern: 'knee', gear: 'none', unit: 'reps', cadence: { elite: 1000, standard: 1000, beginner: 1000 }, cues: ['A.', 'B.'], alts: [{ id: 'fx-flying-knee', kind: 'harder' }] },
  { id: 'fx-flying-knee', name: 'Fixture Flying Knees', say: 'flying knees', pattern: 'knee', gear: 'none', unit: 'reps', cadence: { elite: 2000, standard: 2000, beginner: 2000 }, flyingKnee: true, jumps: true, cues: ['A.', 'B.'], alts: [{ id: 'fx-knee', kind: 'easier' }] },
  { id: 'fx-box-jump', name: 'Fixture Box Jumps', say: 'box jumps', pattern: 'squat', gear: 'box', unit: 'reps', cadence: { elite: 2000, standard: 2500, beginner: 3000 }, cues: ['A.', 'B.'], alts: [{ id: 'jump-squat', kind: 'similar' }, { id: 'air-squat', kind: 'no-gear' }] },
]);
const fxLevel = (slots) => ({ detail: 'x', minutes: 5, rounds: 2, slots, pace: { elite: 1, standard: 1, beginner: 1 } });
const fxDef = (id, slots) => ({
  id, launch: 99, title: 'FIXTURE', tag: 'Test', loadout: 'none', themes: [], format: 'forTime', difficulty: 'Normal', focus: 'Full Body', workoutType: 'Bodyweight',
  hotel: false, quiet: false, guided: true, knownAs: '', loadoutLine: 'X', missionLine: 'X', scoreLine: 'X', scoreRule: { kind: 'time' }, scale: 'X', note: 'X', introSay: '',
  guidedHelp: 'X', paceBasis: 'X', defaultLevel: 'standard', levels: { beginner: { ...fxLevel(slots), capSec: 600 }, standard: { ...fxLevel(slots), capSec: 600 } },
});
L._registerTestMissionDefs([
  fxDef('fx_knees', [{ moveId: 'fx-knee', mode: 'reps', reps: 10, rest: 10, swapKey: 'knee' }, { moveId: 'sprawl', mode: 'reps', reps: 10, rest: 10, swapKey: 'sprawl' }]),
  fxDef('fx_box', [{ moveId: 'fx-box-jump', mode: 'reps', reps: 10, rest: 10, swapKey: 'box' }, { moveId: 'push-up', mode: 'reps', reps: 10, rest: 10, swapKey: 'push-up' }]),
]);
const fxStd = build('fx_knees');
const fxBeg = build('fx_knees', { level: 'beginner' });
const fxFlying = L.swapMissionMove(fxStd, 'knee', 'fx-flying-knee');
check('26 fixture: no flying knees at beginner', L.swapOptions(fxStd, 'knee').some(o => o.id === 'fx-flying-knee') && !L.swapOptions(fxBeg, 'knee').some(o => o.id === 'fx-flying-knee'));
check('26 fixture: a flying knee in the mission filters jump alts', L.swapOptions(fxStd, 'sprawl').some(o => o.id === 'burpee') && !L.swapOptions(fxFlying, 'sprawl').some(o => o.id === 'burpee'));
check('shelf never lists fixtures', !L.shelfEntries().some(e => e.id.startsWith('fx_')));

reset();
const box = build('fx_box');
const boxSlot = box.exercises[0];
const boxRow = L.cardRows(box)[0];
check('27 gear default: box → air squats, banner, scaled', boxSlot.moveId === 'air-squat' && boxSlot.defaultMoveId === 'air-squat' && boxSlot.baseMoveId === 'fx-box-jump'
  && eq(box.swaps, [{ swapKey: 'box', from: 'fx-box-jump', to: 'air-squat', auto: true }])
  && box.gearBanner === 'No box in your gear. Using Air Squats. Tap the swap icon to change.' && box.scaled === true, show(box.swaps));
check('27 gear default row: swapped, not undoable', boxRow.swapped === true && boxRow.undoable === false && L.missionCardModel(box).banner === box.gearBanner);
const boxBase = L.swapMissionMove(box, 'box', 'fx-box-jump');
check('27 back to the base: undoable, not scaled', L.cardRows(boxBase)[0].undoable === true && boxBase.scaled === false && boxBase.swaps.length === 0);
const boxUndo = L.swapMissionMove(boxBase, 'box', boxBase.exercises[0].defaultMoveId);
check('27 UNDO to the default: auto again, not undoable', boxUndo.swaps[0]?.auto === true && L.cardRows(boxUndo)[0].undoable === false);

const oneBell = built.one_bell_300.standard;
check('28 doses: STEEL, ONE-BELL, TURBO', LEVELS.every(lv => eq(doses(built.steel_plating[lv]), ['2', '1', '3']))
  && eq(doses(oneBell), ['10', '10 (5/side)', '10 (5/side)', '10 (5/side)', '10 (5/leg)', '10'])
  && eq(doses(turboStd), ['4 × 20s', '4 × 20s', '4 × 20s', '4 × 20s'])
  && M.slotDose({ mode: 'reps', reps: 1, sides: 'switch' }) === '1', show(doses(oneBell)));
const noteOf = (m, key) => L.cardRows(m).find(r => r.swapKey === key).note;
const HIT_SQ = 'On the last push press, lower the bar behind the neck onto the back.';
const HIT_CL = 'Press the bar off the back, then lower it to the hips.';
const HIT_LO = 'Lower the bar to the hips.';
check('29 21-HIT notes follow the back-squat key', noteOf(hit, 'back-squat') === HIT_SQ && noteOf(hit, 'hang-clean') === HIT_CL
  && noteOf(hitBeg, 'back-squat') === null && noteOf(hitBeg, 'hang-clean') === HIT_LO
  && noteOf(hitLunge, 'back-squat') === null && noteOf(hitLunge, 'hang-clean') === HIT_LO
  && noteOf(hitBack, 'back-squat') === HIT_SQ);

// ── voice helpers ───────────────────────────────────────────────────────────
check('30 seconds and durations', M.secondsPhrase(1) === '1 second' && M.secondsPhrase(5) === '5 seconds'
  && M.spokenDuration(180) === '3 minutes' && M.spokenDuration(60) === '1 minute' && M.spokenDuration(20) === '20 seconds' && M.spokenDuration(90) === '90 seconds');
check('31 legacy and v2 doses', M.legacyDose({ mode: 'reps', reps: 1, unit: 'MILE' }) === '1 MILE' && M.legacyDose({ mode: 'reps', reps: 10 }) === '10 reps'
  && M.legacyDose({ mode: 'timed', work: 60 }) === '60s' && M.slotDose({ mode: 'timed', work: 20 }) === '20s' && M.slotDose({ mode: 'timed', work: 180 }) === '3:00'
  && M.mmss(0) === '0:00' && M.mmss(425) === '7:05' && M.mmss(1800) === '30:00');

const beatSay = (beats, n) => beats.find(b => b.n === n)?.say;
const swings = M.countBeats(oneBell.exercises[0], { next: oneBell.exercises[1] });
check('32 swings → cleans: Up next on beat 6, clear of the last numbers; Two more on 8', beatSay(swings, 6) === '6. Up next: 10 cleans.' && beatSay(swings, 8) === '8. Two more.' && beatSay(swings, 9) === '9' && beatSay(swings, 10) === '10', beatSay(swings, 6));
const iron = built.iron_clock_16.standard;
check('32 deadlifts → rows', beatSay(M.countBeats(iron.exercises[0], { next: iron.exercises[1] }), 6) === '6. Up next: 10 rows.' && beatSay(M.countBeats(iron.exercises[0], { next: iron.exercises[1] }), 8) === '8. Two more.');
check('32 burpees → burpees, and the final slot', beatSay(M.countBeats(quota.exercises[0], { next: quota.exercises[0] }), 8) === '8. Two more.'
  && beatSay(M.countBeats(quota.exercises[0], { next: null }), 8) === '8. Two more.');
const cleans = M.countBeats(oneBell.exercises[1], { next: oneBell.exercises[2] });
check('32 cleans switch at 5, 10 × 2.5 s + 3 s', beatSay(cleans, 5) === '5. Switch.' && cleans.reduce((n, b) => n + b.ms, 0) === 10 * 2500 + 3000
  && cleans[5].ms === 2500 + 3000 && beatSay(cleans, 8) === '8. Two more.' && beatSay(cleans, 6) === '6. Up next: 10 presses.');
check('32 front squats: beat 1 includes cleaning the bar up', M.countBeats(iron.exercises[2])[0].ms === 4000 + 2750);
const fourRep = M.countBeats({ ...oneBell.exercises[0], reps: 4 }, { next: oneBell.exercises[1] });
const twoRep = M.countBeats({ ...oneBell.exercises[0], reps: 2 }, { next: oneBell.exercises[1] });
check('32 4-rep and 2-rep tails', beatSay(fourRep, 1) === '1. Up next: 10 cleans.' && beatSay(fourRep, 3) === '3. One more.' && beatSay(twoRep, 2) === '2. Up next: 10 cleans.' && beatSay(twoRep, 1) === '1');
// "Up next" must never ride a beat the next number would cut off: for every rep count, it is said once, on a beat
// whose line (estimated) is over before the next spoken beat, or on the old beat when the set is too short to move it.
{
  const nextSlot = { mode: 'reps', reps: 10, name: 'Goblet Squats' };
  const bad = [];
  for (let reps = 1; reps <= 40; reps += 1) {
    const b = M.countBeats({ mode: 'reps', reps, name: 'Push-Ups' }, { next: nextSlot });
    const at = b.map((x, i) => (/Up next/.test(x.say) ? i : -1)).filter(i => i >= 0);
    if (at.length !== 1) { bad.push(`${reps} reps: ${at.length} Up next`); continue; }
    const i = at[0];
    const nextSpoken = b.findIndex((x, j) => j > i && /\D/.test(x.say));
    const until = nextSpoken < 0 ? b.length - 1 : nextSpoken;
    const gap = b.slice(i + 1, until + 1).reduce((n, x) => n + (x.ms ?? 2000), 0);
    const tail = b.findIndex(x => /more\./.test(x.say));
    const oldPlace = tail >= 0 ? tail : b.length - 1;
    if (i !== oldPlace && gap < M.speechSeconds(b[i].say) * 1000) bad.push(`${reps} reps: beat ${i + 1} too short a gap`);
  }
  check('32 Up next is said once per set and finishes before the next spoken beat', bad.length === 0, bad.join('; '));
}
const steel = built.steel_plating.standard;
const steelBeats = M.countBeats(steel.exercises[0], { next: steel.exercises[1] });
check('32 steel left complex', steelBeats.length === 6 && steelBeats[1].say === '2. Press.' && steelBeats[2].say === '1. Front squats.'
  && steelBeats[5].say === '3. Up next: the right arm complex.' && steelBeats.every(b => !/Switch\.|more\./.test(b.say))
  && eq(steelBeats.map(b => b.step), [0, 0, 1, 2, 2, 2]), show(steelBeats.map(b => b.say)));
const steelE = built.steel_plating.elite;
check('32 steel elite: the same complex next, no up next', M.countBeats(steelE.exercises[0], { next: steelE.exercises[0] })[5].say === '3');
check('32 legacy reps get beats with ms null; timed and manual get none', M.countBeats({ name: 'Push-Ups', mode: 'reps', reps: 3, rest: 5 }).every(b => b.ms === null)
  && M.countBeats({ name: 'Plank', mode: 'timed', work: 30 }) === null);

const sprawlSlot = keyItems(turboStd, 'sprawl')[0];
const tut = built.tutorial_stage.standard;
check('33 pace beats', eq(M.paceBeats(sprawlSlot), { ms: 2500, n: 8 }) && eq(M.paceBeats(tut.exercises[2]), { ms: 3000, n: 10 }) && eq(M.paceBeats(tut.exercises[0]), { ms: 3000, n: 10 })
  && M.paceBeats(built.tutorial_stage.elite.exercises[5]) === null && M.paceBeats(turboStd.exercises[0]) === null && M.paceBeats(built.best_of_3.standard.exercises[0]) === null);
const turboBeg = built.turbo_button.beginner;
check('34 near-end up next', M.nearEndUpNextAt(sprawlSlot, turboStd.exercises[2]) === 8 && M.nearEndUpNextAt(turboBeg.exercises[1], turboBeg.exercises[2]) === 7
  && M.nearEndUpNextAt(turboStd.exercises[0], turboStd.exercises[1]) === null && M.nearEndUpNextAt(tut.exercises[0], tut.exercises[1]) === 8
  && M.nearEndUpNextAt(built.best_of_3.standard.exercises[0], built.best_of_3.standard.exercises[0]) === null && M.nearEndUpNextAt(sprawlSlot, null) === null);

const bo3 = built.best_of_3.standard;
check('35 lead lines', M.leadLine(iron.exercises[0], ctxFor(iron, 1, 0)) === 'Minute 1. 10 deadlifts. Ready? On my count.'
  && M.leadLine(sprawlSlot, ctxFor(turboStd, 1, 1)) === 'Sprawls. 20 seconds.'
  && M.leadLine(rowSlot, ctxFor(rowed, 1, 3)) === 'Minute 4. 12 calories on the row. Your pace. Tap DONE when the set is done.'
  && M.leadLine(bo3.exercises[0], ctxFor(bo3, 2, 0)) === 'Round 2. AMRAP. 3 minutes. 5 sprawls, 10 air squats, 10 one-twos.'
  && M.leadLine(steel.exercises[0], ctxFor(steel, 1, 0)) === 'Minute 1. 2 cleans, 1 press, 3 front squats. Left arm. Ready? On my count.'
  && M.leadLine(turboStd.exercises[0], ctxFor(turboStd, 1, 0)) === 'Windshield wiper punches. 20 seconds.'
  && M.leadLine(quota.exercises[0], ctxFor(quota, 7, 0)) === 'Minute 7. 10 burpees. Ready? On my count.');

const L1 = 'Minute 1. 10 deadlifts. Ready? On my count.';
const steelLead = M.leadLine(steel.exercises[0], ctxFor(steel, 1, 0));
check('36 timing formulas', M.speechSeconds(L1) === 4 && M.getReadySeconds(L1) === 9 && M.announceAt(9, L1) === 8 && M.speechSeconds('') === 0
  && M.announceAt(35, 'Minute 2. 10 rows. Ready? On my count.', 'Rest. 35 seconds.') === 8
  && M.announceAt(11, steelLead, M.restOpener({ restSec: 11, format: 'emom' })) === null
  && M.restScript({ restSec: 11, format: 'emom', lead: steelLead, short: M.shortRestLine(steel.exercises[0]) }).plan === 'short'
  && M.getReadySeconds(steelLead) === 12 && M.announceAt(12, steelLead) === 11);

const inv = [];
IDS.forEach(id => LEVELS.forEach(lv => {
  const m = built[id][lv];
  const all = [...m.exercises];
  const L0 = M.leadLine(all[0], ctxFor(m, 1, 0));
  const R = M.getReadySeconds(L0);
  const at = M.announceAt(R, L0);
  if (at === null || at - M.speechSeconds(L0) < 4 || at > R - 1) inv.push(`${id}/${lv} get ready`);
  for (let round = 1; round <= m.rounds; round += 1) {
    all.forEach((slot, idx) => {
      const last = idx === all.length - 1;
      if (last && round === m.rounds) return;
      const nextIdx = last ? 0 : idx + 1;
      const nextRound = last ? round + 1 : round;
      const next = all[nextIdx];
      const restSec = slot.window ? M.windowRest(slot, S.estimateWorkSeconds(slot)) : slot.rest;
      const lead = M.leadLine(next, ctxFor(m, nextRound, nextIdx));
      const short = M.shortRestLine(next);
      const sc = M.restScript({ restSec, roundEnd: last, completedRound: round, format: m.format, tips: m.tips, lead, short });
      if (restSec >= 11) {
        const longOk = sc.plan === 'long' && sc.leadAt - M.speechSeconds(sc.lead) >= 4 && restSec - M.speechSeconds(sc.opener) >= sc.leadAt;
        if (!longOk && sc.plan !== 'short') inv.push(`${id}/${lv} r${round} s${idx} long`);
      }
      if (sc.plan === 'short' && sc.countdown && restSec - M.speechSeconds(sc.short) < 3) inv.push(`${id}/${lv} r${round} s${idx} short`);
    });
  }
}));
check('37 timing invariants: every mission × level × slot', inv.length === 0, inv.slice(0, 6).join('; '));

check('38 rest plans and windows', ['chain', 'tiny', 'short', 'short', 'long'].every((p, i) => M.restPlan([0, 2, 3, 10, 11][i]) === p)
  && M.windowRest({ window: 60 }, 25) === 35 && M.windowRest({ window: 60 }, 59) === 5
  && M.shortRestLine(oneBell.exercises[1]) === 'Next: 10 cleans.' && M.skipRestTarget(oneBell.exercises[1]) === 5);

const bo3Lead = M.leadLine(bo3.exercises[0], ctxFor(bo3, 2, 0));
const after1 = M.restScript({ restSec: 60, roundEnd: true, completedRound: 1, format: 'amrap', tips: bo3.tips, lead: bo3Lead, short: 'x' });
const after2 = M.restScript({ restSec: 60, roundEnd: true, completedRound: 2, format: 'amrap', tips: bo3.tips, lead: bo3Lead, short: 'x' });
check('39 rest scripts: tips per block, countdown room', after1.plan === 'long' && after1.opener === 'Round 1 complete. Rest. 60 seconds. Remember your round one score.'
  && after2.opener.endsWith(bo3.tips[1]) && after1.leadAt === 10
  && M.restScript({ restSec: 5, format: 'forTime', lead: 'x', short: 'Next: 10 cleans.' }).countdown === true
  && M.restScript({ restSec: 6, format: 'emom', lead: 'x', short: 'Next: 12 calories on the row.' }).countdown === false
  && eq(M.restScript({ restSec: 0, format: 'emom', lead: 'x', short: 'y' }), { plan: 'chain', opener: null, leadAt: null, lead: null, short: null, countdown: false })
  && M.restScript({ restSec: 9, kind: 'lead', format: 'emom', lead: L1, short: 'y' }).leadAt === 8
  && M.restOpener({ restSec: 1, format: 'forTime' }) === 'Rest. 1 second.', after1.opener);

const sallyLike = { name: 'Sally Up Squats', mode: 'timed', work: 120, rest: 1, calls: [{ t: 0, say: 'Down' }] };
check('40 work start lines', M.workStartLine(bo3.exercises[0], { announcedBy: 'lead' }) === 'Go.' && M.workStartLine(turboStd.exercises[0], { announcedBy: 'lead' }) === null
  && M.workStartLine(sprawlSlot, { announcedBy: 'short' }) === 'Go.' && M.workStartLine(quota.exercises[0], { announcedBy: 'lead' }) === null
  && M.workStartLine(rowSlot, { announcedBy: 'lead' }) === 'Go.' && M.workStartLine(rowSlot, { announcedBy: 'short' }) === 'Go. Your pace. Tap DONE when the set is done.'
  && M.workStartLine(tut.exercises[1], { announcedBy: null }) === 'One-twos. Go.' && M.workStartLine(sallyLike, { announcedBy: null }) === 'Sally up squats.'
  && M.chainedLine(quota.exercises[0]) === '10 burpees.'
  && M.chainedLine({ name: 'Mile Run', mode: 'reps', reps: 1, unit: 'MILE' }) === 'Mile run. Your pace. Tap DONE when the set is done.');

const alternates = (calls) => { const lr = calls.filter(c => c.say === 'Left' || c.say === 'Right').map(c => c.say); return lr[0] === 'Left' && lr.every((s, i) => i === 0 || s !== lr[i - 1]); };
check('41 wiper calls alternate from Left; W15 has no Five', alternates(L.W20) && alternates(L.W15) && !L.W15.some(c => c.say === 'Five') && L.W20.some(c => c.say === 'Five'));
check('42 swapped-in line', M.swappedInLine(quotaSb) === 'Swapped in: Step-Back Burpees.' && M.swappedInLine(quota) === null);

// ── integrity (fix a) ───────────────────────────────────────────────────────
const murph = N.buildNamedMission('murph');
check('43 integrity limits sized to the mission', S.qmMaxValidSeconds(murph) === 5258 && S.qmMaxValidSeconds(murph) >= 3300
  && S.qmMaxValidSeconds(N.buildNamedMission('sally_squats')) === 600 && S.qmMaxValidSeconds(turboStd) === 912 && S.qmMaxValidSeconds(room) === 1145,
  `${S.qmMaxValidSeconds(murph)} ${S.qmMaxValidSeconds(turboStd)} ${S.qmMaxValidSeconds(room)}`);
const LIMITS = { half_murph: 2708, deadly_seven: 2217, strike_fitness_adv: 1626, hero_training: 2499, pushup_division: 1346, fitness_test: 1535, legendary_squat: 1512 };
check('43 the other long classics', Object.entries(LIMITS).every(([id, n]) => S.qmMaxValidSeconds(N.buildNamedMission(id)) === n),
  Object.keys(LIMITS).map(id => `${id} ${S.qmMaxValidSeconds(N.buildNamedMission(id))}`).join(', '));
const four = { exercises: [{ name: 'Push-Ups', mode: 'reps', reps: 10, rest: 15 }], finisherExercises: [], rounds: 4 };
check('44 total units: fresh and resumed', S.qmTotalUnits(four) === 4 && S.qmTotalUnits(four, { round: 2 }) === 2 && S.qmTotalUnits(four, { round: 4 }) === 1
  && S.qmTotalUnits(murph, { round: 1 }) === 1 && S.qmIntegrityRules(murph).minValidSeconds === I.MODE_RULES.quickMission.minValidSeconds);

const realNow = Date.now;
let clock = 1_800_000_000_000;
Date.now = () => clock;
const runUnits = (mission, units, rules, unitSec, total = mission.rounds) => {
  const sess = new I.IntegritySession('quickMission', total, rules);
  for (let u = 0; u < units; u += 1) { sess.startUnit('rounds'); clock += unitSec * 1000; sess.completeUnit(); }
  return sess.finalize();
};
const murphNew = runUnits(murph, 1, S.qmIntegrityRules(murph), 55 * 60);
const murphOld = runUnits(murph, 1, I.MODE_RULES.quickMission, 55 * 60);
const verdict = (ir) => O.resolveOutcome({ completed: 62, total: 62, difficulty: 'Hard', integrityResult: ir }).outcome;
check('45 a 55-minute Murph passes with the sized limit', verdict(murphNew) === 'pass', murphNew.validityStatus);
check('45 the old limit fails it (the bug)', verdict(murphOld) === 'validation_failed');
const hm = N.buildNamedMission('half_murph'), d7 = N.buildNamedMission('deadly_seven'), sfa = N.buildNamedMission('strike_fitness_adv');
check('45 half murph 28 min, deadly seven 30 min, strike fitness 2 × 17 min', runUnits(hm, 1, S.qmIntegrityRules(hm), 28 * 60).validityStatus === 'complete'
  && runUnits(d7, 1, S.qmIntegrityRules(d7), 30 * 60).validityStatus === 'complete' && runUnits(sfa, 2, S.qmIntegrityRules(sfa), 17 * 60).validityStatus === 'complete');
check('45 a 4-round generated mission, 4 × 3 min', runUnits(four, 4, S.qmIntegrityRules(four), 180).validityStatus === 'complete');
check('45 resumed at round 2: 2 units of 3 min complete', runUnits(four, 2, S.qmIntegrityRules(four), 180, S.qmTotalUnits(four, { round: 2 })).validityStatus === 'complete');
Date.now = realNow;

// ── SOLO maths ──────────────────────────────────────────────────────────────
const settle = (mission, o) => S.settleSoloXp({ mode: 'solo', mission, format: mission.format, totalSlots: S.totalSlots(mission), completed: false, stopped: false, capped: false, ...o });
const sp = settle(oneBell, { completed: true, elapsedSec: 1200 });
const sf = settle(oneBell, { completed: true, elapsedSec: 400 });
const sh = settle(oneBell, { stopped: true, elapsedSec: 600 });
const se = settle(oneBell, { stopped: true, elapsedSec: 200 });
const sc = settle(oneBell, { completed: true, capped: true, elapsedSec: 1800 });
check('46 ONE-BELL: pass, too fast, partial, none, capped', sp.outcome === 'pass' && sp.xp === 480 && sf.outcome === 'too_fast' && sf.xp === 0 && sf.message === S.TOO_FAST_MESSAGE
  && sh.outcome === 'partial' && sh.xp === 225 && se.outcome === 'none' && se.xp === 0 && se.message === S.EARLY_MESSAGE && sc.outcome === 'pass' && sc.xp === 480,
  show([sp, sf, sh, se, sc].map(x => `${x.outcome}:${x.xp}`)));
check('46 SOLO floors', S.soloFloorSec(oneBell) === 450 && S.soloFloorSec(built.one_bell_300.beginner) === 240 && S.soloFloorSec(built.one_bell_300.elite) === 495);
const q95 = settle(quota, { stopped: true, elapsedSec: 855 });
const q90 = settle(quota, { stopped: true, elapsedSec: 810 });
check('46 QUOTA: 95% of the clock passes; 90% is partial', q95.outcome === 'pass' && q95.xp === 255 && q90.outcome === 'partial' && q90.xp === 203, `${q95.xp} ${q90.xp}`);

const tlBad = [];
IDS.forEach(id => LEVELS.forEach(lv => {
  const m = built[id][lv];
  if (!S.isFixedClock(m.format)) { if (S.soloTimeline(m).length) tlBad.push(`${id} forTime timeline`); return; }
  const sum = S.soloTimeline(m).reduce((n, seg) => n + seg.sec, 0);
  if (sum !== S.missionClockSec(m)) tlBad.push(`${id}/${lv} ${sum}`);
}));
check('47 timelines add up to the clock', tlBad.length === 0, tlBad.join(', '));
const ironTl = S.soloTimeline(iron);
const at0 = S.segmentAt(ironTl, 0), at60 = S.segmentAt(ironTl, 60), atEnd = S.segmentAt(ironTl, 960);
check('47 segmentAt: start, boundary, past the end', at0.index === 0 && at0.remainingSec === 60 && at60.index === 1 && at60.startSec === 60 && at60.remainingSec === 60 && atEnd === null
  && S.segmentAt(ironTl, 959.5).index === 15);
const steelTl = S.soloTimeline(steel);
const turboTl = S.soloTimeline(turboStd);
const checkTl = S.soloTimeline(check20);
const bo3Tl = S.soloTimeline(bo3);
check('47 segment labels and keys', steelTl[0].label === 'MIN 1 · LEFT ARM' && steelTl[0].swapKey === null && eq(steelTl[0].stepKeys, ['clean', 'press', 'squat'])
  && steelTl[1].label === 'MIN 2 · RIGHT ARM' && S.soloTimeline(steelE)[0].label === 'MIN 1 · BOTH BELLS' && eq(turboTl[0].calls, L.W20)
  && checkTl[2].label === 'MIN 3 · 12 Goblet Squats' && checkTl[2].swapKey === 'squat'
  && bo3Tl.map(s => s.label).join(',') === 'BLOCK 1/3,REST,BLOCK 2/3,REST,BLOCK 3/3' && bo3Tl[2].block === 1
  && S.soloTimeline(room)[0].label === 'AMRAP' && turboTl[1].kind === 'rest' && turboTl[1].sec === 10 && turboTl[2].label === 'Sprawls' && turboTl[2].swapKey === 'sprawl', show(checkTl[2]));

const tutNull = { ...tut, exercises: tut.exercises.map(sl => (sl.swapKey === 'sprawl' ? { ...sl, cadenceMs: null } : sl)) };
check('48 prefill scores', S.prefillScore(tut) === 66 && S.prefillScore(built.tutorial_stage.beginner) === 39 && S.prefillScore(built.tutorial_stage.elite) === 81
  && S.prefillScore(turboStd) === 24 && S.prefillScore(turboBeg) === 12 && S.prefillScore(built.turbo_button.elite) === 26
  && eq(S.prefillScore(room, { roundTaps: 5 }), { rounds: 5, reps: 0 })
  && eq(S.prefillScore(bo3, { roundTaps: 17, blockTaps: [6, 5, 6] }), { blocks: [{ rounds: 6, reps: 0 }, { rounds: 5, reps: 0 }, { rounds: 6, reps: 0 }], rounds: 17, reps: 0 })
  && Number.isFinite(S.prefillScore(tutNull)) && S.prefillScore(tutNull) === 36
  && S.prefillScore(quota) === 15 && S.prefillScore(oneBell) === null,
  `${S.prefillScore(tut)} ${S.prefillScore(built.tutorial_stage.beginner)} ${S.prefillScore(built.tutorial_stage.elite)} ${S.prefillScore(turboStd)} ${S.prefillScore(turboBeg)} ${S.prefillScore(built.turbo_button.elite)}`);
check('48 reps per round', S.repsPerRound(oneBell) === 60 && S.repsPerRound(built.five_round_bout.standard) === 18 && S.repsPerRound(hit) === 21);

const pt = S.paceTargets(oneBell);
check('49 pace targets', eq(pt.map(p => p.text), ['≤ 15:00', '≤ 20:00', '≤ 25:00']) && eq(pt.map(p => p.label), ['ELITE', 'STANDARD', 'BEGINNER'])
  && S.paceTargets(built.quota_300.elite)[0].text === '30/30 · sets ≤ 25s' && S.paceTargets(built.quota_300.standard)[2].text === '12/15'
  && eq(S.paceTargets(bo3).map(p => p.text), ['21+ rounds', '17 rounds', '12 rounds']) && eq(S.paceTargets(turboStd).map(p => p.text), ['25+', '20', '15']));
check('50 score formats', S.formatScore({ kind: 'time', timeSec: 1122, value: 1122 }) === '18:42' && S.formatScore({ kind: 'time', capped: true, reps: 248, value: 248 }) === 'CAP · 248 reps'
  && S.formatScore({ kind: 'roundsReps', rounds: 6, reps: 12 }) === '6 + 12' && S.formatScore({ kind: 'roundsReps', blocks: [{ rounds: 5, reps: 3 }, { rounds: 4, reps: 10 }] }) === '9 + 13'
  && S.formatScore({ kind: 'minutesHeld', minutesHeld: 15, of: 16, value: 15 }) === '15/16' && S.formatScore({ kind: 'reps', reps: 64, label: 'X', value: 64 }) === '64'
  && S.formatScore(null) === '—');

// ── the SOLO-only missions (12-26) ──────────────────────────────────────────
reset();
const soloBuilt = {};
const soloProblems = [];
// CHARGE UP 12 is an AMRAP scored in total reps (an ascending ladder).
const soloRuleKind = (id, format) => (id === 'charge_up_12' ? 'reps' : RULE_KIND[format]);
for (const id of SOLO_IDS) {
  soloBuilt[id] = {};
  const def = L.missionDefById(id);
  if (!eq(Object.keys(def.levels).sort(), [...LEVELS].sort()) || def.defaultLevel !== 'standard' || def.workoutType !== 'Weighted' || typeof def.knownAs !== 'string') soloProblems.push(`${id} def shape`);
  for (const lv of LEVELS) {
    const m = build(id, { level: lv });
    soloBuilt[id][lv] = m;
    const tag = `${id}/${lv}`;
    if (!m) { soloProblems.push(`${tag} null`); continue; }
    const card = L.missionCardModel(m);
    if (m.guided !== false || !card.soloOnly || !card.tags.includes('YOUR PACE ONLY') || card.guidedHelp !== '' || m.introSay !== '') soloProblems.push(`${tag} not your-pace only`);
    const its = items(m);
    if (its.some(it => !M.moveById(it.moveId))) soloProblems.push(`${tag} unknown move`);
    if (its.some(it => it.moveId !== it.baseMoveId || it.defaultMoveId !== it.baseMoveId) || m.scaled !== false || m.gearBanner !== null) soloProblems.push(`${tag} not at base with no gear set`);
    if (m.exercises.some(sl => !Array.isArray(sl.list) && !('cadenceMs' in sl))) soloProblems.push(`${tag} slot missing cadenceMs`);
    if (m.exercises.some(sl => sl.window != null && ![30, 60].includes(sl.window))) soloProblems.push(`${tag} window`);
    if (m.exercises.some(sl => Array.isArray(sl.list) && sl.mode === 'reps' && sl.list.some(st => 'sides' in st))) soloProblems.push(`${tag} complex step has sides`);
    if (!eq(JSON.parse(JSON.stringify(m)), m)) soloProblems.push(`${tag} JSON round-trip`);
    if (!paceOk(m.format, m.pace)) soloProblems.push(`${tag} pace types`);
    if (m.scoreRule.kind !== soloRuleKind(id, m.format)) soloProblems.push(`${tag} scoreRule`);
    if (m.format === 'forTime' ? !(m.capSec > 0) : m.capSec !== 0) soloProblems.push(`${tag} capSec`);
    if (m.workoutType !== 'Weighted' || !m.loadoutLine || !m.missionLine || !m.scoreLine || !m.scale || !m.note || !m.paceBasis || !m.load || !m.levelDetail) soloProblems.push(`${tag} card copy`);
  }
}
check('53 every SOLO-only mission builds at all 3 levels, guided === false', soloProblems.length === 0, soloProblems.join('; '));
// A score line's '(N FINISHES)' is that level's own total (a level can
// override the line): every rep of every round, which is also the cap
// stepper's top.
const finishBad = [...IDS, ...SOLO_IDS].flatMap(id => LEVELS.flatMap(lv => {
  const m = build(id, { level: lv });
  const n = /\((\d+) FINISHES\)/.exec(m.scoreLine)?.[1];
  return n != null && Number(n) !== S.repsPerRound(m) * (m.rounds || 1) ? [`${id}/${lv} ${n} vs ${S.repsPerRound(m) * (m.rounds || 1)}`] : [];
}));
check('53 every N FINISHES is that level\'s reps × rounds', finishBad.length === 0 && soloBuilt.honor_rounds.beginner.scoreLine.includes('(81 FINISHES)')
  && soloBuilt.overhead_rush.beginner.scoreLine.includes('(96 FINISHES)') && soloBuilt.burnout_21.beginner.scoreLine.includes('(90 FINISHES)')
  && soloBuilt.honor_rounds.standard.scoreLine.includes('(135 FINISHES)'), finishBad.join(', '));
// A level's score label names only the moves that level runs.
const sgB = soloBuilt.surge_20_10.beginner;
check('53 SURGE BEGINNER scores squats, not thrusters', sgB.scoreRule.label === 'LOWEST SWINGS + SQUATS + CLIMBERS' && sgB.scoreLine === sgB.scoreRule.label
  && eq(sgB.scoreRule.keys, ['swing', 'thruster', 'climber']) && sgB.scoreRule.agg === 'lowest' && soloBuilt.surge_20_10.standard.scoreRule.label.includes('THRUSTERS')
  && !L.missionDefById('surge_20_10').levels.standard.scoreRule);

// Every slot / step names a catalog move, and every alt of every move a swap
// can reach resolves too. Every move the 15 missions use (the base of any row
// at any level, launch catalog entries included) has 2-4 alts.
const altProblems = [];
SOLO_IDS.forEach(id => LEVELS.forEach(lv => {
  const m = soloBuilt[id][lv];
  items(m).forEach(it => { if (!M.moveById(it.moveId)) altProblems.push(`${id}/${lv} ${it.moveId}`); });
  L.cardRows(m).forEach(r => {
    [r.moveId, ...L.reachableMoves(m, r.swapKey).keys()].forEach(mid => {
      (M.moveById(mid)?.alts || [null]).forEach(a => { if (!a || !M.moveById(a.id)) altProblems.push(`${id}/${lv} ${mid}→${a?.id}`); });
    });
  });
}));
const NEW_MOVES = M.MOVES.slice(80, 135); // the 15 SOLO-only missions' entries (the owner's three: test 70)
const usedIds = new Set(SOLO_IDS.flatMap(id => LEVELS.flatMap(lv => items(soloBuilt[id][lv]).map(it => it.moveId))));
const fewAlts = [...new Set([...usedIds, ...NEW_MOVES.map(m => m.id)])].filter(id => M.moveById(id).alts.length < 2 || M.moveById(id).alts.length > 4);
// Gear-aware, checked on what the swap sheet really offers in the mission's
// loadout (an alt the loadout filters out does not count): a loaded row at
// any level offers an EASIER or NO GEAR option or a gear-free move, and a
// row on the pull-up bar offers a move that needs no bar.
const LOADED = ['bell', 'db', 'barbell', 'plate'];
const sheetBad = [];
SOLO_IDS.forEach(id => LEVELS.forEach(lv => {
  const m = soloBuilt[id][lv];
  L.cardRows(m).forEach(r => {
    const gear = M.moveById(r.moveId).gear;
    const opts = L.swapOptions(m, r.swapKey);
    if (LOADED.includes(gear) && !opts.some(o => o.kind === 'easier' || o.kind === 'no-gear' || o.gear === 'none')) sheetBad.push(`${id}/${lv} ${r.moveId} no lighter`);
    if (gear === 'bar' && !opts.some(o => o.gear !== 'bar')) sheetBad.push(`${id}/${lv} ${r.moveId} bar only`);
  });
}));
// Every new pull-up-bar move lists a no-bar alt (a loaded new move still
// lists an easier or no-gear one, or is itself one).
const scaleTarget = new Set(M.MOVES.flatMap(m => m.alts.filter(a => a.kind === 'easier' || a.kind === 'no-gear').map(a => a.id)));
const noLighter = NEW_MOVES.filter(m => (m.gear === 'bar' && !m.alts.some(a => M.moveById(a.id).gear !== 'bar'))
  || (LOADED.includes(m.gear) && !m.alts.some(a => a.kind === 'easier' || a.kind === 'no-gear' || M.moveById(a.id).gear === 'none') && !scaleTarget.has(m.id))).map(m => m.id);
check('54 every slot\'s move and every reachable alt resolves', altProblems.length === 0 && usedIds.size > 40, altProblems.slice(0, 6).join(', '));
check('54 every move the 15 use has 2-4 alts; new entries gear-aware', fewAlts.length === 0 && noLighter.length === 0 && NEW_MOVES.length === 55, `${fewAlts.join(',')} | ${noLighter.join(',')} | ${NEW_MOVES.length}`);
check('54 every loaded row offers a lighter swap, every bar row a no-bar one, at every level', sheetBad.length === 0, sheetBad.join(', '));

// Pace: three tiers, elite better than standard better than beginner; a for-
// time beginner still finishes inside the cap.
const inf = (v) => (v == null ? Infinity : v);
const ordered = (m) => {
  const p = m.pace;
  if (m.format === 'forTime') return p.elite < p.standard && p.standard < p.beginner && p.beginner <= m.capSec;
  if (m.format === 'emom') {
    const pair = (a, b) => a.held >= b.held && inf(a.setSec) <= inf(b.setSec) && (a.held > b.held || inf(a.setSec) < inf(b.setSec)) && a.of === b.of;
    return pair(p.elite, p.standard) && pair(p.standard, p.beginner) && p.elite.of === S.heldOf(m);
  }
  return p.elite > p.standard && p.standard > p.beginner && p.beginner > 0;
};
const paceBad = SOLO_IDS.flatMap(id => LEVELS.filter(lv => {
  const m = soloBuilt[id][lv];
  const pt = S.paceTargets(m);
  return !ordered(m) || pt.length !== 3 || pt.some(x => !x.text || /undefined|NaN/.test(x.text));
}).map(lv => `${id}/${lv}`));
check('55 pace targets exist and are ordered', paceBad.length === 0, paceBad.join(', '));
// Across levels: a heavier level never gets a faster for-time target in any
// tier (BEGINNER → STANDARD → ELITE), and on the same clock an AMRAP or
// interval target never goes up with the load (STANDARD → ELITE). Checked on
// all 26 missions.
const TIERS = ['elite', 'standard', 'beginner'];
const crossBad = [];
[...IDS, ...SOLO_IDS].forEach(id => {
  const by = Object.fromEntries(LEVELS.map(lv => [lv, build(id, { level: lv })]));
  const f = by.standard.format;
  TIERS.forEach(tier => {
    if (f === 'forTime') {
      if (!(by.beginner.pace[tier] <= by.standard.pace[tier] && by.standard.pace[tier] <= by.elite.pace[tier])) crossBad.push(`${id} ${tier}`);
    } else if ((f === 'amrap' || f === 'intervals') && by.standard.clockSec === by.elite.clockSec) {
      if (!(by.elite.pace[tier] <= by.standard.pace[tier])) crossBad.push(`${id} ${tier}`);
    }
  });
});
check('55 a heavier level never gets a better pace target in any tier', crossBad.length === 0, crossBad.join(', '));
const hr = (lv) => soloBuilt.honor_rounds[lv];
check('55 HONOR ROUNDS: the lighter bar is the faster run in every tier', eq(hr('standard').pace, { elite: 210, standard: 450, beginner: 720 }) && hr('standard').duration === 8
  && TIERS.every(t => hr('standard').pace[t] < hr('elite').pace[t]) && /Each range is one athlete level at its own load/.test(hr('standard').paceBasis));
// An interval mission's clock-end prefill sits at or under its own elite mark.
const prefillHigh = SOLO_IDS.flatMap(id => LEVELS.filter(lv => soloBuilt[id][lv].format === 'intervals' && S.prefillScore(soloBuilt[id][lv]) > soloBuilt[id][lv].pace.elite).map(lv => `${id}/${lv}`));
check('55 interval prefill never beats its own elite mark', prefillHigh.length === 0 && S.prefillScore(soloBuilt.surge_20_10.elite) === 44, prefillHigh.join(', '));

// The clock: a fixed clock's timeline adds up to the mission's clock, within
// a minute of its minutes; a for-time mission has none and runs to its cap.
const tlProblems = [];
SOLO_IDS.forEach(id => LEVELS.forEach(lv => {
  const m = soloBuilt[id][lv];
  const tl = S.soloTimeline(m);
  const tag = `${id}/${lv}`;
  if (!S.isFixedClock(m.format)) {
    if (tl.length || m.clockSec !== m.capSec || m.duration * 60 > m.capSec) tlProblems.push(`${tag} for time`);
    return;
  }
  const sum = tl.reduce((n, seg) => n + seg.sec, 0);
  if (!tl.length || sum !== S.missionClockSec(m) || sum !== m.clockSec || Math.abs(sum - m.duration * 60) > 60) tlProblems.push(`${tag} ${sum} vs ${m.clockSec} / ${m.duration} min`);
  if (tl.some(seg => !Number.isInteger(seg.sec) || seg.sec <= 0 || !['work', 'rest'].includes(seg.kind) || !seg.label)) tlProblems.push(`${tag} segment`);
  if (tl[0].kind !== 'work' || tl[tl.length - 1].kind !== 'work' || tl.some((seg, i) => i > 0 && seg.kind === 'rest' && tl[i - 1].kind === 'rest')) tlProblems.push(`${tag} rests`);
  if (S.segmentAt(tl, sum - 0.5)?.index !== tl.length - 1 || S.segmentAt(tl, sum) !== null) tlProblems.push(`${tag} segmentAt`);
}));
check('56 every SOLO-only timeline is valid and matches its time or cap', tlProblems.length === 0, tlProblems.join('; '));

const SOLO_CLOCKS = {
  honor_rounds: [1200, 1200, 1200], ko_sprint_30: [600, 600, 600], overhead_rush: [900, 900, 900], burnout_21: [1800, 1200, 1800],
  stance_breaker_9: [540, 360, 540], rookie_round_8: [480, 300, 480], first_bell: [960, 1260, 960], continue_bell: [1200, 600, 1200],
  carry_on_15: [900, 600, 900], surge_20_10: [710, 525, 710], midline_lock: [600, 360, 600], leg_sweep: [720, 480, 720],
  charge_up_12: [720, 480, 720], oxygen_debt: [600, 600, 600], hot_laps: [1200, 1200, 1200],
};
// A ladder pays per rung (BURNOUT 21: 7, not 14 flattened slots). XP by
// time moved the six single-block AMRAPs off their flat 45: CARRY-ON 15 180,
// STANCE BREAKER 9 120, ROOKIE ROUND 8 110, MIDLINE LOCK 130, LEG SWEEP 150,
// CHARGE UP 12 150 (STANDARD; 10 a minute of the clock + 30). A for-time
// finish pays its standard time at 10 a minute when that is more than its
// slots, so the three for-time missions of few slots moved: KO SPRINT 30
// 45 → 80, BURNOUT 21 135 → 190, OXYGEN DEBT 75 → 85 (STANDARD). Every other
// for-time mission pays more by its slots, and the EMOM and interval clocks
// are unchanged.
const SOLO_XP = {
  honor_rounds: [255, 165, 255], ko_sprint_30: [80, 75, 85], overhead_rush: [330, 210, 330], burnout_21: [190, 130, 210],
  stance_breaker_9: [120, 90, 120], rookie_round_8: [110, 80, 110], first_bell: [330, 330, 330], continue_bell: [180, 105, 180],
  carry_on_15: [180, 130, 180], surge_20_10: [390, 300, 390], midline_lock: [130, 90, 130], leg_sweep: [150, 110, 150],
  charge_up_12: [150, 110, 150], oxygen_debt: [85, 80, 90], hot_laps: [165, 165, 165],
};
const soloClockBad = [];
SOLO_IDS.forEach(id => ORDER.forEach((lv, i) => {
  const m = soloBuilt[id][lv];
  if (m.clockSec !== SOLO_CLOCKS[id][i] || S.fullRunXp(m) !== SOLO_XP[id][i]) soloClockBad.push(`${id}/${lv} ${m.clockSec} ${S.fullRunXp(m)}`);
}));
check('57 SOLO-only clocks and full-run XP', soloClockBad.length === 0, soloClockBad.join(', '));

// The 11 launch missions are untouched by the SOLO extensions: their SOLO
// timelines hash as before (taken before FIRST BELL's windows and the ladders
// went in), and the minutes-held score still counts the clock's minutes.
const TL_HASH = {
  iron_clock_16: ['0c0d6fdc9ce2', 'ddc26113eb28', 'ddc26113eb28'], one_bell_300: ['97d170e1550e', '97d170e1550e', '97d170e1550e'],
  five_round_bout: ['dd5651b27792', '773518de81ff', '773518de81ff'], best_of_3: ['4a00cf163580', '1143d47d27f8', '1143d47d27f8'],
  steel_plating: ['d72f27eb798b', '1c2c2e8fd574', '51d9be148923'], checkpoint_20: ['8ee170fa4750', '4e8d41554d7a', 'e4c3e662b981'],
  room_12: ['c67977febccf', 'f5d5bd1ac72e', 'f5d5bd1ac72e'], hit_combo_21: ['3ff641c8ef6f', '6d4e60765c67', '6d4e60765c67'],
  tutorial_stage: ['0381a06bd309', '7b5268953eed', '4f738aae99b8'], turbo_button: ['7f31f462bec7', '1feeb1f153b3', '1feeb1f153b3'],
  quota_300: ['e49c4bce9196', 'aad1e65a0721', '61f7fcd2afb7'],
};
const hash = (v) => createHash('sha1').update(JSON.stringify(v)).digest('hex').slice(0, 12);
const tlChanged = IDS.flatMap(id => LEVELS.filter((lv, i) => hash(S.soloTimeline(built[id][lv])) !== TL_HASH[id][i]).map(lv => `${id}/${lv}`));
const heldBad = IDS.flatMap(id => LEVELS.filter(lv => built[id][lv].format === 'emom' && S.heldOf(built[id][lv]) !== S.missionClockSec(built[id][lv]) / 60).map(lv => `${id}/${lv}`));
check('58 the 11 launch missions: timelines unchanged (XP: test 10)', tlChanged.length === 0 && heldBad.length === 0, `${tlChanged.join(', ')} ${heldBad.join(', ')}`);
check('58 the 11 launch missions: SOLO rounds and the cap prefill unchanged', IDS.every(id => LEVELS.every(lv => {
  const m = built[id][lv];
  return S.soloRounds(m) === (m.rounds || 1) && S.repsThrough(m, 2) === 2 * S.repsPerRound(m);
})));
// The 15 SOLO-only missions are pinned the same way (taken before the owner's
// three and the until-down end went in), and all 26 pin their swaps (every
// row's sheet and every move a swap can reach) and their guided voice (every
// lead line, count, pace count, near-end call, chained line and rest script).
// XP and clocks: tests 10 and 57.
const TL_HASH_SOLO = {
  honor_rounds: ['97d170e1550e', '97d170e1550e', '97d170e1550e'], ko_sprint_30: ['97d170e1550e', '97d170e1550e', '97d170e1550e'],
  overhead_rush: ['97d170e1550e', '97d170e1550e', '97d170e1550e'], burnout_21: ['97d170e1550e', '97d170e1550e', '97d170e1550e'],
  stance_breaker_9: ['4f66c727636a', '952cea759a44', '952cea759a44'], rookie_round_8: ['5c354a5f6746', 'dbcfd3cf60ce', 'dbcfd3cf60ce'],
  first_bell: ['cd23ca176428', '454edd46e420', '454edd46e420'], continue_bell: ['97d170e1550e', '97d170e1550e', '97d170e1550e'],
  carry_on_15: ['cf7a396a57bc', 'c13a0d9371cc', 'c13a0d9371cc'], surge_20_10: ['82ac51b7769a', '0188d571e3b2', '0188d571e3b2'],
  midline_lock: ['75c573cef9a9', '79d2a47b62fe', '79d2a47b62fe'], leg_sweep: ['9a6e35b53fbe', 'eed79f7a325a', 'eed79f7a325a'],
  charge_up_12: ['bdd0dc42d7b4', '0dec4763aa2a', '0dec4763aa2a'], oxygen_debt: ['97d170e1550e', '97d170e1550e', '97d170e1550e'],
  hot_laps: ['97d170e1550e', '97d170e1550e', '97d170e1550e'],
};
// Re-taken once, on purpose, for iron_clock_16, hit_combo_21, honor_rounds, stance_breaker_9 and
// carry_on_15: the catalog's 'Backpack Romanian Deadlifts' became 'Backpack Deadlifts' (the owner's
// word; MAX OUT's HEALTH BAR is built on it). Nothing else in those swap sheets moved.
const SWAP_HASH = {
  iron_clock_16: ['3a5c642fbb6a', 'd03e96b2add8', 'd03e96b2add8'], one_bell_300: ['05d24fc5fdf3', '9c03ca3beeed', '9c03ca3beeed'],
  five_round_bout: ['ede729a589e4', '86ae049b827f', '86ae049b827f'], best_of_3: ['9b14b45e82e7', '1e4f6accc097', '3ecd1380be67'],
  steel_plating: ['7650d66ef713', 'ad6b4d2b7920', 'ad6b4d2b7920'], checkpoint_20: ['77a9b618d50b', '7732b433ca59', '7732b433ca59'],
  room_12: ['63e0854bdaa4', '24b3abc652d1', '2c6a18171413'], hit_combo_21: ['3bd8ef5fcda1', '5fbd09790887', '5fbd09790887'],
  tutorial_stage: ['38a34a2be802', '002691d8bc61', '004d499be28d'], turbo_button: ['83764586c084', '0f2ffda5127f', '0f2ffda5127f'],
  quota_300: ['edae56942522', 'd8d338028dbe', 'd8d338028dbe'], honor_rounds: ['e028ed503d4b', '751c7d647e37', '751c7d647e37'],
  ko_sprint_30: ['91228de70fba', '036b12c9b662', '036b12c9b662'], overhead_rush: ['9f41b3d3404f', 'a69b304024a0', 'a69b304024a0'],
  burnout_21: ['6fabff651400', '957550736aff', '957550736aff'], stance_breaker_9: ['853510784d25', 'd7458996571d', 'd7458996571d'],
  rookie_round_8: ['647b2c95998d', '39ac03a83d6c', '39ac03a83d6c'], first_bell: ['840101be78d9', '6e3db72c6fc1', '6e3db72c6fc1'],
  continue_bell: ['88cc566a8519', '889947c12ae9', '889947c12ae9'], carry_on_15: ['b22ac5daadec', 'ded74236426c', 'ded74236426c'],
  surge_20_10: ['a3a7cce9a316', '11491e0f929f', '11491e0f929f'], midline_lock: ['21e89f4bfdec', '34c2046e1429', '34c2046e1429'],
  leg_sweep: ['9b64711ceb91', '90614a8297ac', '90614a8297ac'], charge_up_12: ['f42be06c792c', 'f42be06c792c', 'f42be06c792c'],
  oxygen_debt: ['d5111087744e', '7742ffa03f6c', 'f5db11c79ca5'], hot_laps: ['029fecbf338a', '0a0bc70a019c', '49ead546e8b1'],
};
const VOICE_HASH = {
  iron_clock_16: ['bb3e94379a5c', '10ceef4a5b87', 'a1b8bb2348e5'], one_bell_300: ['f5c20a4eb7f9', '3acf65d6b4db', 'b0567da5b2a2'],
  five_round_bout: ['37b142748ca0', '799ea20b394c', '799ea20b394c'], best_of_3: ['dbf2ad2f830f', '7c5a3fa183de', '63cb8981d62c'],
  steel_plating: ['4cc2e57e00ba', '552d8e7f0785', '1c3f2a4134cc'], checkpoint_20: ['e083ff30b57f', '619edb3b1826', 'bd030c8a427b'],
  room_12: ['9c8f415ff7e9', 'ec23e2211e1a', '54146d90552d'], hit_combo_21: ['e74e5b145aed', '4b8bdd8c4217', '4b8bdd8c4217'],
  tutorial_stage: ['2bc2df9e4372', 'c1f75ed7b6ee', 'a3c9111066b2'], turbo_button: ['1c2a2628c805', '9151311d4782', '7d4e61df0fc2'],
  quota_300: ['f3d260bd72b0', 'a60d070908ef', '94bacfd85c4a'], honor_rounds: ['7619a6da6e8e', '95e45da0bfc0', 'a7b8d74a08e5'],
  ko_sprint_30: ['1c3693f6b865', 'b72fb112f32c', '6ce583864f83'], overhead_rush: ['c4e034f90b72', 'bde3bebda235', 'edc3ddf1e6e4'],
  burnout_21: ['42bfe1ccbc3d', '7f744877f698', '2148eabc85f9'], stance_breaker_9: ['703b350360b0', '1ea7f84d2c1e', '1ea7f84d2c1e'],
  rookie_round_8: ['dc8d3f4bcff7', '71d9b6e8c855', '71d9b6e8c855'], first_bell: ['1192b6867463', 'ce3dfa3dec15', '3e2fa46b48c4'],
  continue_bell: ['ef59b503265d', '36aec6ae7cbe', 'd311b3666013'], carry_on_15: ['90a2c0b4086f', '65123920c752', '65123920c752'],
  surge_20_10: ['92ac5424d5f4', '647484b5d919', '647484b5d919'], midline_lock: ['0115f51238fc', '5c7ba2acbb1d', '5c7ba2acbb1d'],
  leg_sweep: ['15cf673663de', '95be09d12abc', '95be09d12abc'], charge_up_12: ['c3db233e0e02', '7d4e2e62a564', '7d4e2e62a564'],
  oxygen_debt: ['61939f62a4e5', '0f90e3053f3d', '92902c2f9f79'], hot_laps: ['29d14ae7b087', 'fcb40d8e1d3b', 'a4ec58d415cb'],
};
const swapPrint = (m) => L.cardRows(m).map(r => ({ key: r.swapKey, opts: L.swapOptions(m, r.swapKey), reach: [...L.reachableMoves(m, r.swapKey).entries()] }));
const voicePrint = (m) => {
  const all = m.exercises;
  const ctx = (round, idx) => ({ round, idx, rounds: m.rounds, slotsPerRound: all.length, format: m.format });
  const out = [];
  for (let round = 1; round <= m.rounds; round += 1) all.forEach((slot, idx) => {
    const last = idx === all.length - 1;
    const next = last ? (round < m.rounds ? all[0] : null) : all[idx + 1];
    const restSec = slot.window ? M.windowRest(slot, S.estimateWorkSeconds(slot)) : slot.rest;
    out.push([M.leadLine(slot, ctx(round, idx)), M.countBeats(slot, { next }), M.paceBeats(slot), M.nearEndUpNextAt(slot, next), M.chainedLine(slot),
      next ? M.restScript({ restSec, roundEnd: last, completedRound: round, format: m.format, tips: m.tips, lead: M.leadLine(next, ctx(last ? round + 1 : round, last ? 0 : idx + 1)), short: M.shortRestLine(next) }) : null]);
  });
  return out;
};
const builtOf = (id, lv) => (IDS.includes(id) ? built[id][lv] : soloBuilt[id][lv]);
const soloTlChanged = SOLO_IDS.flatMap(id => LEVELS.filter((lv, i) => hash(S.soloTimeline(soloBuilt[id][lv])) !== TL_HASH_SOLO[id][i]).map(lv => `${id}/${lv}`));
const swapChanged = [...IDS, ...SOLO_IDS].flatMap(id => LEVELS.filter((lv, i) => hash(swapPrint(builtOf(id, lv))) !== SWAP_HASH[id][i]).map(lv => `${id}/${lv}`));
const voiceChanged = [...IDS, ...SOLO_IDS].flatMap(id => LEVELS.filter((lv, i) => hash(voicePrint(builtOf(id, lv))) !== VOICE_HASH[id][i]).map(lv => `${id}/${lv}`));
check('58 the 15 SOLO-only missions: timelines unchanged', soloTlChanged.length === 0, soloTlChanged.join(', '));
check('58 all 26: swap sheets and reachable swaps unchanged', swapChanged.length === 0, swapChanged.join(', '));
check('58 all 26: the guided voice unchanged', voiceChanged.length === 0, voiceChanged.join(', '));
// The until-down end is behind the mission flag: no other mission carries it,
// a safety line or an origin, and none runs the new format.
const flagLeak = [...IDS, ...SOLO_IDS].flatMap(id => LEVELS.filter(lv => {
  const m = builtOf(id, lv);
  return 'untilDown' in m || 'safety' in m || 'origin' in m || m.format === 'maxSets' || S.isUntilDown(m) || 'safety' in L.missionCardModel(m);
}).map(lv => `${id}/${lv}`));
check('58 all 26: no until-down flag, safety line, origin or MAX SETS', flagLeak.length === 0, flagLeak.join(', '));
// Every SOLO number a run reads, and the built mission and its card, pinned
// for all 26 the same way: the clock and timeline, pace, prefills, + ROUND
// and the cap prefill, floors, the expected time and the guided integrity
// sizing (taken at fcf1c5b, before XP by time, and unchanged by it). A
// for-time mission's timeline is empty, so this is what pins HONOR ROUNDS,
// BURNOUT 21 and the other for-time SOLO missions. XP is pinned on its own:
// the full-run figures in tests 10 and 57, and the settle of six fixed
// results here. The settles of the 16 missions that do not pay by time are
// the ones taken at fcf1c5b; the ten AMRAPs' were re-taken after the minute
// rule went in (a stopped AMRAP now pays the minutes it ran), and KO SPRINT
// 30's, BURNOUT 21's and OXYGEN DEBT's after a for-time finish began paying
// its standard time (only their pass and cap figures moved: checked against
// 80d286e, every stopped run pays as before).
const soloPrint = (m) => ({
  clock: S.missionClockSec(m), tl: S.soloTimeline(m), pace: S.paceTargets(m),
  pre: [0, 1, 3].map(n => S.prefillScore(m, { roundTaps: n, blockTaps: m.rounds > 1 ? Array(m.rounds).fill(n) : null })),
  rounds: S.soloRounds(m), thru: [0, 1, 2, 5].map(n => S.repsThrough(m, n)), rpr: S.repsPerRound(m),
  floor: S.soloFloorSec(m), exp: S.soloExpectedSec(m), slots: S.totalSlots(m), fixed: S.isFixedClock(m.format),
  est: S.estimateMissionSeconds(m), maxValid: S.qmMaxValidSeconds(m), units: S.qmTotalUnits(m),
});
const settlePrint = (m) => [
  { completed: true, elapsedSec: 99999 }, { completed: true, elapsedSec: 1 }, { completed: true, capped: true, elapsedSec: m.capSec || 0 },
  { stopped: true, elapsedSec: 60 }, { stopped: true, elapsedSec: 300 }, { stopped: true, elapsedSec: 900 },
].map(r => S.settleSoloXp({ mode: 'solo', mission: m, format: m.format, totalSlots: S.totalSlots(m), completed: false, stopped: false, capped: false, score: null, ...r }));
const SOLO_HASH = {
  iron_clock_16: ['be73186d8694', '66e068bd2a6c', '66e068bd2a6c'], one_bell_300: ['6359dc1b20f3', 'd238ca287577', 'fc8bc9b45d95'],
  five_round_bout: ['f48161b806cf', '2a10bca5fd2f', '6632c548a902'], best_of_3: ['9e6f9a15c468', 'e97c6167a92c', '0158049c41ec'],
  steel_plating: ['efceeb5b8dbe', '30c1c338ca3a', 'ae6e3a874a7e'], checkpoint_20: ['e5ab7382eb90', 'ddb1623e0c1a', 'c648c5611866'],
  room_12: ['4498d8baf7c9', '68c25f9dd056', '50f89fa9c70a'], hit_combo_21: ['de707fc1c70f', 'cb6adebd8f16', '167d09fa8c7f'],
  tutorial_stage: ['9488e8a4e63c', 'b7a8099271c9', '4cb0f97aeb27'], turbo_button: ['0c66c195a687', 'f0d363893f07', '13cb521044d0'],
  quota_300: ['8a067adcdbc1', '17090d5c7bb8', '58518bf05de1'], honor_rounds: ['d7fa93638825', '10275e76bfaf', '23e983f42808'],
  ko_sprint_30: ['6c22436cb296', '0c29b8cbe5b7', '7a002a18a5ea'], overhead_rush: ['7b732c3e03be', 'fb12b3cab226', 'a9edd361f646'],
  burnout_21: ['0a2fb71f07fd', '8b941fc8563b', 'df098283b9a5'], stance_breaker_9: ['4fc9724cf69b', '515ab4adc0dd', '042b1643b2c0'],
  rookie_round_8: ['00f89361dcc5', 'efdaa4e29899', 'a1e62c1df9f3'], first_bell: ['7ec575149a5c', '8d627dd08d14', 'd9f5dd3af494'],
  continue_bell: ['8bd4c503e13c', 'f0e471d1be19', 'fc3eb1541756'], carry_on_15: ['7016b98792a7', 'a521eccf21ab', '2a9ece89bfda'],
  surge_20_10: ['34988d0b053d', 'fc3e416ec4b4', '407408a791c8'], midline_lock: ['c8cd6ae90af5', 'bf8eb10b1057', '54e474e465ac'],
  leg_sweep: ['95c7e9f3ba7e', 'e7b73a44dd1e', '298bae1f1c05'], charge_up_12: ['2a24dfab6197', '1a8b778d9554', 'b6c6167f19cc'],
  oxygen_debt: ['d90fe4da539b', '3fc68fc6b44e', '6016e20721bd'], hot_laps: ['37db2395a655', '25b4e4940180', 'cdd852814060'],
};
const SETTLE_HASH = {
  iron_clock_16: ['7bb43b3554d3', '5ecf40fc6857', '5ecf40fc6857'], one_bell_300: ['f5854f937696', '14b8396c86ba', '0f7f5c69954c'],
  five_round_bout: ['858f350a9e73', 'de051b9d62b4', 'de051b9d62b4'], best_of_3: ['c15bb678c2d9', '858f350a9e73', '858f350a9e73'],
  steel_plating: ['b618d1bc185b', 'bf36b26c53d2', 'bf36b26c53d2'], checkpoint_20: ['7bb43b3554d3', 'bf36b26c53d2', 'a3af802cbe08'],
  room_12: ['a7ee626f24e1', '4dea075db5db', '4dea075db5db'], hit_combo_21: ['a7ee626f24e1', '937c94534696', '937c94534696'],
  tutorial_stage: ['c3452f507e96', 'c388d54a84b0', 'a05beec589fe'], turbo_button: ['d0863534f48e', '5db73a56f62a', '5db73a56f62a'],
  quota_300: ['5c50537c8aa8', '5c50537c8aa8', 'e84e4d6e05a7'], honor_rounds: ['06dc7f97887e', '5a5fcc9129a4', '7d5fc8a77a95'],
  ko_sprint_30: ['26088aee6d9d', 'ac6f8f162cdb', 'a6b62d037e59'], overhead_rush: ['f4e9d2e32ce1', '58abff99815a', '55069de07b22'],
  burnout_21: ['73faedf2bb08', '1870e4b0025e', '0cdc2ccfb334'], stance_breaker_9: ['7ec33a8ea206', '95a0a57fce1a', '95a0a57fce1a'],
  rookie_round_8: ['6d19cecf744c', '0e29a23c6662', '0e29a23c6662'], first_bell: ['67f40a236334', '4a342c118f13', '4a342c118f13'],
  continue_bell: ['34b579af9519', '6a73ce5bfbd3', '1df9ac43b177'], carry_on_15: ['a7ee626f24e1', '937c94534696', '937c94534696'],
  surge_20_10: ['422766f07f15', 'ad6beb3a6a92', 'ad6beb3a6a92'], midline_lock: ['7ec33a8ea206', 'a7ee626f24e1', 'a7ee626f24e1'],
  leg_sweep: ['0e29a23c6662', '4dea075db5db', '4dea075db5db'], charge_up_12: ['0e29a23c6662', '4dea075db5db', '4dea075db5db'],
  oxygen_debt: ['1690aab2a021', '2eb0dc27c584', '2fc67168b150'], hot_laps: ['07c9f6a89be5', '5006b6fb0308', 'c39d2e2fd277'],
};
const BUILT_HASH = {
  iron_clock_16: ['0e43ba6347f1', 'fa8284b7d3d8', 'f769e7de756d'], one_bell_300: ['8d374522f6e3', 'fd88b4a19296', '5d517fba399d'],
  five_round_bout: ['7302c33f3768', '17c6d70d3ddc', '3af7036b96f2'], best_of_3: ['cf087cf29409', 'dea4f95c20bd', 'afa97f26896b'],
  steel_plating: ['0682397f2e6c', '4e6ba47f3f79', '4e1b034ea8db'], checkpoint_20: ['e86d46886d15', '0a096e62eaab', '201829122eef'],
  room_12: ['5b2202a15ebb', '0dbbec144615', '09e427b30b54'], hit_combo_21: ['bd1561354ed7', 'd03712a9db6c', '44ebdaed0b48'],
  tutorial_stage: ['a1427dc5d604', '978c897c4bb8', 'f7fd7dd66894'], turbo_button: ['276bacc3b023', '2d4b71ce9358', 'f0bca4242c08'],
  quota_300: ['4bd4a1141d77', 'b47e5c094602', '1325afccc4b6'], honor_rounds: ['b33683b29a74', 'faa60d419eb6', '72e7b1f71482'],
  ko_sprint_30: ['214918e0a1b3', '6b8f14757b74', 'c61a611f7ee1'], overhead_rush: ['2fff3168ac53', '3bc0216e1a33', '8524ae7fcc9a'],
  burnout_21: ['303f33ad24c8', 'aa0519e3d6a5', '4d9af36c7216'], stance_breaker_9: ['9002405e74c9', '8d001b39e976', 'af63b794e763'],
  rookie_round_8: ['beaf2ccf0659', 'bc2c15ccbedc', 'b73c203aef5e'], first_bell: ['f240aa0f09c6', '069cb1e4b8aa', '3f1ac7f3e2f3'],
  continue_bell: ['59f3ae5255e7', '50a6c6dab50c', 'ea33be2c0371'], carry_on_15: ['464d944c580f', 'cae0461fbbee', 'f8c19e513618'],
  surge_20_10: ['613d3964de71', '4d4345a548ab', '25dea5cbc455'], midline_lock: ['f88ff07bc9de', 'ba01d3faba3f', '6f632bce1104'],
  leg_sweep: ['42c3b46294fc', '60781f627c5c', '810c257fd7b1'], charge_up_12: ['16564eeb0d31', '37da4ab00936', '17021f6fa947'],
  oxygen_debt: ['e9d610df1fa6', 'd135115032f7', '4f63da254223'], hot_laps: ['614accd7397e', '5ddab36992b4', 'd8337ff223a3'],
};
const CARD_HASH = {
  iron_clock_16: ['827ed9f13866', '60cae8658677', '60cae8658677'], one_bell_300: ['5bfb446c911b', '673ae58abd03', '791d1722d357'],
  five_round_bout: ['3700bd4930b0', 'fc2a8d01adce', 'fc2a8d01adce'], best_of_3: ['b3785c161f1a', '29b244d524d3', '5d8513278ce6'],
  steel_plating: ['c6caae2917bc', 'c9dcc2898f24', '927c04871c24'], checkpoint_20: ['2133d37beb9a', '16e76a56726b', '43106f74cf22'],
  room_12: ['509ebbae0a80', '734065d5e065', '2354016bc4b0'], hit_combo_21: ['13076e4fed83', '9c335dcb8ffd', '9c335dcb8ffd'],
  tutorial_stage: ['3328b0d41998', '0d317184d524', '936b6e1db6a0'], turbo_button: ['0b1c6fc4c869', 'deca2c40e4a5', 'deca2c40e4a5'],
  quota_300: ['6a0bf18a89a6', 'd42fc147281c', 'fc9599086d53'], honor_rounds: ['9b20dce416fc', 'b61a1c6067c5', '11b134916008'],
  ko_sprint_30: ['6f807f89d52a', '0000353d5e40', '61642158a666'], overhead_rush: ['61bed361e2f0', '9b862e53b4f1', '1b7c7003a297'],
  burnout_21: ['82c5f1bd0f7b', '877f53f747c9', '206f8f6c89bf'], stance_breaker_9: ['b84b516ee015', 'c3f562915d66', 'c3f562915d66'],
  rookie_round_8: ['e96e27e8812a', '7cde481725d6', '7cde481725d6'], first_bell: ['b5967e776ac9', '77e699b427d7', '77e699b427d7'],
  continue_bell: ['8f61fda9bf9b', '8b1da29041fb', '91dfb61d34a6'], carry_on_15: ['071e2877997c', '972c5a94f7b7', '972c5a94f7b7'],
  surge_20_10: ['e5357bc66e5f', '189b407ddf8a', '189b407ddf8a'], midline_lock: ['89a02529ab52', '53068a533838', '4a4fe5f03d34'],
  leg_sweep: ['3a6883722527', '37bdd69f7dd9', '37bdd69f7dd9'], charge_up_12: ['648f58bd2e0f', '032f4163168c', '032f4163168c'],
  oxygen_debt: ['86339deee4a2', 'b3e5d527ba10', '350d1f472f79'], hot_laps: ['3ddf306e0ee1', '1332f105db6c', 'f082d5179af4'],
};
// Built on a clean slate (no gear set), with the store put back after.
const pinChanged = (pins, print) => {
  const saved = new Map(store);
  const out = [...IDS, ...SOLO_IDS].flatMap(id => LEVELS.filter((lv, i) => { reset(); return hash(print(build(id, { level: lv }))) !== pins[id][i]; }).map(lv => `${id}/${lv}`));
  reset(); saved.forEach((v, k) => store.set(k, v));
  return out;
};
const soloMathChanged = pinChanged(SOLO_HASH, soloPrint);
const settleChanged = pinChanged(SETTLE_HASH, settlePrint);
// Two deliberate copy changes since these pins. One: the ROUND button took
// over from + ROUND, so five notes now say 'Tap ROUND after each rung' (lap).
// The pin reads them back the old way; nothing else may differ.
// The other: the owner does not read 'SOLO', so the badge on a card (and the
// word in a note) now says YOUR PACE ONLY / In AT YOUR PACE; the pin reads them back too.
const pinNote = (v) => {
  let out = v;
  if (typeof v?.note === 'string') out = { ...out, note: v.note.replace('Tap ROUND after each', 'Tap + ROUND after each').replace('In AT YOUR PACE, tap ROUND', 'In SOLO, tap ROUND') };
  if (Array.isArray(v?.tags)) out = { ...out, tags: v.tags.map(t => (t === 'YOUR PACE ONLY' ? 'SOLO ONLY' : t)) };
  return out;
};
const builtChanged = pinChanged(BUILT_HASH, (m) => pinNote(m));
const cardChanged = pinChanged(CARD_HASH, (m) => pinNote(L.missionCardModel(m)));
const tapNotes = L.LOADOUT_MISSIONS.filter(d => /Tap ROUND after each/.test(d.note)).map(d => d.id);
check('58 all 26: SOLO clocks, pace, prefills, floors and integrity sizing unchanged', soloMathChanged.length === 0, soloMathChanged.join(', '));
check('58 all 26: the six settles as pinned (XP by time on the ten AMRAPs, a for-time finish on three)', settleChanged.length === 0, settleChanged.join(', '));
check('58 all 26: the built mission and its card unchanged', builtChanged.length === 0 && cardChanged.length === 0, `${builtChanged.join(', ')} ${cardChanged.join(', ')}`);
// GUIDED has no ROUND button: a note on a mission that runs GUIDED says the
// tap is SOLO's (TOUCH THE SKY, the only one; the five above are SOLO only).
const guidedRoundNotes = L.LOADOUT_MISSIONS.filter(d => d.guided && /\bROUND\b/.test(d.note) && !/In AT YOUR PACE, tap ROUND/.test(d.note)).map(d => d.id);
check('58 the notes name the ROUND button', eq(tapNotes, ['burnout_21', 'continue_bell', 'charge_up_12', 'oxygen_debt', 'hot_laps']) && L.LOADOUT_MISSIONS.every(d => !/\+ ROUND|\+ SET/.test(`${d.note} ${d.scale}`))
  && L.missionDefById('touch_the_sky').note.endsWith('In AT YOUR PACE, tap ROUND after each round to time the rest.') && guidedRoundNotes.length === 0, show([tapNotes, guidedRoundNotes]));

// No franchise, benchmark or person names anywhere a viewer reads.
const BANNED_ALL = [...BANNED, 'StrongFirst', 'Sinister', 'Tsatsouline', 'Pavel', 'Humane Burpee', 'Timothy', 'Davis', 'Hero WOD', 'Open 1', 'Open 2'];
const BANNED_WORDS = [/\bchief\b/i, /\bFran\b/, /\bHelen\b/, /\bGrace\b/, /\bLinda\b/, /\bCindy\b/, /\bDT\b/, /\bWOD\b/i];
const allStrings = [];
const walkAll = (v, key) => {
  if (key === 'knownAs') return;
  if (typeof v === 'string') allStrings.push(v);
  else if (Array.isArray(v)) v.forEach(x => walkAll(x));
  else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => walkAll(x, k));
};
ALL_IDS.forEach(id => LEVELS.forEach(lv => {
  const m = build(id, { level: lv });
  walkAll(m); walkAll(L.missionCardModel(m)); walkAll(S.paceTargets(m)); walkAll(S.soloTimeline(m).map(seg => seg.label));
  L.cardRows(m).forEach(r => walkAll(L.swapOptions(m, r.swapKey)));
}));
M.MOVES.forEach(m => { allStrings.push(m.name, m.say, ...(m.say1 ? [m.say1] : []), ...m.cues, ...m.alts.filter(a => a.stop).map(a => a.stop)); });
L.shelfEntries().forEach(e => allStrings.push(e.title, L.shelfEntryLine(e)));
const bannedAll = [...new Set(allStrings.filter(s => BANNED_ALL.some(b => b !== 'Chief' && s.toLowerCase().includes(b.toLowerCase())) || BANNED_WORDS.some(re => re.test(s))
  || knownAs.some(k => s.includes(k))))];
check('59 no franchise, benchmark or person names in any user text', bannedAll.length === 0 && SOLO_IDS.filter(id => L.missionDefById(id).knownAs).length === 10
  && OWN_IDS.every(id => L.missionDefById(id).knownAs === '') && L.missionDefById('upper_lower_dips').knownAs === '' && L.missionDefById('overtime_20').knownAs === 'Cindy', bannedAll.join(' | '));

// Safety reaches the card and every swap: no flying knees for beginners, no
// jumps in a QUIET mission, a warm-up where the source asks for one, and the
// technique-safe swaps the source names (offered with their stop rule).
const safetyBad = [];
SOLO_IDS.forEach(id => LEVELS.forEach(lv => {
  const m = soloBuilt[id][lv];
  L.cardRows(m).forEach(r => {
    const reach = [...L.reachableMoves(m, r.swapKey).keys(), r.moveId];
    if (lv === 'beginner' && reach.some(k => M.moveById(k).flyingKnee)) safetyBad.push(`${id}/${lv} ${r.swapKey} flying knee`);
    if (m.quiet && reach.some(k => M.moveById(k).jumps)) safetyBad.push(`${id}/${lv} ${r.swapKey} jumps`);
  });
}));
const WARM_UP = ['honor_rounds', 'ko_sprint_30', 'overhead_rush', 'burnout_21', 'stance_breaker_9', 'first_bell', 'surge_20_10', 'charge_up_12', 'oxygen_debt', 'hot_laps'];
const noWarmUp = WARM_UP.filter(id => !/^Warm up|\. Warm up|Warm up \d/.test(L.missionCardModel(soloBuilt[id].standard).note));
check('60 safety: no flying knees for beginners, no jumps when QUIET', safetyBad.length === 0 && ['carry_on_15', 'midline_lock', 'leg_sweep'].every(id => L.missionDefById(id).quiet), safetyBad.join(', '));
check('60 safety: a warm-up line on every card that needs one', noWarmUp.length === 0, noWarmUp.join(', '));
const soloOpt = (id, lv, key, to) => L.swapOptions(soloBuilt[id][lv], key).find(o => o.id === to);
const baseOf = (id, lv, key) => keyItems(soloBuilt[id][lv], key)[0]?.moveId;
check('60 safety: technique-safe swaps for the Olympic lifts', soloOpt('honor_rounds', 'standard', 'jerk', 'bb-push-press')?.stop === 'Never been coached?'
  && soloOpt('honor_rounds', 'standard', 'clean', 'bb-hang-muscle-clean')?.stop === 'Never been coached?'
  && baseOf('honor_rounds', 'beginner', 'clean') === 'bb-hang-muscle-clean' && baseOf('honor_rounds', 'beginner', 'jerk') === 'bb-push-press'
  && soloOpt('ko_sprint_30', 'standard', 'clean-jerk', 'bb-hang-clean-push-press')?.stop === 'Never been coached?'
  && baseOf('ko_sprint_30', 'beginner', 'clean-jerk') === 'bb-hang-clean-push-press' && soloOpt('ko_sprint_30', 'beginner', 'clean-jerk', 'bb-clean-jerk')?.kind === 'harder'
  && soloBuilt.ko_sprint_30.beginner.missionLine === '30 HANG POWER CLEAN + PUSH PRESS SINGLES FOR TIME · CAP 10:00'
  && eq(M.moveById('bb-clean-jerk').alts.filter(a => a.kind === 'easier').map(a => a.id), ['bb-hang-clean-push-press'])
  && soloOpt('ko_sprint_30', 'standard', 'clean-jerk', 'bb-clean-press')?.kind === 'similar'
  && soloOpt('overhead_rush', 'standard', 'lift', 'bb-g2oh-three-step')?.stop === 'Never been coached?' && baseOf('overhead_rush', 'beginner', 'lift') === 'bb-g2oh-three-step'
  && soloOpt('burnout_21', 'standard', 'thruster', 'bb-front-squat-push-press')?.stop === 'Back arching on the press?'
  && soloOpt('hot_laps', 'elite', 'swing', 'kb-swing')?.stop === 'Never been coached?' && baseOf('hot_laps', 'standard', 'swing') === 'kb-swing'
  && soloOpt('first_bell', 'standard', 'get-up', 'half-get-up')?.stop === 'Shoulder pain?');
const stepOver = (id, lv) => soloOpt(id, lv, 'burpee', 'bar-step-over-burpee');
check('60 safety: a step-over for every bar-facing burpee, a no-jump option over the bell', ['overhead_rush', 'burnout_21'].every(id => stepOver(id, 'standard')?.stop === 'Clipping the bar?'
  && stepOver(id, 'elite') && baseOf(id, 'beginner', 'burpee') === 'bar-step-over-burpee') && !M.moveById('bar-step-over-burpee').jumps
  && L.swapOptions(soloBuilt.charge_up_12.standard, 'burpee').some(o => !M.moveById(o.id).jumps && o.stop === 'Knee pain?')
  && soloOpt('charge_up_12', 'standard', 'burpee', 'lateral-burpee')?.stop === 'Feet clipping the bell?'
  && cueHas('pull-up', 'Kip only if you already can') && cueHas('ring-row', 'Never row under a table'));

// A step note written for the base move only shows on the base move: a swap
// clears it and swapping back brings it back.
const rowNote = (m, key) => L.cardRows(m).find(r => r.swapKey === key)?.note ?? null;
const rkS = soloBuilt.rookie_round_8.standard;
const rkPush = L.swapMissionMove(rkS, 'press', 'bb-push-press');
const stS = soloBuilt.stance_breaker_9.standard;
check('60 step notes follow the row\'s own move', rowNote(rkS, 'press') === 'Pull the bar to the shoulders, no dip, then press.' && rowNote(rkPush, 'press') === null
  && rowNote(L.swapMissionMove(rkPush, 'press', 'bb-strict-press'), 'press') === rowNote(rkS, 'press')
  && rowNote(stS, 'rdl') === 'Deadlift the bar up once, then hinge to knee height.' && rowNote(L.swapMissionMove(stS, 'rdl', 'bb-deadlift'), 'rdl') === null
  && rowNote(L.swapMissionMove(stS, 'rdl', 'backpack-rdl'), 'rdl') === null && rowNote(soloBuilt.stance_breaker_9.beginner, 'rdl') === rowNote(stS, 'rdl'));

// FIRST BELL: a swing set every :30, then 1:00 of rest, then a get-up every
// minute, on one clock. The score is out of all 20 windows.
const fb = soloBuilt.first_bell.standard;
const fbTl = S.soloTimeline(fb);
const fbB = S.soloTimeline(soloBuilt.first_bell.beginner);
check('61 FIRST BELL: :30 sets, the rest, then minutes', fbTl.length === 21 && fbTl.slice(0, 10).every((seg, i) => seg.kind === 'work' && seg.sec === 30 && seg.label === `SET ${i + 1} · 10 One-Arm Swings` && seg.swapKey === 'swing')
  && fbTl[10].kind === 'rest' && fbTl[10].sec === 60 && fbTl.slice(11).every((seg, i) => seg.sec === 60 && seg.label === `MIN ${i + 1} · 1 Weighted Turkish Get-Up` && seg.swapKey === 'get-up')
  && fbB.length === 21 && fbB[0].label === 'MIN 1 · 10 Kettlebell Swings' && fbB[11].label === 'MIN 1 · 1 Turkish Get-Up' && fbB.reduce((n, seg) => n + seg.sec, 0) === 1260,
  show(fbTl.slice(9, 12)));
check('61 FIRST BELL: score out of 20, a swap keeps the window', S.heldOf(fb) === 20 && S.prefillScore(fb) === 20 && fb.scoreRule.label === 'SETS HELD'
  && S.paceTargets(fb)[0].text === '20/20 · sets ≤ 15s' && S.formatScore({ kind: 'minutesHeld', minutesHeld: 19, of: 20 }) === '19/20'
  && eq(doses(fb), ['10 × 10', '10 × 1']) && L.cardRows(fb)[0].prefix === 'EVERY :30'
  && S.soloTimeline(L.swapMissionMove(fb, 'swing', 'kb-swing'))[0].label === 'SET 1 · 10 Kettlebell Swings' && S.missionClockSec(L.swapMissionMove(fb, 'swing', 'kb-swing')) === 960);

// Ladders: a complex per rung, so + ROUND counts rungs and the cap prefill is
// the reps through the rungs tapped.
const bo21 = soloBuilt.burnout_21.standard;
const cb = soloBuilt.continue_bell.standard;
const od = soloBuilt.oxygen_debt.standard;
check('62 ladders: rungs as rounds, reps through the rungs', S.soloRounds(bo21) === 7 && S.repsPerRound(bo21) === 168 && S.repsThrough(bo21, 3) === 108 && S.repsThrough(bo21, 7) === 168
  && S.soloRounds(cb) === 10 && S.repsPerRound(cb) === 260 && S.repsThrough(cb, 1) === 35 && S.soloRounds(od) === 3 && S.repsPerRound(od) === 72
  && S.soloRounds(soloBuilt.honor_rounds.standard) === 5 && S.repsThrough(soloBuilt.honor_rounds.standard, 2) === 54
  && S.soloRounds(oneBell) === 5 && S.repsThrough(oneBell, 2) === 120);
check('62 ladders: the card reads every rung', eq(doses(bo21), ['21-18-15-12-9-6-3', '21-18-15-12-9-6-3']) && eq(doses(soloBuilt.burnout_21.beginner), ['15-12-9-6-3', '15-12-9-6-3'])
  && eq(doses(cb), ['15', '10→1', '10→1']) && eq(doses(soloBuilt.continue_bell.beginner), ['15', '5-4-3-2-1', '5-4-3-2-1']) && L.cardRows(cb)[0].note === 'Every rung.'
  && eq(doses(od), ['21-15-9', '12-9-6']) && eq(doses(L.swapMissionMove(bo21, 'burpee', 'bar-step-over-burpee')), ['21-18-15-12-9-6-3', '21-18-15-12-9-6-3']),
  show(doses(cb)));

// CHARGE UP 12: +2 every rung on the AMRAP clock, scored in total reps.
const cu = soloBuilt.charge_up_12.standard;
check('63 CHARGE UP: the climb, the prefill and the pace in reps', [[9, 180], [7, 112], [5, 60], [4, 40], [0, 0]].every(([n, r]) => S.repsThrough(cu, n) === r)
  && S.prefillScore(cu, { roundTaps: 7 }) === 112 && eq(S.paceTargets(cu).map(p => p.text), ['180+ reps', '112 reps', '60 reps'])
  && eq(doses(cu), ['2, 4, 6…', '2, 4, 6…']) && S.formatScore({ kind: 'reps', reps: 153, label: 'TOTAL REPS', value: 153 }) === '153'
  && eq(doses(L.swapMissionMove(cu, 'burpee', 'step-back-burpee')), ['2, 4, 6…', '2, 4, 6…']) && S.soloTimeline(cu)[0].label === 'AMRAP');

// HOT LAPS: the run is metres (a manual DONE), never reps in the score.
const hl = soloBuilt.hot_laps.standard;
const run = hl.exercises[0];
const rowed400 = L.swapMissionMove(hl, 'run', 'row-cal');
check('64 HOT LAPS: metres, never reps', run.unit === 'M' && M.slotDose(run) === '400 M' && run.cadenceMs === null && M.countBeats(run) === null
  && S.estimateWorkSeconds(run) === 150 && S.repsPerRound(hl) === 27 && S.repsPerRound(soloBuilt.hot_laps.elite) === 33 && S.repsThrough(hl, 2) === 54
  && rowed400.exercises[0].reps === 25 && rowed400.exercises[0].unit === 'CAL' && L.swapMissionMove(soloBuilt.hot_laps.beginner, 'run', 'row-cal').exercises[0].reps === 13
  && M.slotDose(L.swapMissionMove(hl, 'run', 'high-knees').exercises[0]) === '200 (100/leg)'
  && M.slotDose(L.swapMissionMove(rowed400, 'run', 'run').exercises[0]) === '400 M', show(run));
// The run row is scored: false, so a swap never puts the run into a capped
// score: rower calories and high knees stay out of the prefill and the cap
// stepper's top (27 a lap, 81 in all).
const kneed400 = L.swapMissionMove(hl, 'run', 'high-knees');
check('64 HOT LAPS: a swapped run still never scores', run.scored === false && kneed400.exercises[0].scored === false && kneed400.exercises[0].reps === 200
  && S.repsPerRound(rowed400) === 27 && S.repsPerRound(kneed400) === 27 && S.repsThrough(kneed400, 2) === 54 && S.repsPerRound(kneed400) * kneed400.rounds === 81
  && S.repsPerRound(L.swapMissionMove(soloBuilt.hot_laps.beginner, 'run', 'high-knees')) === 24
  && S.repsPerRound(L.swapMissionMove(soloBuilt.hot_laps.elite, 'run', 'row-cal')) === 33, show(kneed400.exercises[0]));

// SURGE 20/10: 8 rounds of 3 × 0:20 on / 0:10 off, the last rest not run.
const sg = soloBuilt.surge_20_10.standard;
const sgTl = S.soloTimeline(sg);
check('65 SURGE: the rotation and the lowest-round score', sgTl.length === 47 && sgTl.reduce((n, seg) => n + seg.sec, 0) === 710
  && eq(sgTl.slice(0, 6).map(seg => seg.label), ['Kettlebell Swings', 'REST', 'Goblet Thrusters', 'REST', 'Mountain Climbers', 'REST'])
  && S.prefillScore(sg) === 44 && eq(S.paceTargets(sg).map(p => p.text), ['46+', '37', '29']) && sg.scoreRule.agg === 'lowest');

// The shelf and the card for 12-26.
check('66 SOLO-only rows and cards', L.shelfEntryLine(L.shelfEntries().find(e => e.id === 'honor_rounds')) === '~8 MIN · BARBELL · FOR TIME'
  && L.shelfEntryLine(L.shelfEntries().find(e => e.id === 'first_bell')) === '~16 MIN · 1 BELL / DB · EMOM'
  && L.shelfEntryLine(L.shelfEntries().find(e => e.id === 'surge_20_10')) === '~12 MIN · 1 BELL / DB · INTERVALS'
  && L.filterShelf(L.shelfEntries(), { loadout: 'barbell' }).map(e => e.id).includes('honor_rounds')
  && ['carry_on_15', 'midline_lock', 'leg_sweep'].every(id => L.missionCardModel(soloBuilt[id].standard).tags.includes('QUIET'))
  && L.missionCardModel(soloBuilt.honor_rounds.standard).eyebrow === 'Mission · Barbell'
  && M.slotDose(keyItems(soloBuilt.midline_lock.standard, 'pull-through')[0]) === '10 (5/side)'
  && M.slotDose(keyItems(soloBuilt.carry_on_15.standard, 'lunge')[0]) === '10 (5/leg)');

// The card copy the review asked for: the full 1 BELL / DB version and its
// safety lines on HONOR ROUNDS, lb on every FIRST BELL load (and no promise
// to record the bell), a real step for women on LEG SWEEP, CHARGE UP's
// source order, OVERHEAD RUSH under BURPEES, and a rack-free Zercher pick-up.
const hrDef = L.missionDefById('honor_rounds');
const fbLoads = LEVELS.map(lv => soloBuilt.first_bell[lv].load);
check('66 card copy fixes', ['2 × 22.5/15 kg (50/35 lb)', '2 × 15/10 kg (35/20 lb)', 'AMRAP 8 of 8-6-4 with 2 × 7.5/5 kg (15/10 lb), strict press', 'hammer curl'].every(t => hrDef.scale.includes(t))
  && ['Shoulder pain? Drop the overhead: 12 deadlifts + 9 hang cleans.', 'Back rounding on the deadlifts? Go lighter, not faster'].every(t => hrDef.note.includes(t))
  && fbLoads.slice(1).every(t => (t.match(/ lb\)/g) || []).length === 4) && !/BELL YOU USED/.test(soloBuilt.first_bell.standard.scoreLine)
  && soloBuilt.leg_sweep.standard.load === 'M 8-12 kg (18-25 lb) / W 6-8 kg (13-18 lb)'
  && soloBuilt.charge_up_12.beginner.load.startsWith('15/10 kg (33/22 lb), or 10/5 kg') && soloBuilt.charge_up_12.standard.load === '15/10 kg (33/22 lb)'
  && eq(L.missionDefById('overhead_rush').themes, ['burpees']) && L.filterShelf(L.shelfEntries(), { loadout: 'barbell', theme: 'burpees' }).map(e => e.id).includes('overhead_rush')
  && cueHas('bb-zercher-squat', 'quarter-squat to rest it on your thighs') && M.moveById('bb-zercher-squat').cues.every(c => c.length <= 140),
  show(fbLoads));
// Short names where the phone cuts them off: FIRST BELL's swing rows (behind
// EVERY :30) and CHARGE UP 12's two rows.
check('66 short move names on FIRST BELL and CHARGE UP 12', LEVELS.every(lv => L.cardRows(soloBuilt.charge_up_12[lv]).every(r => r.name.length <= 21))
  && LEVELS.every(lv => L.cardRows(soloBuilt.first_bell[lv]).every(r => r.name.length <= 23)) && M.moveById('kb-one-arm-swing').name === 'One-Arm Swings',
  show(L.cardRows(soloBuilt.charge_up_12.standard).map(r => r.name)));

// ── the owner's three (27-29) ───────────────────────────────────────────────
reset();
const ownBuilt = {};
const ownProblems = [];
const OWN_RULE = { bar_fight: 'reps', touch_the_sky: 'roundsHeld', no_continues: 'setsReps' };
for (const id of OWN_IDS) {
  ownBuilt[id] = {};
  const def = L.missionDefById(id);
  if (!eq(Object.keys(def.levels).sort(), [...LEVELS].sort()) || def.defaultLevel !== 'standard' || def.workoutType !== 'Weighted'
    || def.origin !== 'Coach TM original' || def.knownAs !== '' || def.guided !== true) ownProblems.push(`${id} def shape`);
  for (const lv of LEVELS) {
    const m = build(id, { level: lv });
    ownBuilt[id][lv] = m;
    const tag = `${id}/${lv}`;
    if (!m) { ownProblems.push(`${tag} null`); continue; }
    const card = L.missionCardModel(m);
    if (m.guided !== true || card.soloOnly || card.tags.includes('YOUR PACE ONLY') || !card.guidedHelp || !m.introSay || m.origin !== 'Coach TM original') ownProblems.push(`${tag} not guided`);
    const its = items(m);
    if (its.some(it => !M.moveById(it.moveId))) ownProblems.push(`${tag} unknown move`);
    if (its.some(it => it.moveId !== it.baseMoveId || it.defaultMoveId !== it.baseMoveId) || m.scaled !== false || m.gearBanner !== null) ownProblems.push(`${tag} not at base`);
    if (m.exercises.some(sl => !Array.isArray(sl.list) && !('cadenceMs' in sl))) ownProblems.push(`${tag} slot missing cadenceMs`);
    if (m.exercises.some(sl => Array.isArray(sl.list) && sl.mode === 'reps' && sl.list.some(st => 'sides' in st || typeof st.cadenceMs !== 'number'))) ownProblems.push(`${tag} complex step`);
    if (!eq(JSON.parse(JSON.stringify(m)), m)) ownProblems.push(`${tag} JSON round-trip`);
    // TOUCH THE SKY's tiers are rounds held, each with its time at the count (for the maths only).
    const tierOk = (v) => (m.scoreRule.kind === 'roundsHeld' ? [v?.held, v?.of, v?.timeSec].every(Number.isInteger) && v.of === m.rounds && v.held <= v.of : typeof v === 'number');
    if (!LEVELS.every(t => tierOk(m.pace[t]))) ownProblems.push(`${tag} pace types`);
    if (m.scoreRule.kind !== OWN_RULE[id]) ownProblems.push(`${tag} scoreRule`);
    if ((m.format === 'forTime' || !!m.untilDown) !== (m.capSec > 0)) ownProblems.push(`${tag} capSec`);
    if (!m.loadoutLine || !m.missionLine || !m.scoreLine || !m.scale || !m.note || !m.load || !m.levelDetail || !/^Coach estimate/.test(m.paceBasis)) ownProblems.push(`${tag} card copy`);
    if (!/^Warm up \d/.test(card.note)) ownProblems.push(`${tag} warm-up`);
  }
}
check('67 the owner\'s three build at every level: GUIDED, a Coach TM original, no knownAs', ownProblems.length === 0, ownProblems.join('; '));
check('67 on the shelf: BAR FIGHT is barbell striking, all three GUIDED', eq(L.filterShelf(L.shelfEntries(), { loadout: 'barbell', theme: 'striking' }).map(e => e.id), ['bar_fight'])
  && L.shelfEntries().filter(e => OWN_IDS.includes(e.id)).every(e => e.soloOnly === false)
  && eq(OWN_IDS.map(id => L.shelfEntryLine(L.shelfEntries().find(e => e.id === id))), ['~13 MIN · BARBELL · INTERVALS', '~11 MIN · BARBELL · COMPLEX', '~5 MIN · 1 BELL / DB · MAX SETS']),
  show(OWN_IDS.map(id => L.shelfEntryLine(L.shelfEntries().find(e => e.id === id)))));

// Clocks, XP and timelines. NO CONTINUES' clock is its 30:00 safety cap, and
// its full-run XP is the most a run can bank: 30 minutes of sets at 10 a
// minute + 30 (a real run pays per set). TOUCH THE SKY's finish pays its
// standard time at 10 a minute (rests in it) + 30.
const OWN_CLOCKS = { bar_fight: [750, 510, 1020], touch_the_sky: [1200, 900, 1500], no_continues: [1800, 1800, 1800] };
const OWN_XP = { bar_fight: [330, 255, 405], touch_the_sky: [140, 85, 197], no_continues: [330, 330, 330] };
const ownClockBad = [];
OWN_IDS.forEach(id => ORDER.forEach((lv, i) => {
  const m = ownBuilt[id][lv];
  if (m.clockSec !== OWN_CLOCKS[id][i] || S.missionClockSec(m) !== OWN_CLOCKS[id][i] || S.fullRunXp(m) !== OWN_XP[id][i]) ownClockBad.push(`${id}/${lv} ${m.clockSec} ${S.fullRunXp(m)}`);
}));
check('68 the owner\'s three: clocks and full-run XP', ownClockBad.length === 0, ownClockBad.join(', '));
const bf = ownBuilt.bar_fight.standard;
const bfTl = S.soloTimeline(bf);
// The owner's round as written: the four drills back to back, the bar down
// for the shadowbox, then the round's only rest.
check('68 BAR FIGHT: four 0:30 drills back to back, the shadowbox, 0:30 rest', bfTl.length === 23 && bfTl.reduce((n, seg) => n + seg.sec, 0) === 750
  && eq(bfTl.slice(0, 7).map(seg => `${seg.label}:${seg.sec}`), ['Explosive Front Presses:30', 'Explosive Overhead Presses:30', 'Barbell Uppercuts:30', 'Explosive Front Squats:30', 'Explosive Shadowboxing:45', 'REST:30', 'Explosive Front Presses:30'])
  && LEVELS.every(lv => ownBuilt.bar_fight[lv].exercises.every((sl, i) => sl.mode === 'timed' && sl.rest === (i === 4 ? 30 : 0) && (i === 4 || sl.work === 30)))
  && eq(LEVELS.map(lv => S.soloTimeline(ownBuilt.bar_fight[lv]).filter(seg => seg.kind === 'rest').length), [2, 3, 4])
  && LEVELS.every(lv => { const tl = S.soloTimeline(ownBuilt.bar_fight[lv]); return tl.reduce((n, seg) => n + seg.sec, 0) === ownBuilt.bar_fight[lv].clockSec && tl[tl.length - 1].kind === 'work'; })
  && eq(LEVELS.map(lv => ownBuilt.bar_fight[lv].exercises[4].work), [30, 45, 60]) && eq(LEVELS.map(lv => ownBuilt.bar_fight[lv].rounds), [3, 4, 5])
  && LEVELS.every(lv => Math.abs(ownBuilt.bar_fight[lv].clockSec - ownBuilt.bar_fight[lv].duration * 60) <= 60), show(bfTl.slice(0, 10)));
check('68 TOUCH THE SKY and NO CONTINUES have no fixed timeline', LEVELS.every(lv => S.soloTimeline(ownBuilt.touch_the_sky[lv]).length === 0 && S.soloTimeline(ownBuilt.no_continues[lv]).length === 0
  && ownBuilt.touch_the_sky[lv].duration * 60 <= ownBuilt.touch_the_sky[lv].capSec));

// Pace: ordered in every level, honest across levels (test 55's rule: a
// heavier for-time level is never faster, a heavier interval level never
// scores more; NO CONTINUES runs one cap at every level, so a heavier bell
// always means fewer sets), and BAR FIGHT's clock-end prefill (the pace
// count) never beats its own elite mark. TOUCH THE SKY is not a race: its
// tiers are rounds held (never more for a weaker tier), and only the time at
// the count behind them is ordered (a heavier level never faster).
const ownPaceBad = [];
const skyHeld = (m) => m.scoreRule.kind === 'roundsHeld';
OWN_IDS.forEach(id => {
  const by = ownBuilt[id];
  LEVELS.forEach(lv => {
    const p = by[lv].pace;
    const ok = skyHeld(by[lv])
      ? p.elite.held >= p.standard.held && p.standard.held >= p.beginner.held && p.beginner.held >= 1
        && p.elite.timeSec < p.standard.timeSec && p.standard.timeSec < p.beginner.timeSec && p.beginner.timeSec <= by[lv].capSec
      : by[lv].format === 'forTime' ? p.elite < p.standard && p.standard < p.beginner && p.beginner <= by[lv].capSec : p.elite > p.standard && p.standard > p.beginner && p.beginner > 0;
    if (!ok || S.paceTargets(by[lv]).some(x => !x.text || /undefined|NaN/.test(x.text))) ownPaceBad.push(`${id}/${lv}`);
  });
  TIERS.forEach(t => {
    if (skyHeld(by.standard) && !(by.beginner.pace[t].timeSec <= by.standard.pace[t].timeSec && by.standard.pace[t].timeSec <= by.elite.pace[t].timeSec)) ownPaceBad.push(`${id} ${t}`);
    if (!skyHeld(by.standard) && by.standard.format === 'forTime' && !(by.beginner.pace[t] <= by.standard.pace[t] && by.standard.pace[t] <= by.elite.pace[t])) ownPaceBad.push(`${id} ${t}`);
    if (by.standard.format === 'intervals' && !(by.elite.pace[t] <= by.standard.pace[t])) ownPaceBad.push(`${id} ${t} across`);
    if (by.standard.untilDown && !(by.elite.pace[t] <= by.standard.pace[t] && by.standard.pace[t] <= by.beginner.pace[t])) ownPaceBad.push(`${id} ${t} across`);
  });
});
check('69 the owner\'s three: pace ordered in every level and across levels', ownPaceBad.length === 0, ownPaceBad.join(', '));
// The count is a fresh first round: every level's standard mark sits at
// about 0.83 of it at most (the house's lowest-round interval missions run
// 0.77-0.84), and a loaded bar never scores like bodyweight work.
check('69 BAR FIGHT: lowest front presses + uppercuts from the count, under its own elite', eq(LEVELS.map(lv => S.prefillScore(ownBuilt.bar_fight[lv])), [35, 44, 44])
  && LEVELS.every(lv => S.prefillScore(ownBuilt.bar_fight[lv]) <= ownBuilt.bar_fight[lv].pace.elite) && bf.scoreRule.agg === 'lowest' && eq(bf.scoreRule.keys, ['front-press', 'uppercut'])
  && LEVELS.every(lv => ownBuilt.bar_fight[lv].pace.standard <= 0.85 * S.prefillScore(ownBuilt.bar_fight[lv]))
  && eq(LEVELS.map(lv => ownBuilt.bar_fight[lv].pace), [{ elite: 35, standard: 29, beginner: 24 }, { elite: 46, standard: 37, beginner: 30 }, { elite: 44, standard: 35, beginner: 28 }])
  && eq(S.paceTargets(bf).map(p => p.text), ['46+', '37', '30']) && keyItems(ownBuilt.bar_fight.elite, 'front-press')[0].cadenceMs === 1250 && /3-5 rounds/.test(bf.paceBasis));
check('69 pace targets read: rounds held (not a race), and sets', eq(S.paceTargets(ownBuilt.touch_the_sky.standard).map(p => p.text), ['3/3 rounds', '3/3 rounds', '2/3 rounds'])
  && eq(S.paceTargets(ownBuilt.touch_the_sky.elite).map(p => p.text), ['4/4 rounds', '4/4 rounds', '3/4 rounds'])
  && S.soloExpectedSec(ownBuilt.touch_the_sky.standard) === 660 && S.soloFloorSec(ownBuilt.touch_the_sky.standard) === 285 && S.tierSec(570) === 570 && S.tierSec(null) === 0
  && eq(S.paceTargets(ownBuilt.no_continues.standard).map(p => p.text), ['12+ sets', '8 sets', '5 sets']));

// Swaps: every alt of every reachable move resolves; the new catalog entries
// have 2-4 alts with cues and a count; every loaded row of BAR FIGHT offers a
// lighter swap. TOUCH THE SKY and NO CONTINUES never let the bar or the bell
// out of the hand, so a swap keeps the same implement, and a row with none
// left has no swap: its lighter option is a lighter bar or bell (the scale
// line). Those rows are exactly the ones below.
const OWN_MOVES = M.MOVES.slice(135, 152);
const IN_HAND = ['touch_the_sky', 'no_continues'];
const NO_SWAP = {
  touch_the_sky: { beginner: ['front-squat'], standard: ['front-squat'], elite: ['front-squat'] },
  no_continues: { beginner: ['swing2', 'row2', 'pull2', 'swing1', 'row1', 'snatch'], standard: ['swing2', 'row2', 'swing1', 'row1'], elite: ['swing2', 'row2', 'swing1', 'row1'] },
};
const ownAltBad = [];
OWN_IDS.forEach(id => LEVELS.forEach(lv => {
  const m = ownBuilt[id][lv];
  const noSwap = L.cardRows(m).filter(r => !r.canSwap).map(r => r.swapKey);
  if (!eq(noSwap, NO_SWAP[id]?.[lv] || [])) ownAltBad.push(`${id}/${lv} cannot swap: ${noSwap.join(' ')}`);
  L.cardRows(m).forEach(r => {
    [r.moveId, ...L.reachableMoves(m, r.swapKey).keys()].forEach(mid => (M.moveById(mid)?.alts || [null]).forEach(a => { if (!a || !M.moveById(a.id)) ownAltBad.push(`${id}/${lv} ${mid}→${a?.id}`); }));
    L.swapOptions(m, r.swapKey).forEach(o => { if (!M.moveById(o.id) || !o.cues.length) ownAltBad.push(`${id}/${lv} option ${o.id}`); });
  });
}));
const ownMoveBad = OWN_MOVES.filter(mv => mv.alts.length < 2 || mv.alts.length > 4 || mv.cues.length < 2
  || (!mv.timedOnly && !(mv.cadence && mv.cadence.elite <= mv.cadence.standard && mv.cadence.standard <= mv.cadence.beginner))
  || (LOADED.includes(mv.gear) && !mv.alts.some(a => a.kind === 'easier' || a.kind === 'no-gear' || M.moveById(a.id).gear === 'none'))).map(mv => mv.id);
const ownSheetBad = [];
const inHandBad = [];
OWN_IDS.forEach(id => LEVELS.forEach(lv => {
  const m = ownBuilt[id][lv];
  L.cardRows(m).forEach(r => {
    const gear = M.moveById(r.baseMoveId).gear;
    if (IN_HAND.includes(id)) {
      [...L.reachableMoves(m, r.swapKey).keys()].forEach(k => { if (M.moveById(k).gear !== gear) inHandBad.push(`${id}/${lv} ${r.swapKey}→${k}`); });
      return;
    }
    const lighter = L.swapOptions(m, r.swapKey).some(o => o.kind === 'easier' || o.kind === 'no-gear' || o.gear === 'none');
    if (LOADED.includes(M.moveById(r.moveId).gear) && !lighter) ownSheetBad.push(`${id}/${lv} ${r.swapKey}`);
  });
}));
check('70 every move and every reachable alt resolves; every row can swap but the in-hand ones', ownAltBad.length === 0, ownAltBad.slice(0, 6).join(', '));
check('70 17 new catalog entries: 2-4 alts, cues, a count per level, gear-aware', OWN_MOVES.length === 17 && ownMoveBad.length === 0
  && OWN_MOVES.every(mv => mv.cues.every(c => c.length <= 140)), `${OWN_MOVES.length} ${ownMoveBad.join(',')}`);
check('70 BAR FIGHT: every loaded row offers a lighter swap', ownSheetBad.length === 0, ownSheetBad.join(', '));
// The bar never goes down inside a TOUCH THE SKY round and the bell never
// leaves the hand in NO CONTINUES: no swap reaches another implement (a
// dumbbell, a plate, a backpack, the floor), and no back squat (the bar over
// the head between a good morning and a press).
const skyReach = (lv) => L.cardRows(ownBuilt.touch_the_sky[lv]).flatMap(r => [...L.reachableMoves(ownBuilt.touch_the_sky[lv], r.swapKey).keys()]);
// High Pulls have no catch, so the bar would never reach the rack for the
// front squats: two steps down the clean row (Hang Muscle Cleans, then
// EASIER) never reach them. Power Cleans' cue offers dumbbells, which this
// bar-only mission has none of, so the step names the bar move instead.
const SKY_OUT_PIN = ['backpack-rdl', 'plate-goblet-squat', 'pike-push-up', 'bb-back-squat', 'bb-high-pull'];
const skyPower = (lv) => L.swapMissionMove(ownBuilt.touch_the_sky[lv], 'clean', 'bb-power-clean');
check('70 TOUCH THE SKY and NO CONTINUES: no swap changes the implement in hand', inHandBad.length === 0
  && LEVELS.every(lv => !skyReach(lv).some(k => SKY_OUT_PIN.includes(k)))
  && LEVELS.every(lv => eq(ownBuilt.touch_the_sky[lv].excludeAlts, SKY_OUT_PIN))
  && LEVELS.every(lv => !L.swapOptions(L.swapMissionMove(ownBuilt.touch_the_sky[lv], 'clean', 'bb-hang-muscle-clean'), 'clean').some(o => o.id === 'bb-high-pull')
    && L.swapOptions(ownBuilt.touch_the_sky[lv], 'clean').length > 0
    && L.cardRows(skyPower(lv)).find(r => r.swapKey === 'clean').note === 'Never been coached on the clean? Take Hang Muscle Cleans.'
    && L.cardRows(ownBuilt.touch_the_sky[lv]).find(r => r.swapKey === 'clean').note === null),
  inHandBad.slice(0, 8).join(', '));
// The step notes: every front squat comes straight from the rack; RDLs for
// the good mornings say where the bar goes (and the extra clean on the way down).
const skyRdl = build('touch_the_sky', { level: 'standard', swaps: { 'good-morning': 'bb-rdl' } });
const skyNotes = (m) => m.exercises[0].list.map(st => st.note || null);
check('70 TOUCH THE SKY: the rack note on the front squats, the RDL note on the good mornings', eq(skyNotes(ownBuilt.touch_the_sky.standard), [null, null, null, 'The bar is already in the rack.', null, 'The bar is already in the rack.', null, null, null])
  && eq(skyNotes(skyRdl), [null, null, 'Lower the bar to the hips for the RDLs, then clean it back up.', 'The bar is already in the rack.', null, 'The bar is already in the rack.', 'Lower the bar to the hips for the RDLs.', null, null])
  && L.cardRows(skyRdl).find(r => r.swapKey === 'good-morning').note === 'Lower the bar to the hips for the RDLs, then clean it back up.'
  && L.cardRows(ownBuilt.touch_the_sky.standard).find(r => r.swapKey === 'front-squat').note === 'The bar is already in the rack.', show(skyNotes(skyRdl)));
check('70 named swaps: hang muscle cleans, RDLs for the good mornings, a push press, plate and no-gear punches',
  L.swapOptions(ownBuilt.touch_the_sky.standard, 'clean').find(o => o.id === 'bb-hang-muscle-clean')?.stop === 'Never been coached?'
  && L.swapOptions(ownBuilt.touch_the_sky.standard, 'good-morning').find(o => o.id === 'bb-rdl')?.stop === 'Low back rounding?'
  && L.swapOptions(ownBuilt.touch_the_sky.standard, 'press').some(o => o.id === 'bb-push-press')
  && L.swapOptions(bf, 'front-press').find(o => o.id === 'one-two')?.stop === 'Shoulder pinch?' && L.swapOptions(bf, 'front-press').some(o => o.id === 'plate-punch-out')
  && L.swapOptions(bf, 'uppercut').some(o => o.id === 'alt-uppercut') && L.swapOptions(ownBuilt.no_continues.standard, 'snatch')[0]?.stop === 'Bell banging the wrist?');

// Safety. BAR FIGHT: no swap below ELITE reaches a jump; ELITE is offered the
// hop. NO CONTINUES: no swap ever takes the bell out of the hand (a no-gear
// move or one that starts from the floor), BEGINNER never reaches a snatch,
// and its safety line is on the card.
const jumpsAt = (lv) => L.cardRows(ownBuilt.bar_fight[lv]).flatMap(r => [...L.reachableMoves(ownBuilt.bar_fight[lv], r.swapKey).keys()].filter(k => M.moveById(k).jumps));
const ncReach = (lv) => L.cardRows(ownBuilt.no_continues[lv]).flatMap(r => [...L.reachableMoves(ownBuilt.no_continues[lv], r.swapKey).keys()]);
const FLOOR = ['kb-deadlift', 'kb-suitcase-deadlift', 'kb-plank-pull-through', 'kb-knee-pull-through', 'db-devil-press', 'db-hip-thrust', 'kb-turkish-get-up', 'db-turkish-get-up'];
check('71 BAR FIGHT: no jump below ELITE, the hop offered at ELITE', jumpsAt('beginner').length === 0 && jumpsAt('standard').length === 0
  && L.swapOptions(ownBuilt.bar_fight.elite, 'front-squat').find(o => o.id === 'bb-front-squat-hop')?.kind === 'harder'
  && !L.isSwapAllowed(ownBuilt.bar_fight.standard, 'front-squat', 'bb-front-squat-hop') && M.moveById('bb-front-squat-hop').jumps === true, show(jumpsAt('standard')));
check('71 NO CONTINUES: the bell never leaves the hand through a swap (no dumbbell either)', LEVELS.every(lv => ncReach(lv).every(k => M.moveById(k).gear === 'bell' && !FLOOR.includes(k)))
  && !ncReach('beginner').some(k => /snatch/.test(k)) && keyItems(ownBuilt.no_continues.beginner, 'snatch')[0].moveId === 'kb-one-arm-high-pull'
  && keyItems(ownBuilt.no_continues.standard, 'snatch')[0].moveId === 'kb-snatch', show(ncReach('standard')));
const ncCard = L.missionCardModel(ownBuilt.no_continues.standard);
check('71 NO CONTINUES: the safety line on the card, only there', ncCard.safety === 'Grip starting to open? Park the bell between your feet. Never let it fly.'
  && ownBuilt.no_continues.standard.safety === ncCard.safety && OWN_IDS.filter(id => L.missionCardModel(ownBuilt[id].standard).safety).length === 1
  && /park the bell between your feet/i.test(ownBuilt.no_continues.standard.introSay));
// Overhead to grip failure: never HOTEL OK, the ceiling checked, and the stop
// rules before the last loose rep and for the hands.
check('71 NO CONTINUES: the ceiling, the loose-rep and palm stop rules', LEVELS.every(lv => ownBuilt.no_continues[lv].hotel === false && !L.missionCardModel(ownBuilt.no_continues[lv]).tags.includes('HOTEL OK'))
  && ncCard.loadoutLine === '1 KETTLEBELL (OR 1 DUMBBELL) · A CLEAR SWING LANE · CHECK THE CEILING'
  && ["Swing or snatch feeling loose? Don't start the next one.", 'Hot spot or a tear on the palm: put it down.'].every(t => ncCard.note.includes(t)), ncCard.note);
// The one swap that keeps the bell in hand but whose cue starts from the
// floor (Kettlebell Hang Cleans: 'Deadlift the bell to the hang') says to
// start from the hang.
const ncHang = (lv) => L.swapMissionMove(L.swapMissionMove(ownBuilt.no_continues[lv], 'snatch', 'kb-clean'), 'snatch', 'kb-hang-clean');
check('71 NO CONTINUES: hang cleans start from the hang', ['standard', 'elite'].every(lv => keyItems(ncHang(lv), 'snatch').every(st => st.moveId === 'kb-hang-clean')
    && L.cardRows(ncHang(lv)).find(r => r.swapKey === 'snatch').note === 'Start from the hang: the bell never touches the floor.'
    && L.cardRows(ownBuilt.no_continues[lv]).find(r => r.swapKey === 'snatch').note === null
    && L.cardRows(L.swapMissionMove(ownBuilt.no_continues[lv], 'snatch', 'kb-clean')).find(r => r.swapKey === 'snatch').note === null),
  show(L.cardRows(ncHang('standard')).find(r => r.swapKey === 'snatch')));
check('71 TOUCH THE SKY and BAR FIGHT: the card rules', /press can handle for every rep/.test(ownBuilt.touch_the_sky.standard.note) && !/for 5\b/.test(ownBuilt.touch_the_sky.standard.note) && /Don't put the bar down inside a round/.test(ownBuilt.touch_the_sky.standard.note)
  && /Low back rounding on the good mornings\? Stop the round/.test(ownBuilt.touch_the_sky.standard.note) && /Only ELITE may add a small hop/.test(bf.note)
  && ownBuilt.touch_the_sky.standard.note.includes('Not a race: every rep clean, rest the full 2:00.')
  && LEVELS.every(lv => /45 REPS A ROUND|27 REPS A ROUND/.test(ownBuilt.touch_the_sky[lv].missionLine) && !/FOR TIME/.test(ownBuilt.touch_the_sky[lv].missionLine))
  && ownBuilt.touch_the_sky.beginner.missionLine.includes('27 REPS A ROUND') && ownBuilt.touch_the_sky.standard.formatLabel === 'COMPLEX'
  && bf.note.includes('Using a plate? Swap all four bar drills to the plate.') && /set the bar down and shadowbox/.test(bf.introSay) && !/drop the bar/i.test(bf.introSay)
  && cueHas('bb-punch-out', 'Core braced, shoulders down') && cueHas('bb-punch-out', "Don't lean back to hold the bar out") && cueHas('bb-explosive-press', 'Soft knees to catch it on the shoulders')
  && cueHas('explosive-shadowbox', 'Set the bar down first'));

// The guided voice: BAR FIGHT paces every bar drill and calls what is next;
// TOUCH THE SKY counts all 45 reps at a strength cadence and calls each lift;
// NO CONTINUES leads the first block and calls every switch after it.
check('72 BAR FIGHT: leads, pace counts, near-end calls', M.leadLine(bf.exercises[0], ctxFor(bf, 1, 0)) === 'Round 1. Explosive front presses. 30 seconds.'
  && eq(bf.exercises.map(M.paceBeats), [{ ms: 1250, n: 24 }, { ms: 1750, n: 17 }, { ms: 1500, n: 20 }, { ms: 2000, n: 15 }, null])
  && bf.exercises.every((sl, i) => M.nearEndUpNextAt(sl, bf.exercises[(i + 1) % 5]) === 8)
  && eq([0, 1, 2, 3].map(i => M.restPlan(bf.exercises[i].rest)), ['chain', 'chain', 'chain', 'chain']) && M.restPlan(bf.exercises[4].rest) === 'long'
  && eq(bf.exercises.slice(1).map(sl => M.chainedLine(sl)), ['Explosive overhead presses. Go.', 'Barbell uppercuts. Go.', 'Explosive front squats. Go.', 'Bar down. Explosive shadowboxing. Go.'])
  && M.shortRestLine(bf.exercises[4]) === 'Next: bar down. Explosive shadowboxing.'
  && L.swapMissionMove(bf, 'shadowbox', 'air-boxing').exercises[4].say === undefined
  && M.restScript({ restSec: 30, roundEnd: true, completedRound: 1, format: bf.format, tips: bf.tips, lead: M.leadLine(bf.exercises[0], ctxFor(bf, 2, 0)), short: M.shortRestLine(bf.exercises[0]) }).opener === 'Round 1 complete. Rest. 30 seconds. Shoulders down, core braced.',
  show(bf.exercises.slice(1).map(sl => M.chainedLine(sl))));
const sky = ownBuilt.touch_the_sky.standard;
const skyBeats = M.countBeats(sky.exercises[0], { next: sky.exercises[0] });
check('72 TOUCH THE SKY: 45 counted reps, each lift called, 2:08 at the count', skyBeats.length === 45 && skyBeats.reduce((n, b) => n + b.ms, 0) === 128000
  && eq(skyBeats.filter(b => /\. /.test(b.say)).map(b => b.say), ['5. Hang power cleans.', '5. Good mornings.', '5. Front squats.', '5. Strict presses.', '5. Front squats.', '5. Good mornings.', '5. Hang power cleans.', '5. Deadlifts.'])
  && skyBeats[44].say === '5' && skyBeats[0].ms === 3000 + 2500 && M.countBeats(ownBuilt.touch_the_sky.beginner.exercises[0]).length === 27
  && M.restScript({ restSec: 120, roundEnd: true, completedRound: 1, format: 'forTime', tips: sky.tips, lead: M.leadLine(sky.exercises[0], ctxFor(sky, 2, 0)), short: M.shortRestLine(sky.exercises[0]) }).opener === 'Round 1 complete. Rest. 2 minutes. Pick a load your press can handle for every rep.'
  && M.restOpener({ restSec: 60, roundEnd: true, completedRound: 1, format: 'forTime' }) === 'Round 1 complete. Rest. 60 seconds.' && M.restOpener({ restSec: 150, roundEnd: false, format: 'forTime' }) === 'Rest. 150 seconds.',
  show(skyBeats.filter(b => /\. /.test(b.say)).map(b => b.say)));
check('72 TOUCH THE SKY: the card reads down and back', eq(doses(sky), ['2 × 5', '2 × 5', '2 × 5', '2 × 5', '5']) && eq(doses(ownBuilt.touch_the_sky.beginner), ['2 × 3', '2 × 3', '2 × 3', '2 × 3', '3'])
  && S.soloRounds(sky) === 3 && S.repsPerRound(sky) === 45 && S.repsThrough(sky, 2) === 90 && sky.scoreLine === 'ROUNDS WITH THE BAR NEVER DOWN · THE TIME IS FOR THE RECORD'
  && LEVELS.every(lv => ownBuilt.touch_the_sky[lv].scoreLine === sky.scoreLine) && sky.exercises[0].rest === 120, show(doses(sky)));
// The brief speaks the level's own reps: BEGINNER is 3 of each on TOUCH THE
// SKY and AMRAP 12 of 3 / 6 / 9 on OVERTIME 20 (a level's introSay); the
// other levels keep the mission's. The rest tip names no rep count.
const otBrief = (lv) => build('overtime_20', { level: lv }).introSay;
check('72 the GUIDED brief speaks each level\'s reps', ownBuilt.touch_the_sky.beginner.introSay === "Touch the sky. Three of each, down the lifts and back up. Don't put the bar down until the round is done."
  && ['standard', 'elite'].every(lv => ownBuilt.touch_the_sky[lv].introSay.startsWith('Touch the sky. Five of each,'))
  && otBrief('beginner') === 'Overtime twelve. Three rows, six push-ups, nine squats. As many rounds as you can.'
  && ['standard', 'elite'].every(lv => otBrief(lv) === 'Overtime twenty. Five pull-ups, ten push-ups, fifteen squats. As many rounds as you can.')
  && LEVELS.every(lv => ownBuilt.touch_the_sky[lv].tips.every(t => !/\b[35]\b/.test(t))) && ownBuilt.bar_fight.beginner.introSay === ownBuilt.bar_fight.elite.introSay,
  show([ownBuilt.touch_the_sky.beginner.introSay, otBrief('beginner')]));
const nc = ownBuilt.no_continues.standard;
const ncCtx = { round: 1, idx: 0, rounds: 1, slotsPerRound: 3, format: nc.format }; // the runner passes rounds: 1 (no 'Round 1.')
const ncBeats = M.countBeats(nc.exercises[0], { next: null });
check('72 NO CONTINUES: the first lead, the count, every switch', M.leadLine(nc.exercises[0], ncCtx) === '3 swings, 3 rows, 3 high pulls, 3 presses. Both hands. Ready? On my count.'
  && eq(ncBeats.map(b => b.say), ['1', '2', '3. Rows.', '1', '2', '3. High pulls.', '1', '2', '3. Presses.', '1', '2', '3']) && ncBeats[0].ms === 2000 + 1750
  && eq(nc.exercises.map(M.switchLine), ['Switch: both hands.', 'Switch: left arm.', 'Switch: right arm.']) && nc.exercises.every(sl => sl.rest === 0)
  && M.countBeats(ownBuilt.no_continues.elite.exercises[1]).length === 20 && M.countBeats(ownBuilt.no_continues.beginner.exercises[2]).some(b => b.say === '3. High pulls.')
  && eq(L.cardRows(nc).map(r => r.name), ['Two-Hand Swings', 'Two-Hand Rows', 'Two-Hand High Pulls', 'Two-Hand Presses', 'One-Arm Swings', 'One-Arm Rows', 'Kettlebell Snatches', 'One-Arm Presses']),
  show(ncBeats.map(b => b.say)));
// The same timing invariants as test 37, on the owner's three.
const ownInv = [];
OWN_IDS.forEach(id => LEVELS.forEach(lv => {
  const m = ownBuilt[id][lv];
  const ctx = (r, i) => ({ ...ctxFor(m, r, i), rounds: m.untilDown ? 1 : m.rounds });
  const L0 = M.leadLine(m.exercises[0], ctx(1, 0));
  const R = M.getReadySeconds(L0);
  const at = M.announceAt(R, L0);
  if (at === null || at - M.speechSeconds(L0) < 4 || at > R - 1) ownInv.push(`${id}/${lv} get ready`);
  m.exercises.forEach((slot, idx) => {
    const last = idx === m.exercises.length - 1;
    const next = m.exercises[last ? 0 : idx + 1];
    const lead = M.leadLine(next, ctx(last ? 2 : 1, last ? 0 : idx + 1));
    const sc = M.restScript({ restSec: slot.rest, roundEnd: last, completedRound: 1, format: m.format, tips: m.tips, lead, short: M.shortRestLine(next) });
    if (slot.rest >= 11 && !(sc.plan === 'long' && sc.leadAt - M.speechSeconds(sc.lead) >= 4 && slot.rest - M.speechSeconds(sc.opener) >= sc.leadAt)) ownInv.push(`${id}/${lv} s${idx} long`);
    if (sc.plan === 'short' && sc.countdown && slot.rest - M.speechSeconds(sc.short) < 3) ownInv.push(`${id}/${lv} s${idx} short`);
  });
}));
check('72 timing invariants on the owner\'s three', ownInv.length === 0, ownInv.join('; '));

// NO CONTINUES: until the bell is down. One clock to the 30:00 cap, + SET
// taps, and I PUT IT DOWN as a FINISH paid for the sets done.
check('73 NO CONTINUES: the flag, the cap clock, sets and blocks', S.isUntilDown(nc) && nc.format === 'maxSets' && L.FORMAT_LABEL.maxSets === 'MAX SETS'
  && OWN_IDS.filter(id => S.isUntilDown(ownBuilt[id].standard)).length === 1 && !S.isFixedClock(nc.format)
  && S.missionClockSec(nc) === 1800 && S.soloExpectedSec(nc) === 1800 && S.repsPerSet(nc) === 12 && S.repsPerSet(ownBuilt.no_continues.elite) === 20
  && eq([0, 1, 2, 3, 7].map(n => S.setBlock(nc, n).sideSay), ['both hands', 'left arm', 'right arm', 'both hands', 'left arm'])
  && eq(S.prefillScore(nc, { roundTaps: 9 }), { sets: 9, reps: 0 }) && S.repsThrough(nc, 3) === 36 && S.soloRounds(nc) === 90
  && S.formatScore({ kind: 'setsReps', sets: 9, reps: 4, timeSec: 372, value: 112 }) === '9 + 4' && S.soloFloorSec(nc) === 11 && S.soloSetFloorSec(ownBuilt.no_continues.elite) === 18);
// The guided count can never run out of rounds before the cap: the cap ends it.
const cycleSec = (m) => m.exercises.reduce((n, sl) => n + M.countBeats(sl).reduce((t, b) => t + b.ms, 0) / 1000, 0);
check('73 NO CONTINUES: the 30:00 cap always comes before the last round', LEVELS.every(lv => cycleSec(ownBuilt.no_continues[lv]) * ownBuilt.no_continues[lv].rounds > 1800 && ownBuilt.no_continues[lv].capSec === 1800),
  LEVELS.map(lv => cycleSec(ownBuilt.no_continues[lv])).join(' '));
const downScore = (sets, reps = 0, timeSec = 0, capped = false) => ({ kind: 'setsReps', sets, reps, timeSec, value: sets * 12 + reps, ...(capped ? { capped: true } : {}) });
const ncSettle = (o) => S.settleSoloXp({ mode: 'solo', mission: nc, format: nc.format, completed: false, stopped: false, capped: false, ...o });
const nPut = ncSettle({ completed: true, score: downScore(10, 4, 300), elapsedSec: 300, totalSlots: 10 });
const nFast = ncSettle({ completed: true, score: downScore(10, 0, 30), elapsedSec: 30 });
const nZero = ncSettle({ completed: true, score: downScore(0, 5, 20), elapsedSec: 20 });
const nStop = ncSettle({ stopped: true, score: null, elapsedSec: 400 });
const nCap = ncSettle({ completed: true, capped: true, score: downScore(50, 0, 1800, true), elapsedSec: 1800 });
const nOver = ncSettle({ completed: true, score: downScore(500, 0, 1800), elapsedSec: 1800 });
// The XP is on the clocks' scale: each set is worth its standard time (27 s
// at STANDARD: 12 reps) at 10 a minute, never more than the run clock ran,
// + 30 for the finish. 10 sets in 5:00 pay 270 s of work (45) + 30.
check('74 NO CONTINUES SOLO: I PUT IT DOWN is a finish paid for the sets done', nPut.outcome === 'pass' && nPut.xp === 75 && nPut.message === null && nPut.credited === 10
  && S.downSetSec(nc) === 27 && S.downSetSec(ownBuilt.no_continues.elite) === 44
  && nFast.outcome === 'pass' && nFast.credited === 2 && nFast.xp === 35 && /2 of 10 sets/.test(nFast.message)
  && nZero.xp === 0 && nZero.outcome === 'none' && nZero.message === S.DOWN_NO_SET_MESSAGE
  && nStop.xp === 0 && nStop.outcome === 'none' && nStop.message === S.DOWN_STOP_MESSAGE
  && nCap.outcome === 'pass' && nCap.xp === 255 && nOver.credited === 90 && nOver.xp === S.fullRunXp(nc) && S.fullRunXp(nc) === 330,
  show([nPut, nFast, nZero, nStop, nCap, nOver].map(x => `${x.outcome}:${x.xp}`)));
// The cap ends it, GUIDED and SOLO alike: the run clock reaching 30:00 is a
// finish on the cap's time, and only an until-down mission reads it.
const capScore = S.downScore(nc, { sets: 50, reps: 3, end: 'cap', timeSec: 1801 });
const capSettle = ncSettle({ completed: true, capped: true, score: capScore, elapsedSec: 1800 });
check('74 NO CONTINUES: the 30:00 cap ends the run as a finish on the cap\'s time', !S.downCapReached(nc, 1799.9) && S.downCapReached(nc, 1800) && S.downCapReached(nc, 2400)
  && !S.downCapReached(built.one_bell_300.standard, 1800) && !S.downCapReached(soloBuilt.honor_rounds.standard, 99999)
  && eq(capScore, { kind: 'setsReps', sets: 50, reps: 3, timeSec: 1800, value: 603, capped: true })
  && capSettle.outcome === 'pass' && capSettle.xp === 255 && capSettle.message === null,
  show([capScore, capSettle]));
check('74 NO CONTINUES: I PUT IT DOWN keeps the time tapped; reps never make a whole set', eq(S.downScore(nc, { sets: 9, reps: 4, end: 'down', timeSec: 372.6 }), { kind: 'setsReps', sets: 9, reps: 4, timeSec: 372, value: 112 })
  && S.downScore(nc, { sets: 2, reps: 15, timeSec: 60 }).reps === 11 && S.downScore(ownBuilt.no_continues.elite, { sets: 1, reps: 30 }).reps === 19
  && S.formatScore(S.downScore(nc, { sets: 9, reps: 4, timeSec: 372 })) === '9 + 4' && S.downScore(nc, { sets: -3, reps: -1 }).value === 0);
// GUIDED settles an until-down run the way SOLO does. I PUT IT DOWN (or the
// cap) is the only end with a score; STOP then END is a quit that pays
// nothing and shows no rounds out of the hidden backstop, as in SOLO. A
// skipped block is no set and drops the finish bonus.
const gDown = (m, o) => S.settleGuidedXp({ mission: m, completed: true, untilDown: 'down', integrityResult: null, skipped: 0, ...o });
const gPut = gDown(nc, { exercisesCompleted: 10, totalExercises: 10, elapsedSec: 300, score: S.downScore(nc, { sets: 10, timeSec: 300 }) });
const gEnd = S.settleGuidedXp({ mission: nc, completed: false, exercisesCompleted: 4, totalExercises: 4, elapsedSec: 120, integrityResult: null });
const gEndElite = S.settleGuidedXp({ mission: ownBuilt.no_continues.elite, completed: false, exercisesCompleted: 3, totalExercises: 3, integrityResult: null });
const gSkip = gDown(nc, { exercisesCompleted: 2, totalExercises: 4, skipped: 2, elapsedSec: 60, score: S.downScore(nc, { sets: 2, timeSec: 60, skipped: 2 }) });
const gCapDown = gDown(nc, { untilDown: 'cap', exercisesCompleted: 50, totalExercises: 50, elapsedSec: 1800, score: capScore });
check('74 NO CONTINUES GUIDED pays the same as SOLO; END pays nothing; a skip drops the bonus', gPut.xp === nPut.xp && gPut.outcome === 'pass' && gPut.verdict.preset.eyebrow === 'SESSION COMPLETE'
  && gEnd.xp === 0 && gEnd.outcome === 'none' && gEnd.verdict.response === S.DOWN_STOP_MESSAGE && gEnd.verdict.preset.eyebrow === 'MISSION FAILED'
  && gEndElite.xp === 0 && gCapDown.xp === capSettle.xp
  && gSkip.xp === S.downXp(nc, 2, { elapsedSec: 60, bonus: false }) && gSkip.xp === 9 && gSkip.outcome === 'partial' && S.downScore(nc, { sets: 2, skipped: 2 }).skipped === 2 && !('skipped' in S.downScore(nc, { sets: 2 }))
  && S.downXp(nc, 0) === 0 && S.downXp(nc, 1) === 35 && S.downXp(nc, 10, { elapsedSec: 60 }) === 40
  && O.resolveOutcome({ completed: 9, total: 9, difficulty: 'Hard', integrityResult: null }).outcome === 'pass', show([gPut, gEnd, gSkip, gCapDown].map(x => `${x.outcome}:${x.xp}`)));
// I PUT IT DOWN (I'M DONE) before any set is done: the runner ends it with
// no score but flags the end, so the line says to finish one, not to tap the
// button just tapped. A plain STOP / END still says what saves the sets.
const gZero = (m) => S.settleGuidedXp({ mission: m, completed: false, untilDown: 'down', exercisesCompleted: 0, totalExercises: 0, elapsedSec: 6, integrityResult: null });
check('74 GUIDED I PUT IT DOWN with no set: finish one to earn XP', gZero(nc).verdict.response === 'Finish one set to earn XP.' && gZero(nc).xp === 0 && gZero(nc).outcome === 'none'
  && gZero(build('upper_lower_dips', { level: 'standard' })).verdict.response === 'Finish one round to earn XP.'
  && S.settleGuidedXp({ mission: build('upper_lower_dips', { level: 'standard' }), completed: false, exercisesCompleted: 0, totalExercises: 0, integrityResult: null }).verdict.response === "Ended with no score. I'M DONE saves your rounds."
  && gEnd.verdict.response === S.DOWN_STOP_MESSAGE, show([gZero(nc).verdict.response, gZero(build('upper_lower_dips', { level: 'standard' })).verdict.response]));
// A phone left running never counts to the cap: GUIDED holds the count and
// asks STILL GOING? every elite mark of sets (rounds).
check('74 the GUIDED check-in: every elite mark, until-down only', S.downCheckEvery(nc) === 12 && S.downCheckEvery(ownBuilt.no_continues.beginner) === 15 && S.downCheckEvery(ownBuilt.no_continues.elite) === 9
  && S.downCheckEvery(built.room_12.standard) === 0 && S.downCheckEvery(ownBuilt.touch_the_sky.standard) === 0);
// GUIDED: the integrity session is judged on the cycles the run actually ran.
// The cycle the bell came down in counts when a block of it finished, and is
// dropped when none did. Every other session is unchanged (endRunHere is
// only called by the until-down runner).
let clk = 1_800_000_000_000;
const realNow2 = Date.now;
Date.now = () => clk;
const ncRules = S.qmIntegrityRules(nc);
const cycles = (n, partSec, keep) => {
  const sess = new I.IntegritySession('quickMission', S.qmTotalUnits(nc), ncRules);
  for (let u = 0; u < n; u += 1) { sess.startUnit('rounds'); clk += 82_000; sess.completeUnit(); }
  sess.startUnit('rounds'); clk += partSec * 1000;
  sess.endRunHere(keep);
  return sess.finalize();
};
const ir3 = cycles(3, 30, true);
const ir2 = cycles(2, 3, false);
Date.now = realNow2;
// A run resumed mid-cycle that ends before the next cycle opened a unit ran
// none on that mount: complete, not 'INCOMPLETE · 0 of 1'.
Date.now = () => clk;
const resumed = new I.IntegritySession('quickMission', S.qmTotalUnits(nc, { round: 2 }), ncRules);
clk += 40_000;
resumed.endRunHere(false);
const irResumed = resumed.finalize();
Date.now = realNow2;
check('74 GUIDED until down, resumed: ending before a unit opened is complete', irResumed.validityStatus === 'complete' && irResumed.awardXp && irResumed.totalRequiredUnits === 0
  && O.resolveOutcome({ completed: 6, total: 6, difficulty: 'Hard', integrityResult: irResumed }).outcome === 'pass', show([irResumed.validityStatus, irResumed.totalRequiredUnits]));
check('74 NO CONTINUES GUIDED: a finished run whatever cycle it ended in', ir3.isFullyValid && ir3.totalRequiredUnits === 4 && ir3.validityStatus === 'complete' && ir3.awardXp
  && ir2.isFullyValid && ir2.totalRequiredUnits === 2 && O.resolveOutcome({ completed: 7, total: 7, difficulty: 'Hard', integrityResult: ir3 }).outcome === 'pass'
  && S.qmMaxValidSeconds(nc) === 600, show([ir3.validityStatus, ir3.totalRequiredUnits, ir2.validityStatus, ir2.totalRequiredUnits]));

// ── XP by time (fixed clocks) ───────────────────────────────────────────────
// One rule, GUIDED and SOLO: 15 a slot, or on a clock about 10 a minute
// worked when that is more, + 30 for a finish with nothing skipped. Rests
// are not work. A for-time finish pays its standard time (at most the cap)
// at the same 10 a minute when that is more than its slots. An until-down
// run pays its sets on the same scale, so at most 30 minutes' worth. A clock
// or a for-time run never pays less than the slot figure, and a generated
// mission or a classic never reaches the minute rule.
reset();
const Q = await import('../components/training-mode/fit-mode/quickMissionGenerator.js');
const clockBuilt = ALL_IDS.flatMap(id => LEVELS.map(lv => ({ id, lv, m: build(id, { level: lv }) })));
const xpRuleBad = clockBuilt.filter(({ m }) => {
  const bySlots = 15 * S.totalSlots(m) + 30;
  if (S.isUntilDown(m)) return S.fullRunXp(m) !== Math.round(Math.min(m.capSec, S.totalSlots(m) * S.downSetSec(m)) / 6) + 30 || S.paysByTime(m) || S.paysOnFinish(m);
  const byTime = S.paysByTime(m) ? Math.round(S.workSecOf(m) / 6) + 30 : S.paysOnFinish(m) ? Math.round(S.forTimePaySec(m) / 6) + 30 : 0;
  const want = Math.max(bySlots, byTime);
  return S.fullRunXp(m) !== want || S.fullRunXp(m) < bySlots || S.paysByTime(m) !== S.isFixedClock(m.format) || S.paysOnFinish(m) !== (m.format === 'forTime');
}).map(({ id, lv }) => `${id}/${lv}`);
const namedM = N.buildNamedMission('murph');
const genM = Q.generateQuickMission({ duration: 20, difficulty: 'Normal' });
check('75 XP by time: max(15 a slot, 10 a minute worked) + 30, never less than the slots; until down on the same scale', xpRuleBad.length === 0
  && S.fullRunXp(ownBuilt.touch_the_sky.standard) === 140 && S.forTimePaySec(ownBuilt.touch_the_sky.standard) === 660 && S.fullRunXp(built.one_bell_300.standard) === 480
  && S.fullRunXp(soloBuilt.carry_on_15.standard) === 180 && S.fullRunXp(built.room_12.standard) === 150 && S.fullRunXp(built.five_round_bout.standard) === 180
  && S.fullRunXp(built.turbo_button.standard) === 270 && S.fullRunXp(built.iron_clock_16.standard) === 270
  && S.workSecOf(built.five_round_bout.standard) === 900 && S.workSecOf(built.five_round_bout.standard, 900) === 720 && S.workSecOf(soloBuilt.carry_on_15.standard, 600) === 600,
  xpRuleBad.join(', '));
check('75 generated missions and the classics never pay by time', !S.paysByTime(namedM) && !S.paysByTime(genM) && !S.paysByTime({ ...built.room_12.standard, v2: false })
  && !S.paysOnFinish(namedM) && !S.paysOnFinish({ ...built.one_bell_300.standard, v2: false })
  && S.missionXp(namedM, { slots: 10, workedSec: 3000, full: true }) === 180 && US.quickMissionXp(10, 10, true) === 180);
const co = soloBuilt.carry_on_15.standard;
const coSettle = (o) => settle(co, o);
const coPass = coSettle({ completed: true, elapsedSec: 900 });
const co95 = coSettle({ stopped: true, elapsedSec: 855 });
const co10 = coSettle({ stopped: true, elapsedSec: 600 });
const coEarly = coSettle({ stopped: true, elapsedSec: 200 });
const frb = settle(built.five_round_bout.standard, { stopped: true, elapsedSec: 900 });
check('75 SOLO: CARRY-ON 15 pays 180; 10 of 15 min stopped pays 100; the floors still hold', coPass.outcome === 'pass' && coPass.xp === 180 && co95.outcome === 'pass' && co95.xp === 180
  && co10.outcome === 'partial' && co10.xp === 100 && coEarly.outcome === 'none' && coEarly.xp === 0 && coEarly.message === S.EARLY_MESSAGE
  && frb.outcome === 'partial' && frb.xp === 120, show([coPass, co95, co10, coEarly, frb].map(x => `${x.outcome}:${x.xp}`)));
const r12 = built.room_12.standard;
const gs = (m, o) => S.settleGuidedXp({ mission: m, completed: false, exercisesCompleted: 0, totalExercises: S.totalSlots(m), integrityResult: null, ...o });
const gFull = gs(r12, { completed: true, exercisesCompleted: 1, workedSec: 720 });
const gFive = gs(r12, { workedSec: 300 });
const gEleven = gs(r12, { workedSec: 660 });
const gCheat = gs(r12, { completed: true, exercisesCompleted: 1, workedSec: 720, integrityResult: { awardXp: false, validityStatus: 'tooFast', reason: 'x' } });
const gOver = gs(r12, { completed: true, exercisesCompleted: 1, workedSec: 99999 });
check('75 GUIDED: ROOM 12 pays 150 for the 12 minutes; a stop pays the minutes it ran; anti-cheat still zeroes', gFull.xp === 150 && gFull.outcome === 'pass' && gFull.workedSec === 720
  && gFive.xp === 50 && gFive.outcome === 'partial' && gEleven.xp === 110 && gCheat.xp === 0 && gCheat.outcome === 'validation_failed' && gOver.xp === 150 && gOver.workedSec === 720,
  show([gFull, gFive, gEleven, gCheat, gOver].map(x => `${x.outcome}:${x.xp}`)));
// A stopped run is never SESSION COMPLETE, however far it got: ROOM 12 ENDed
// at 11:03, BEST OF 3 at 92% and a slot run one slot short all read SESSION
// STOPPED, as SOLO calls a stop. The XP is unchanged.
const b3 = built.best_of_3.standard;
const g1103 = gs(r12, { workedSec: 662 });
const gB3 = gs(b3, { workedSec: Math.floor(0.92 * S.workSecOf(b3)) });
const gSlot = gs(built.one_bell_300.standard, { exercisesCompleted: S.totalSlots(built.one_bell_300.standard) - 1 });
check('75 GUIDED: a stopped run is never a pass', [g1103, gB3, gSlot].every(g => g.outcome === 'partial' && g.verdict.preset.eyebrow === 'SESSION STOPPED' && /^Ended early/.test(g.verdict.response))
  && g1103.xp === 110 && gB3.xp === S.missionXp(b3, { workedSec: Math.floor(0.92 * S.workSecOf(b3)) }) && gSlot.xp === 15 * (S.totalSlots(built.one_bell_300.standard) - 1),
  show([g1103, gB3, gSlot].map(x => `${x.outcome}:${x.xp}`)));
// A for-time finish pays the same GUIDED and SOLO (TOUCH THE SKY: 110 + 30).
const forTimeSame = clockBuilt.filter(({ m }) => S.paysOnFinish(m)).filter(({ m }) => {
  const g = gs(m, { completed: true, exercisesCompleted: S.totalSlots(m) });
  const so = settle(m, { completed: true, elapsedSec: S.soloExpectedSec(m) });
  return !(g.xp === so.xp && so.xp === S.fullRunXp(m) && g.outcome === 'pass');
}).map(({ id, lv }) => `${id}/${lv}`);
check('75 a for-time finish pays the same in GUIDED and SOLO', forTimeSame.length === 0, forTimeSame.join(', '));
const sameRule = clockBuilt.filter(({ m }) => S.paysByTime(m)).filter(({ m }) => {
  const g = gs(m, { completed: true, exercisesCompleted: S.totalSlots(m), workedSec: S.workSecOf(m) });
  const so = settle(m, { completed: true, elapsedSec: S.missionClockSec(m) });
  return !(g.xp === so.xp && so.xp === S.fullRunXp(m) && g.outcome === 'pass');
}).map(({ id, lv }) => `${id}/${lv}`);
check('75 the same rule in GUIDED and SOLO: a full run on every clock pays the same', sameRule.length === 0, sameRule.join(', '));
const ob = built.one_bell_300.standard;
check('75 GUIDED off the clock: slots as before (ONE-BELL); an until-down result without its end pays nothing', gs(ob, { completed: true, exercisesCompleted: S.totalSlots(ob) }).xp === US.quickMissionXp(S.totalSlots(ob), S.totalSlots(ob), true)
  && gs(ob, { exercisesCompleted: 3 }).xp === 45 && gs(ownBuilt.no_continues.standard, { completed: true, exercisesCompleted: 7, totalExercises: 7 }).xp === 0
  && gs(ob, { completed: true, exercisesCompleted: 3, workedSec: 5000 }).xp === 45);

// ── the round timer (SOLO splits) ───────────────────────────────────────────
// A ROUND tap is a split ({ at: ms, block }); the rounds are each one's own
// time. AMRAPs, for-time missions and until-down runs have it; an EMOM or an
// interval clock does not (its rounds are the clock's).
const tapRounds = S.roundSplits(co, [{ at: 120000 }, { at: 360400 }, { at: 840999 }]);
check('76 round splits: each round\'s time, the clock at the tap', eq(tapRounds, [{ n: 1, atSec: 120, lapSec: 120, block: 0 }, { n: 2, atSec: 360, lapSec: 240, block: 0 }, { n: 3, atSec: 840, lapSec: 480, block: 0 }])
  && S.splitsLine(tapRounds) === 'R1 2:00 · R2 4:00 · R3 8:00' && S.splitsLine(tapRounds, { last: 2 }) === 'R2 4:00 · R3 8:00'
  && S.splitsLine(S.roundSplits(ownBuilt.no_continues.standard, [{ at: 21000 }]), { tag: 'S' }) === 'S1 0:21'
  && eq(S.roundSplits(co, [{ at: -5 }, null, { at: 'x' }, { at: 5000 }]), [{ n: 1, atSec: 5, lapSec: 5, block: 0 }]) && eq(S.roundSplits(co, null), []), show(tapRounds));
// FIVE ROUND BOUT: block 2's work starts at 4:00 (3:00 of work, 1:00 of rest), so its first round is timed from there.
const frbRounds = S.roundSplits(built.five_round_bout.standard, [{ at: 50000, block: 0 }, { at: 100000, block: 0 }, { at: 290000, block: 1 }]);
check('76 a multi-block AMRAP times each block from its own start', eq(frbRounds.map(r => [r.n, r.lapSec, r.block]), [[1, 50, 0], [2, 50, 0], [1, 50, 1]]), show(frbRounds));
const timerBad = clockBuilt.filter(({ m }) => S.hasRoundTimer(m) !== (m.format === 'amrap' || m.format === 'forTime' || S.isUntilDown(m))).map(({ id, lv }) => `${id}/${lv}`);
check('76 the ROUND button: AMRAPs, for time, until down; never an EMOM or interval clock', timerBad.length === 0 && S.hasRoundTimer(co) && S.hasRoundTimer(ob)
  && S.hasRoundTimer(ownBuilt.no_continues.standard) && !S.hasRoundTimer(built.iron_clock_16.standard) && !S.hasRoundTimer(built.turbo_button.standard), timerBad.join(', '));
reset();
US.addQuickMissionSoloSession({ xpEarned: 180, missionId: 'carry_on_15', format: 'amrap', score: { kind: 'roundsReps', rounds: 3, reps: 0, value: 120 }, elapsedSec: 900, pausedSec: 0, hiddenSec: 0,
  level: 'standard', scaled: false, swaps: [], completed: true, completedCount: 1, totalCount: 1, splits: tapRounds });
const soloRow = US.loadStats().sessions.at(-1);
US.addQuickMissionSoloSession({ xpEarned: 0, missionId: 'iron_clock_16', format: 'emom', score: null, elapsedSec: 10, completed: false, completedCount: 0, totalCount: 16, splits: null });
const emomRow = US.loadStats().sessions.at(-1);
// FINISH is the last ROUND tap: when every round but the last was tapped,
// FINISH closes the last split, so a 5-round run tapped 4 times has 5 that
// add up to the finish time. Fewer taps and nobody knows where the untapped
// rounds ended: the splits stay as tapped (0 taps, 0 splits; 1 tap of 3, 1).
// A run with every round tapped, an AMRAP and an until-down run are left as tapped.
const skyStd = ownBuilt.touch_the_sky.standard;
const honor = soloBuilt.honor_rounds.standard;
const honorTaps = [100000, 220000, 345000, 470000].map(at => ({ at, block: 0 }));
const honorClosed = S.roundSplits(honor, S.closeSplits(honor, honorTaps, 600));
check('76 FINISH closes the last round on a for-time mission, and only the last', S.soloRounds(honor) === 5
  && eq(honorClosed.map(r => r.lapSec), [100, 120, 125, 125, 130]) && honorClosed.reduce((n, r) => n + r.lapSec, 0) === 600
  && S.closeSplits(honor, [], 600).length === 0 && S.closeSplits(honor, [{ at: 100000, block: 0 }], 600).length === 1 && S.closeSplits(honor, honorTaps.slice(0, 3), 600).length === 3
  && S.closeSplits(skyStd, [], 30).length === 0 && S.closeSplits(skyStd, [{ at: 130000, block: 0 }], 630).length === 1
  && S.closeSplits(skyStd, [{ at: 130000, block: 0 }, { at: 380000, block: 0 }], 630).length === 3
  && S.closeSplits(skyStd, [{ at: 1, block: 0 }, { at: 2, block: 0 }, { at: 3, block: 0 }], 660).length === 3
  && S.closeSplits(co, [{ at: 1000, block: 0 }], 900).length === 1 && S.closeSplits(ownBuilt.no_continues.standard, [], 300).length === 0
  && S.closeSplits(skyStd, [{ at: 1000, block: 0 }, { at: 500500, block: 0 }], 500)[2].at === 500500, show(honorClosed));
// TOUCH THE SKY's timed 2:00 rest is not in the next round: three 130 s
// rounds tapped at 2:10 and 6:20 with FINISH at 10:30 read 2:10 each (the
// rest used to land in rounds 2 and 3: 2:10 / 4:10 / 4:10). A mission with
// no timed rest is timed tap to tap, as before.
const skyLaps = S.roundSplits(skyStd, S.closeSplits(skyStd, [{ at: 130000, block: 0 }, { at: 380000, block: 0 }], 630));
check('76 a timed rest is not in the next round\'s time', eq(skyLaps.map(r => [r.n, r.atSec, r.lapSec]), [[1, 130, 130], [2, 380, 130], [3, 630, 130]])
  && eq(S.roundSplits(skyStd, [{ at: 130000 }, { at: 200000 }]).map(r => r.lapSec), [130, 0])
  && eq(S.roundSplits(honor, honorTaps).map(r => r.lapSec), [100, 120, 125, 125]), show(skyLaps));
// TOUCH THE SKY's 2:00 rest is timed after each ROUND tap in SOLO; no other
// mission has a rest that long between rounds, so none is timed.
const restTimed = clockBuilt.filter(({ m }) => Array.from({ length: S.soloRounds(m) }, (_, k) => S.roundRestSec(m, k + 1)).some(v => v > 0)).map(({ id, lv }) => `${id}/${lv}`);
check('76 SOLO times TOUCH THE SKY\'s 2:00 rests, and only those', eq(restTimed, ['touch_the_sky/beginner', 'touch_the_sky/standard', 'touch_the_sky/elite']) && S.roundRestSec(skyStd, 1) === 120 && S.roundRestSec(skyStd, 2) === 120 && S.roundRestSec(skyStd, 0) === 0, restTimed.join(', '));
// Rounds held, not a race: the score is the rounds with the bar never down
// (and the reps into the next at the cap); the time is kept for the record.
check('76 TOUCH THE SKY scores rounds held', S.formatScore({ kind: 'roundsHeld', held: 3, of: 3, reps: 0, timeSec: 640 }) === '3/3'
  && S.formatScore({ kind: 'roundsHeld', held: 1, of: 3, reps: 12, timeSec: 1200, capped: true }) === '1/3 + 12' && S.prefillScore(skyStd) === null
  && settle(skyStd, { completed: true, elapsedSec: 640, score: { kind: 'roundsHeld', held: 2, of: 3, reps: 0, timeSec: 640, value: 90 } }).xp === 140
  && settle(skyStd, { completed: true, elapsedSec: 200 }).outcome === 'too_fast' && settle(skyStd, { stopped: true, elapsedSec: 400 }).xp === Math.round(45 * 400 / 660));
check('76 the splits are saved with the session', soloRow.mode === 'solo' && soloRow.xpEarned === 180 && eq(soloRow.splits, tapRounds) && soloRow.score.rounds === 3 && soloRow.elapsedSec === 900
  && !('splits' in emomRow) && emomRow.mode === 'solo', show(soloRow));
reset();

// ── UPPER LOWER DIPS (30) ───────────────────────────────────────────────────
// The owner's own, NO GEAR: 8 dips + 16 squats a round, until one can't be
// finished, on the until-down engine counting ROUNDS.
const uldBuilt = Object.fromEntries(LEVELS.map(lv => [lv, build('upper_lower_dips', { level: lv })]));
const uld = uldBuilt.standard;
const uldDef = L.missionDefById('upper_lower_dips');
const uldBad = [];
LEVELS.forEach(lv => {
  const m = uldBuilt[lv];
  const card = L.missionCardModel(m);
  const its = items(m);
  if (!m || m.guided !== true || card.soloOnly || !card.guidedHelp || !m.introSay || m.origin !== 'Coach TM original' || m.knownAs !== '') uldBad.push(`${lv} def`);
  if (!S.isUntilDown(m) || m.downUnit !== 'round' || m.format !== 'maxRounds' || m.capSec !== 1800 || m.rounds !== 60 || m.scoreRule.kind !== 'setsReps') uldBad.push(`${lv} engine`);
  if (m.exercises.length !== 1 || !eq(m.exercises[0].list.map(st => st.reps), [8, 16]) || its.some(it => M.moveById(it.moveId).gear !== 'none') || m.loadout !== 'none') uldBad.push(`${lv} round`);
  if (!/90°/.test(m.safety) || card.safety !== m.safety || !/BENCH, A STURDY CHAIR OR PARALLEL BARS/.test(card.loadoutLine) || !/^Warm up \d/.test(card.note) || !eq(m.themes, ['century'])) uldBad.push(`${lv} card`);
  if (!eq(JSON.parse(JSON.stringify(m)), m) || its.some(it => typeof it.cadenceMs !== 'number')) uldBad.push(`${lv} shape`);
  const dipSheet = L.swapOptions(m, 'dip');
  if (dipSheet[0]?.id !== 'incline-push-up' || dipSheet[0]?.stop !== 'Shoulder pinch?') uldBad.push(`${lv} stop rule`);
  if ([...L.reachableMoves(m, 'squat').keys()].some(id => ['burpee', 'sprawl', 'squat-thrust'].includes(id))) uldBad.push(`${lv} squat swaps`);
});
check('77 UPPER LOWER DIPS builds at every level: GUIDED and SOLO, NO GEAR, until a round can\'t be finished', uldBad.length === 0
  && eq(LEVELS.map(lv => items(uldBuilt[lv]).map(it => it.moveId)), [['bench-dip-bent', 'air-squat'], ['bench-dip', 'air-squat'], ['parallel-bar-dip', 'air-squat']])
  && L.FORMAT_LABEL.maxRounds === 'MAX ROUNDS' && L.shelfEntryLine(L.shelfEntries().find(e => e.id === 'upper_lower_dips')) === '~7 MIN · NO GEAR · MAX ROUNDS'
  && ['bench-dip-bent', 'bench-dip', 'parallel-bar-dip'].every(id => M.moveById(id).cues.some(c => c.includes('90°')) && M.moveById(id).alts.some(a => a.id === 'incline-push-up' && a.stop === 'Shoulder pinch?')),
  uldBad.join('; '));
// A run to failure never ends on landings: no level squats with a jump, and
// no swap reaches one (the until-down rule), though the same jump squats stay
// a swap on a mission that is not until down.
const uldJumps = LEVELS.flatMap(lv => L.cardRows(uldBuilt[lv]).flatMap(r => [...L.reachableMoves(uldBuilt[lv], r.swapKey).keys()].filter(k => M.moveById(k).jumps).map(k => `${lv} ${k}`)));
check('77 UPPER LOWER DIPS: no jump at any level, the dip safety in the voice and the cues', uldJumps.length === 0 && !L.altAllowed(uldBuilt.elite, 'squat', { id: 'jump-squat' })
  && L.isSwapAllowed(built.five_round_bout.standard, 'squat', 'jump-squat') && !/vest|jump/i.test(uldDef.scale) && uldDef.scale.includes('ELITE: parallel-bar dips.')
  && uldDef.introSay.includes('Stop every dip at ninety degrees.') && ['bench-dip-bent', 'bench-dip'].every(id => cueHas(id, 'Shoulders down and back, chest up.'))
  && cueHas('parallel-bar-dip', 'A dip station or parallel bars only. Never between two chairs.') && uldBuilt.elite.levelDetail === '8 bar dips · 16 squats', uldJumps.join(', '));
check('77 its words: ROUNDS and I\'M DONE; NO CONTINUES keeps SETS and I PUT IT DOWN', S.downCopy(uld).done === "I'M DONE" && S.downCopy(uld).ONE === 'ROUND' && S.downCount(uld, 1) === '1 round' && S.downCount(uld, 6) === '6 rounds'
  && S.downCopy(ownBuilt.no_continues.standard).done === 'I PUT IT DOWN' && S.downCopy(ownBuilt.no_continues.standard).stop === S.DOWN_STOP_MESSAGE && S.downCopy(ownBuilt.no_continues.standard).noScore === S.DOWN_NO_SET_MESSAGE
  && eq(S.paceTargets(uld).map(p => p.text), ['12+ rounds', '8 rounds', '5 rounds']) && S.formatScore(S.downScore(uld, { sets: 6, reps: 10, timeSec: 400 })) === '6 + 10'
  && S.repsPerSet(uld) === 24 && S.soloRounds(uld) === 60 && S.soloFloorSec(uld) === 19 && eq(S.prefillScore(uld, { roundTaps: 2 }), { sets: 2, reps: 0 }));
const uldSettle = (o) => S.settleSoloXp({ mode: 'solo', mission: uld, format: uld.format, completed: false, stopped: false, capped: false, ...o });
const uDone = uldSettle({ completed: true, score: S.downScore(uld, { sets: 6, reps: 4, timeSec: 400 }), elapsedSec: 400 });
const uFast = uldSettle({ completed: true, score: S.downScore(uld, { sets: 2, timeSec: 20 }), elapsedSec: 20 });
const uZero = uldSettle({ completed: true, score: S.downScore(uld, { sets: 0, reps: 9, timeSec: 30 }), elapsedSec: 30 });
const uStop = uldSettle({ stopped: true, score: null, elapsedSec: 300 });
const uCap = uldSettle({ completed: true, capped: true, score: S.downScore(uld, { sets: 25, end: 'cap' }), elapsedSec: 1800 });
// A round is worth its standard time (50 s) at 10 a minute, never more than the run clock ran.
const gUldDone = S.settleGuidedXp({ mission: uld, completed: true, untilDown: 'down', exercisesCompleted: 6, totalExercises: 6, elapsedSec: 400, score: S.downScore(uld, { sets: 6, reps: 4, timeSec: 400 }), integrityResult: null });
const gUldEnd = S.settleGuidedXp({ mission: uld, completed: false, exercisesCompleted: 4, totalExercises: 4, elapsedSec: 240, integrityResult: null });
check('77 the until-failure end: I\'M DONE finishes the run, paid by the rounds\' time + 30; STOP and END save nothing', uDone.outcome === 'pass' && uDone.xp === 80 && uDone.message === null
  && S.downSetSec(uld) === 50 && uFast.credited === 1 && uFast.xp === 33 && uFast.message === 'Faster than elite pace, so 1 of 2 rounds count.'
  && uZero.xp === 0 && uZero.message === 'Finish one round to earn XP.' && uStop.xp === 0 && uStop.message === "Ended with no score. I'M DONE saves your rounds."
  && uCap.outcome === 'pass' && uCap.xp === 238 && S.downCapReached(uld, 1800) && !S.downCapReached(uld, 1799)
  && gUldDone.xp === uDone.xp && gUldEnd.xp === 0 && gUldEnd.verdict.response === "Ended with no score. I'M DONE saves your rounds.",
  show([uDone, uFast, uZero, uStop, uCap, gUldDone, gUldEnd].map(x => `${x.outcome}:${x.xp}:${x.message ?? x.verdict?.response}`)));
const uldCtx = (m) => ({ round: 1, idx: 0, rounds: m.rounds, slotsPerRound: 1, format: m.format });
const uldBeats = M.countBeats(uld.exercises[0]);
check('77 GUIDED counts the dips and squats and calls each round; the cap comes before the last round', M.leadLine(uld.exercises[0], uldCtx(uld)) === 'Round 1. 8 bench dips, 16 air squats. Ready? On my count.'
  && uldBeats.length === 24 && uldBeats[7].say === '8. Air squats.' && uldBeats[23].say === '16' && M.roundLine(4) === 'Round 4.'
  && LEVELS.every(lv => cycleSec(uldBuilt[lv]) * uldBuilt[lv].rounds > 1800) && S.qmTotalUnits(uld) === 60 && S.missionClockSec(uld) === 1800 && S.soloTimeline(uld).length === 0,
  LEVELS.map(lv => cycleSec(uldBuilt[lv])).join(' '));
const uldPace = LEVELS.every(lv => { const p = uldBuilt[lv].pace; return p.elite > p.standard && p.standard > p.beginner && p.beginner > 0; })
  && TIERS.every(t => uldBuilt.elite.pace[t] <= uldBuilt.standard.pace[t] && uldBuilt.standard.pace[t] <= uldBuilt.beginner.pace[t]);
check('77 pace ordered in every level and across levels; a coach estimate', uldPace && /^Coach estimate/.test(uld.paceBasis) && uldDef.defaultLevel === 'standard');

// ── OVERTIME 20 (31) ────────────────────────────────────────────────────────
// The catalog's verified bodyweight benchmark, kept as published. Its known
// name is captions only (test 59 checks every string a viewer reads).
const otBuilt = Object.fromEntries(LEVELS.map(lv => [lv, build('overtime_20', { level: lv })]));
const ot = otBuilt.standard;
const otDef = L.missionDefById('overtime_20');
const otBad = [];
LEVELS.forEach(lv => {
  const m = otBuilt[lv];
  const card = L.missionCardModel(m);
  if (!m || m.guided !== true || card.soloOnly || m.guidedHelp !== L.GUIDED_HELP_AMRAP || !m.introSay || m.format !== 'amrap' || m.scoreRule.kind !== 'roundsReps' || m.rounds !== 1) otBad.push(`${lv} def`);
  if (m.loadout !== 'none' || !m.quiet || !m.hotel || m.gearBanner !== null || m.scaled !== false || 'origin' in m || S.isUntilDown(m)) otBad.push(`${lv} shelf`);
  if (!eq(JSON.parse(JSON.stringify(m)), m) || !paceOk(m.format, m.pace) || !/^Warm up \d/.test(card.note)) otBad.push(`${lv} shape`);
  if (L.cardRows(m).some(r => [...L.reachableMoves(m, r.swapKey).keys()].some(id => M.moveById(id).jumps))) otBad.push(`${lv} a jump`);
  if (!L.cardRows(m).every(r => r.canSwap)) otBad.push(`${lv} swap`);
});
check('78 OVERTIME 20 builds at every level: GUIDED like the other AMRAPs, NO GEAR, quiet', otBad.length === 0 && otDef.knownAs === 'Cindy'
  && eq(LEVELS.map(lv => items(otBuilt[lv]).map(it => `${it.reps} ${it.moveId}`)), [['3 door-frame-row', '6 incline-push-up', '9 air-squat'], ['5 pull-up', '10 push-up', '15 air-squat'], ['5 pull-up', '10 push-up', '15 air-squat']])
  && eq(LEVELS.map(lv => otBuilt[lv].clockSec), [720, 1200, 1200]) && otBuilt.elite.load === '9/6 kg (20/14 lb) vest' && /VEST/.test(otBuilt.elite.loadoutLine),
  otBad.join('; '));
check('78 pace from the published guide: 24+ / 13 / 8 rounds for the 20 minutes', eq(S.paceTargets(ot).map(p => p.text), ['24+ rounds', '13 rounds', '8 rounds'])
  && ['8-12', '13-18', '19-23', '24+'].every(x => ot.paceBasis.includes(x)) && TIERS.every(t => otBuilt.elite.pace[t] <= ot.pace[t])
  && S.fullRunXp(ot) === 230 && S.fullRunXp(otBuilt.beginner) === 150 && S.fullRunXp(otBuilt.elite) === 230);
const otPull = L.swapOptions(ot, 'pull');
const otDoor = build('overtime_20', { level: 'standard', swaps: { pull: 'door-frame-row' } });
const doorElsewhere = ALL_IDS.filter(id => id !== 'overtime_20').flatMap(id => LEVELS.filter(lv => {
  const m = build(id, { level: lv });
  return L.cardRows(m).some(r => L.reachableMoves(m, r.swapKey).has('door-frame-row'));
}).map(lv => `${id}/${lv}`));
const extraLeak = ALL_IDS.filter(id => id !== 'overtime_20').flatMap(id => LEVELS.filter(lv => { const m = build(id, { level: lv }); return 'gearPlus' in m || 'altsPlus' in m; }).map(lv => `${id}/${lv}`));
const downLeak = ALL_IDS.filter(id => id !== 'upper_lower_dips').flatMap(id => LEVELS.filter(lv => 'downUnit' in build(id, { level: lv })).map(lv => `${id}/${lv}`));
// QUIET and HOTEL OK: no jump to a bar at any level, the strict-rounds note,
// and the door frame row's grip and fall-back cues.
const otJump = LEVELS.filter(lv => L.cardRows(otBuilt[lv]).some(r => L.reachableMoves(otBuilt[lv], r.swapKey).has('jumping-pull-up')));
check('78 OVERTIME 20: no jumping pull-ups, strict rounds run lower, a safe door frame row', otJump.length === 0 && !/jumping/i.test(otDef.scale) && otDef.scale.includes('Easier: ring rows and knee push-ups.')
  && ot.paceBasis.includes('The published bands allow kipping; strict rounds run lower.') && cueHas('door-frame-row', 'whole hand') && cueHas('door-frame-row', 'No vest on door frame rows.')
  && cueHas('door-frame-row', 'if a hand slips, you fall backward') && !cueHas('door-frame-row', 'Feet closer in'), otJump.join(', '));
check('78 the no-bar swap: door frame rows, on OVERTIME 20 only', otPull.some(o => o.id === 'door-frame-row' && o.label === 'NO GEAR' && o.gear === 'none')
  && !otPull.some(o => o.id === 'jumping-pull-up') && otPull.some(o => o.id === 'ring-row' && o.kind === 'easier') && otDoor.scaled && L.cardRows(otDoor)[0].name === 'Door Frame Rows' && L.cardRows(otDoor)[0].dose === '5'
  && L.swapOptions(otDoor, 'pull').some(o => o.id === 'pull-up') && L.swapOptions(ot, 'push-up').some(o => o.id === 'knee-push-up')
  && doorElsewhere.length === 0 && extraLeak.length === 0 && downLeak.length === 0 && M.moveById('door-frame-row').gear === 'none' && M.moveById('door-frame-row').cues.some(c => c.includes('Never pull on the door')),
  `${doorElsewhere.join(', ')} ${extraLeak.join(', ')} ${downLeak.join(', ')}`);
let clk3 = 1_900_000_000_000;
const realNow3 = Date.now;
Date.now = () => clk3;
const otSess = new I.IntegritySession('quickMission', S.qmTotalUnits(ot), S.qmIntegrityRules(ot));
otSess.startUnit('rounds'); clk3 += 1205_000; otSess.completeUnit();
const otIr = otSess.finalize();
Date.now = realNow3;
check('78 GUIDED runs today: one 20:00 AMRAP block inside the integrity limit, paid by the minute', S.qmMaxValidSeconds(ot) === 1865 && otIr.validityStatus === 'complete' && otIr.awardXp
  && ot.exercises.length === 1 && ot.exercises[0].mode === 'timed' && ot.exercises[0].work === 1200 && M.leadLine(ot.exercises[0], { round: 1, idx: 0, rounds: 1, slotsPerRound: 1, format: 'amrap' }) === 'AMRAP. 20 minutes. 5 pull-ups, 10 push-ups, 15 air squats.'
  && gs(ot, { completed: true, exercisesCompleted: 1, workedSec: 1200, integrityResult: otIr }).xp === 230, show(otIr.validityStatus));
const LATE_MOVES = M.MOVES.slice(152, 156); // 156-157 are MAX OUT's sit-up and floor press (test 80)
check('78 four new catalog entries: dips and door frame rows, NO GEAR, 2-4 alts, a count per level', eq(LATE_MOVES.map(mv => mv.id), ['bench-dip-bent', 'bench-dip', 'parallel-bar-dip', 'door-frame-row'])
  && LATE_MOVES.every(mv => mv.gear === 'none' && mv.alts.length >= 2 && mv.alts.length <= 4 && mv.cues.length >= 2 && mv.cues.every(c => c.length <= 140)
    && mv.cadence.elite <= mv.cadence.standard && mv.cadence.standard <= mv.cadence.beginner));

// ── prefs and tapes ─────────────────────────────────────────────────────────
reset();
check('51 prefs default', eq(L.loadShelfPrefs(), { loadout: 'all', theme: 'all', mode: 'guided', levels: {} }));
L.saveShelfPrefs({ loadout: 'bell', mode: 'solo', levels: { quota_300: 'elite' } });
L.saveShelfPrefs({ theme: 'striking', levels: { room_12: 'beginner' } });
check('51 prefs round-trip; levels merge per mission', eq(L.loadShelfPrefs(), { loadout: 'bell', theme: 'striking', mode: 'solo', levels: { quota_300: 'elite', room_12: 'beginner' } }));
store.set(L.SHELF_PREFS_KEY, '{not json');
check('51 corrupt prefs read as defaults', eq(L.loadShelfPrefs(), { loadout: 'all', theme: 'all', mode: 'guided', levels: {} }));
const boom = () => { throw new Error('blocked'); };
globalThis.localStorage = { getItem: boom, setItem: boom, removeItem: boom };
let threw = false;
let blocked = null;
try { blocked = [L.loadShelfPrefs(), L.saveShelfPrefs({ loadout: 'none' }), [...L.gearProfile()], build('turbo_button')]; } catch { threw = true; }
check('51 a throwing localStorage never throws', !threw && eq(blocked[0], { loadout: 'all', theme: 'all', mode: 'guided', levels: {} }) && blocked[1].loadout === 'none'
  && eq(blocked[2], ['none']) && blocked[3]?.id === 'turbo_button');
globalThis.localStorage = memStore;
reset();
check('52 Tape #03 is live as a Quick Mission, and the mission exists', T.TAPES.find(t => t.id === 'kb-01').live === 'Live · Quick Mission' && !!L.missionDefById('one_bell_300'));

// ── card model ──────────────────────────────────────────────────────────────
const card = L.missionCardModel(turboStd);
check('card model: tags, accent, rows, help', eq(card.tags, ['~9 MIN', 'NORMAL']) && card.accentTag === 'STRIKING' && card.rows.length === 4 && card.soloOnly === false
  && card.guidedHelp === 'The coach calls the wipers and sets the pace on every burst.' && card.banner === null);
const hitCard = L.missionCardModel(hit);
check('card model: 21-HIT is your-pace only', hitCard.soloOnly === true && hitCard.tags.includes('YOUR PACE ONLY') && hitCard.accentTag === null);
check('card model: SCALED tag after a swap', L.missionCardModel(quotaSb).tags.includes('SCALED') && L.cardRows(quotaSb)[0].undoable === true && L.cardRows(quotaSb)[0].swapped === true);
const opt = L.swapOptions(check20, 'shadowbox')[0];
check('swap option doses', opt?.id === 'row-cal' && opt.doseFrom === '40s' && opt.doseTo === '12 CAL' && opt.label === 'SIMILAR' && opt.gearLabel === 'ROWER' && opt.cues.length >= 2
  && L.swapOptions(hit, 'back-squat')[0].doseTo === '6 (3/leg)' && L.swapOptions(hit, 'back-squat')[0].doseFrom === '3');
check('levelsOf', eq(L.levelsOf(L.missionDefById('quota_300')).map(l => l.id), ['beginner', 'standard', 'elite']) && L.levelsOf(L.missionDefById('quota_300'))[2].label === 'ELITE');
check('unknown mission / level is null', build('nope') === null && build('fx_box', { level: 'elite' }) === null);
check('level change drops a swap that no longer applies', build('quota_300', { level: 'standard', swaps: { burpee: 'burpee-tuck-jump' } }).scaled === false
  && build('quota_300', { level: 'beginner', swaps: { burpee: 'burpee-tuck-jump' } }).scaled === true);

// A for-time run that hits its time cap is paid by the reps scored, never the
// full finish: starting it and letting the clock run out pays nothing.
{
  const of = S.repsPerRound(oneBell) * (oneBell.rounds || 1);
  const cap = (reps) => settle(oneBell, { completed: true, capped: true, elapsedSec: oneBell.capSec, score: { kind: 'time', capped: true, reps, value: reps } });
  const c0 = cap(0), cHalf = cap(Math.round(of / 2)), cFull = cap(of);
  check('cap: 0 reps at the cap pays 0 XP, not the finish', of > 0 && c0.xp === 0 && c0.outcome === 'none' && c0.message === S.EARLY_MESSAGE, show(c0));
  check('cap: half the reps is a partial below the finish, all of them still the pass',
    cHalf.outcome === 'partial' && cHalf.xp > 0 && cHalf.xp < cFull.xp && cFull.outcome === 'pass' && cFull.xp === settle(oneBell, { completed: true, elapsedSec: 1200 }).xp, show([cHalf, cFull]));
  check('cap: more reps never pay less', [0, 0.25, 0.5, 0.75, 1].map(f => cap(Math.round(of * f)).xp).every((x, i, a) => i === 0 || x >= a[i - 1]));
}

// ── the library's + (the full workout dropped down under a row) ─────────────
// Both lists (MissionLibrarySheet, the Fit card's CHOOSE) drop the same model
// (data/libraryDrop): every move with its reps or time, the format, the rounds
// and the gear.
const DR = await import('../components/training-mode/data/libraryDrop.js');
{
  const drops = L.shelfEntries().map(e => [e, DR.libraryDrop(e)]);
  const fact = (d, k) => d?.facts.find(([key]) => key === k)?.[1];
  check('library +: every library entry drops down a workout (moves with doses, a format, the gear)',
    drops.length > 40 && drops.every(([, d]) => d && d.moves.length > 0 && d.moves.every(m => m.name && !/undefined|NaN/.test(`${m.dose}${m.prefix}`)) && fact(d, 'FORMAT') && fact(d, 'GEAR')),
    show(drops.filter(([, d]) => !d || !d.moves.length || !fact(d, 'FORMAT') || !fact(d, 'GEAR')).map(([e]) => e.id)));
  const iron = DR.libraryDrop(L.shelfEntries().find(e => e.id === 'iron_clock_16'));
  check('library +: IRON CLOCK 16 says EMOM, 4 rounds, its gear and its four lifts by the minute',
    fact(iron, 'FORMAT') === 'EMOM' && fact(iron, 'ROUNDS') === '4 ROUNDS' && /BARBELL/.test(fact(iron, 'GEAR')) && /EMOM 16/.test(iron.summary)
    && eq(iron.moves.map(m => [m.prefix, m.name, m.dose]), [['MIN 1', 'Deadlifts', '10'], ['MIN 2', 'Bent-Over Rows', '10'], ['MIN 3', 'Front Squats', '8'], ['MIN 4', 'Push Press', '8']]), show(iron));
  const best = DR.libraryDrop(L.shelfEntries().find(e => e.id === 'best_of_3'));
  check('library +: an AMRAP block says its rounds in words', fact(best, 'FORMAT') === 'AMRAP' && fact(best, 'ROUNDS') === '3 ROUNDS' && fact(best, 'GEAR') === 'NO GEAR' && best.moves.length === 3, show(best));
  check('library +: a one-block AMRAP and a run until the bell is down are as many as you can',
    fact(DR.libraryDrop(L.shelfEntries().find(e => e.id === 'room_12')), 'ROUNDS') === 'AS MANY AS YOU CAN' && fact(DR.libraryDrop(L.shelfEntries().find(e => e.id === 'no_continues')), 'ROUNDS') === 'AS MANY AS YOU CAN');
  const strike = DR.classicDrop('strike_fitness_easy');
  check('library +: a classic whose card is cut short ("+ 3 more") drops down every move, with its rounds',
    strike.moves.length === 8 && !strike.moves.some(m => /^[+×]/.test(m.name)) && fact(strike, 'ROUNDS') === '2 ROUNDS' && fact(strike, 'FORMAT') === 'INTERVALS' && fact(strike, 'GEAR') === 'NO GEAR', show(strike));
  const murph = DR.classicDrop('murph');
  check('library +: MURPH keeps its whiteboard (both runs, 100 / 200 / 300) and its gear', murph.moves.length === 5 && murph.moves[1].dose === '100' && /PULL-UP BAR/.test(fact(murph, 'GEAR')) && fact(murph, 'ROUNDS') === undefined, show(murph));
  check('library +: a card\'s own list (deal, WARRIOR, saved) drops down in the same shape',
    eq(DR.exercisesDrop([{ name: 'Push-Ups', mode: 'reps', reps: 12 }, { name: 'Plank', mode: 'timed', work: 40 }], { rounds: 3, gear: 'Bodyweight' }),
      { summary: '', facts: [['FORMAT', 'ROUNDS'], ['ROUNDS', '3 ROUNDS'], ['GEAR', 'BODYWEIGHT']], moves: [{ prefix: null, name: 'Push-Ups', dose: '12 reps', note: null }, { prefix: null, name: 'Plank', dose: '40s', note: null }] }));
  check('library +: an unknown entry drops nothing', DR.libraryDrop(null) === null && DR.libraryDrop({ kind: 'v2', id: 'nope' }) === null && DR.libraryDrop({ kind: 'classic', id: 'nope' }) === null);
}

// ── AT YOUR PACE: the coach's lines (data/paceVoice) ────────────────────────
{
  console.log('\nAT YOUR PACE voice');
  const PV = await import('../components/training-mode/data/paceVoice.js');
  const lib = (id) => { const d = L.missionDefById(id); return L.buildLoadoutMission(id, { level: L.levelsOf(d)[0].id }); };
  check('pace voice: the warm-up opens with what it is and how to skip', PV.PACE_WARMUP.intro === 'Warm up. 5 minutes. Tap skip when you are ready.' && PV.PACE_WARMUP_MIN === 5);
  check('pace voice: the last-ten line is said before the beeps of the last ten', PV.PACE_WARMUP.lastTenAt > 10);
  check('pace voice: WORKOUTS says at your pace and swap, or START when the moves cannot swap',
    /At your own pace\. Swap any move before you start\.$/.test(PV.workoutsLine()) && /Tap start when you are ready\.$/.test(PV.workoutsLine({ canSwap: false })));
  check('pace voice: an EMOM is run by the bell', PV.howToLine(lib('first_bell')) === 'Each set starts on the bell.');
  check('pace voice: intervals are run by the bell', PV.howToLine(lib('surge_20_10')) === 'Work and rest on the bell.');
  check('pace voice: an AMRAP names ROUND', PV.howToLine(lib('best_of_3')) === 'Tap round after each round.');
  check('pace voice: a for-time run names ROUND and FINISH', PV.howToLine(lib('one_bell_300')) === 'Tap round after each round. Tap finish when you are done.');
  check('pace voice: a ladder names its rungs', PV.howToLine(lib('burnout_21')) === 'Tap round after each rung. Tap finish when you are done.');
  check('pace voice: a one-round for-time run names FINISH only', PV.howToLine(lib('ko_sprint_30')) === 'Tap finish when you are done.');
  check('pace voice: until down names SET and I PUT IT DOWN', PV.howToLine(lib('no_continues')) === 'Tap set after each set. Tap I put it down when the bell is down.');
  check('pace voice: until down in rounds names ROUND and I\'M DONE', PV.howToLine(lib('upper_lower_dips')) === "Tap round after each round. Tap I'm done.");
  check('pace voice: max reps names DONE', PV.howToLine(lib('boss_rush')) === 'Tap done when the set is done.');
  check('pace voice: the start says it is starting, at your pace, then the buttons', PV.startLine(lib('best_of_3')) === 'Workout starting. At your own pace. Tap round after each round.');
  check('pace voice: the Fit card CHECK-OFF start says to tick each move, then FINISH', PV.startLine(null, { checkOff: true }) === 'Workout starting. At your own pace. Tick each move as you do it. Tap finish when you are done.');
  check('pace voice: the CHECK-OFF lines are fixed sentences and add no run cues', PV.paceLinesFor(lib('best_of_3'), { checkOff: true }).every(l => typeof l === 'string' && l && !/\d/.test(l.replace(/\b(5 minutes|10 seconds)\b/g, ''))) && !PV.paceLinesFor(lib('first_bell'), { checkOff: true }).includes('Last minute.') && PV.startLine(lib('best_of_3')) === 'Workout starting. At your own pace. Tap round after each round.');
  check('pace voice: GET READY is 5 s with no speech, longer for a long start, never past the cap',
    PV.readySecFor(null) === 5 && PV.readySecFor(0) === 5 && PV.readySecFor(1500) === 5 && PV.readySecFor(5200) === 9 && PV.readySecFor(60000) === PV.PACE_READY_MAX);
  const fb = PV.runVoiceCues(lib('first_bell'));
  check('pace voice: FIRST BELL says rest and back to work around its block rest, after the bell', fb.length === 2 && fb[0].say === 'Rest.' && fb[1].say === 'Back to work.' && fb.every(c => c.at % 1000 === PV.PACE_AFTER_BELL_MS % 1000), JSON.stringify(fb));
  check('pace voice: a 20/10 interval set says nothing at its short rests', PV.runVoiceCues(lib('surge_20_10')).every(c => c.say !== 'Rest.'));
  const ft = PV.runVoiceCues(lib('one_bell_300'));
  check('pace voice: a capped run says the last minute after its warning beep', ft.length === 1 && ft[0].say === 'Last minute.' && ft[0].at === (lib('one_bell_300').capSec - 60) * 1000 + 600);
  const am = PV.runVoiceCues(lib('room_12'));
  check('pace voice: one AMRAP says the last minute', am.length === 1 && am[0].at === (S.missionClockSec(lib('room_12')) - 60) * 1000);
  check('pace voice: an EMOM with no rest says nothing in the run', PV.runVoiceCues(lib('iron_clock_16')).length === 0);
  check('pace voice: every line is a fixed sentence (no move names, no counts)', L.LOADOUT_MISSIONS.every(d => PV.paceLinesFor(lib(d.id)).every(l => typeof l === 'string' && l && !/\d/.test(l.replace(/\b(5 minutes|10 seconds)\b/g, '')))));
  check('pace voice: the warm-up advice is the note\'s own warm-up, after its colon',
    PV.warmupAdvice({ note: 'Warm up 5 min first: 3 easy rounds of 5 prying goblet squats, 5 halos each way and 10 hip bridges, light bell. Switch arms.' }) === '3 easy rounds of 5 prying goblet squats, 5 halos each way and 10 hip bridges, light bell.'
    && PV.warmupAdvice({ note: 'Same arm all minute. Warm up 5 min, then 1 round with the empty bar. Add 2.5 kg.' }) === 'Warm up 5 min, then 1 round with the empty bar.'
    && PV.warmupAdvice({ note: 'No warm-up words here.' }) === null && PV.warmupAdvice(null) === null);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
