// Fight Rounds' coach box (look D, data/fightRoundsCoach.js): the state
// mapping both ways (COACH OFF = Just Train, COACH ON + "Calls the combos" =
// Combo Coach, COACH ON + "Sets a focus each round" = Fight Focus, a ghost or a
// challenge = Fight Focus) and the "you'll hear" lines: every line is one the
// coach path really says, from the app's own data, for that discipline and
// level (and a beginner's learned strikes), worded as the runner says it;
// nothing for the timer alone or a discipline with no data; and looking writes
// no repeat-avoidance history. Run with `npm run test:rounds-coach`.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};
const R = await import('../components/training-mode/data/fightRoundsCoach.js');
const G = await import('../components/training-mode/data/sessionGenerator.js');
const M = await import('../components/training-mode/data/comboMix.js');
const { default: COMBOS, SINGLE_STRIKES, ADVANCED_STRIKES } = await import('../components/training-mode/data/comboCoachData.js');
const { default: FOCUS } = await import('../components/training-mode/data/fightFocusData.js');
const { formatCall } = await import('../components/training-mode/data/strikeNumbering.js');
const { comboUsesOnlyLearned } = await import('../components/training-mode/data/arsenal.js');
const { COMBO_DIFFICULTIES, FIGHT_DIFFICULTIES } = await import('../components/training-mode/data/fightPresets.js');

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };
const DISC = ['Boxing', 'Kickboxing', 'Muay Thai', 'MMA'];
const slug = (d) => d.toLowerCase().replace(/\s+/g, '-');
const RANK = ['easy', 'normal', 'hard', 'advanced'];

// ── the mapping ─────────────────────────────────────────────────────────────
const P = R.coachPath;
check('1 COACH OFF is Just Train (focus kept or not)', P({ coach: false, focus: false }) === 'jt' && P({ coach: false, focus: true }) === 'jt');
check('1b COACH ON with the focus off is Combo Coach', P({ coach: true, focus: false }) === 'cc');
check('1c COACH ON with the focus on is Fight Focus', P({ coach: true, focus: true }) === 'ff');
check('1d a ghost or a ghost challenge is Fight Focus, whatever the switches say',
  P({ coach: false, focus: false, ghost: {} }) === 'ff' && P({ coach: true, focus: false, challenge: {} }) === 'ff');
check('1e the box shows the choice of each path: combos for cc, focus for ff, none for jt',
  R.choiceOf('cc') === 'combos' && R.choiceOf('ff') === 'focus' && R.choiceOf('jt') === null);
check('1f and back: each choice sets the focus flag that maps to its own path',
  ['combos', 'focus'].every((c) => R.choiceOf(P({ coach: true, focus: R.focusFor(c) })) === c));

// ── the lines: Combo Coach ──────────────────────────────────────────────────
let combosOk = true, combosSeen = 0, combosBad = '';
for (const d of DISC) {
  const disc = slug(d);
  const prepared = M.prepareCombos(COMBOS, disc);
  const all = new Set([...COMBOS.filter((c) => c.discipline === disc).map((c) => c.comboText), ...(SINGLE_STRIKES[disc] || []), ...(ADVANCED_STRIKES[disc] || [])]);
  for (const level of COMBO_DIFFICULTIES) {
    const allowed = new Set(M.tierPool(prepared, level).map((c) => c.text));
    for (const mode of ['Combo', 'Technical']) {
      for (const style of ['names', 'numbers']) {
        const lines = R.coachPreviewLines({ path: 'cc', discipline: d, level, mode, callStyle: style });
        const said = new Map([...(mode === 'Combo' ? allowed : all)].map((t) => [formatCall(t, style).speech, t]));
        combosSeen += lines.length;
        if (!lines.length || lines.length > 2 || lines.some((l) => !said.has(l))) { combosOk = false; combosBad ||= `${d} ${level} ${mode} ${style}: ${JSON.stringify(lines)}`; }
      }
    }
  }
}
check('2 combos: 1 or 2 lines in every discipline, level, mode and call style, each a call that path deals at that level, in its call style', combosOk && combosSeen > 0, combosBad);
const num = R.coachPreviewLines({ path: 'cc', discipline: 'Boxing', level: 'Easy', mode: 'Combo', callStyle: 'numbers' });
check('2b NUMBERS says what the coach says (number words for punch-only combos, never digits)', num.every((l) => !/\d/.test(l)), JSON.stringify(num));
const learned = ['Jab', 'Cross'];
const beg = DISC.flatMap((d) => R.coachPreviewLines({ path: 'cc', discipline: d, level: 'Normal', mode: 'Combo', arsenalOnly: true, arsenal: learned }));
check('2c a beginner hears only calls made of the strikes they have learned', beg.length > 0 && beg.every((l) => comboUsesOnlyLearned(l, learned)), JSON.stringify(beg));

// ── the lines: Fight Focus ──────────────────────────────────────────────────
let focusOk = true, focusBad = '';
for (const d of DISC) {
  const disc = slug(d);
  for (const level of FIGHT_DIFFICULTIES) {
    const may = FOCUS.filter((f) => f.discipline === disc && RANK.indexOf(f.minDifficulty) <= RANK.indexOf(level.toLowerCase()));
    const lines = R.coachPreviewLines({ path: 'ff', discipline: d, level, rounds: 3, lenSec: 180 });
    const ok = lines.length === 2 && lines.every((l, i) => may.some((f) => l === `Round ${i + 1}. ${f.title}. ${f.coachingCue}`));
    if (!ok) { focusOk = false; focusBad ||= `${d} ${level}: ${JSON.stringify(lines)}`; }
  }
}
check('3 focus: rounds 1 and 2 as FightFocusTimer says them ("Round N. <title>. <cue>"), a focus of that discipline at or under the level', focusOk, focusBad);
const one = R.coachPreviewLines({ path: 'ff', discipline: 'Boxing', level: 'Normal', rounds: 1 });
check('3b one round: one line', one.length === 1, JSON.stringify(one));
const tab = R.coachPreviewLines({ path: 'ff', discipline: 'Boxing', level: 'Normal', rounds: 8, lenSec: 20 });
check('3c a round of 45 s or less: only "Round N." (the timer says nothing more)', tab.join('|') === 'Round 1.|Round 2.', JSON.stringify(tab));

// ── nothing, where nothing is honest ────────────────────────────────────────
check('4 the timer alone has no lines', R.coachPreviewLines({ path: 'jt', discipline: 'Boxing', level: 'Normal' }).length === 0);
check('4b a discipline with no lines of its own shows none (never another discipline\'s)',
  ['Karate', '', undefined].every((d) => R.coachPreviewLines({ path: 'cc', discipline: d, level: 'Normal' }).length === 0 && R.coachPreviewLines({ path: 'ff', discipline: d, level: 'Normal' }).length === 0));

// ── looking is not training ─────────────────────────────────────────────────
store.clear();
for (const d of DISC) { R.coachPreviewLines({ path: 'cc', discipline: d, level: 'Hard' }); R.coachPreviewLines({ path: 'ff', discipline: d, level: 'Hard' }); }
check('5 the preview writes nothing (no repeat-avoidance history moves)', store.size === 0, [...store.keys()].join());
G.generateFightFocusSession({ discipline: 'Boxing', difficulty: 'Normal', rounds: 3 });
G.generateComboCoachSession({ discipline: 'Boxing', difficulty: 'Normal', byLevel: true });
check('5b a real session still writes its history as before', store.has('tm_ff_recent_boxing_normal') || [...store.keys()].some((k) => k.startsWith('tm_ff_recent')), [...store.keys()].join());
check('5c and Combo Coach\'s', [...store.keys()].some((k) => k.startsWith('tm_cc_recent')), [...store.keys()].join());

// ── the switch on the screen ────────────────────────────────────────────────
const fs = await import('node:fs');
const src = fs.readFileSync(new URL('../components/training-mode/FightRoundsSetup.jsx', import.meta.url), 'utf8');
const tabs = fs.readFileSync(new URL('../components/training-mode/shared/FolderTabs.jsx', import.meta.url), 'utf8');
check('6 COACH OFF | COACH ON is the shared folder tabs as a radiogroup named "Coach" (taps and screen readers find it as before)',
  /<FolderTabs[\s\S]{0,80}kind="radio" label="Coach"/.test(src) && /role=\{radio \? 'radiogroup' : 'tablist'\}/.test(tabs) && /'aria-checked'/.test(tabs));
check('6b the coach box keeps its guide anchor and the choice its radiogroup', /data-guide="fr-coach"/.test(src) && /aria-label="What the coach does"/.test(src));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
