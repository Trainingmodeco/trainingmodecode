// The simplified first run (data/firstRun.js, switch simplify.onboarding):
// every path through its three questions saves values every reader of the
// profile accepts (normalizeGoal / normalizeExperience keep them, the
// discipline is a tab), and Home's first pick, the side and the beginner
// checks all answer for it. Run with `npm run test:firstrun`.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};
const F = await import('../components/training-mode/data/firstRun.js');
const O = await import('../components/training-mode/data/profileOptions.js');
const P = await import('../components/training-mode/data/userProfile.js');
const R = await import('../components/training-mode/data/recommendations.js');

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };

const SIDE = { fit: 'fit', fight: 'fight', both: 'fit' };
const rows = [];
check('four first answers', F.PATHS.map((p) => p.id).join() === 'fit,fight,both,unsure');
for (const path of F.PATHS.map((p) => p.id)) {
  const [q2, q3] = F.QUESTIONS[path];
  check(`${path}: two questions of four choices`, F.QUESTIONS[path].length === 2 && q2.choices.length === 4 && q3.choices.length === 4);
  for (const c2 of q2.choices) for (const c3 of q3.choices) {
    const at = `${path} / ${c2.label} / ${c3.label}`;
    const v = F.firstRunProfile(path, c2.label, c3.label);
    check(`${at}: saves`, !!v);
    if (!v) continue;
    check(`${at}: goal is one the app reads`, O.GOALS.includes(v.goal) && O.normalizeGoal(v.goal) === v.goal, v.goal);
    check(`${at}: experience is one the app reads`, O.normalizeExperience(v.experience) === v.experience && !!v.experience, v.experience);
    check(`${at}: discipline is a tab or unset`, v.discipline === undefined ? v.specialty === '' : O.DISCIPLINE_CHOICES.includes(v.discipline) && v.specialty === v.discipline.toUpperCase());
    if (path === 'fight' || path === 'both') check(`${at}: the style picked is saved`, v.discipline === c2.label);
    // Saved the way App.updateProfile saves it, and read back the way every screen reads it.
    store.clear();
    P.saveProfile({ ...v }); // a fresh phone: updateProfile merges this over the defaults
    const back = P.loadProfile();
    check(`${at}: survives save and load`, back.goal === v.goal && back.experience === v.experience && (back.discipline || '') === (v.discipline || ''));
    check(`${at}: name, age and weight left at the defaults`, back.name === '' && back.age === '' && back.weightVal === '' && back.sex === 'male');
    const pick = R.firstPick({ profile: back, stats: { sessions: [] } });
    check(`${at}: Home has a first workout`, !!pick && !!pick.title && (pick.mode === 'fit' || pick.mode === 'fight'));
    if (SIDE[path]) check(`${at}: on the ${SIDE[path]} side`, pick?.mode === SIDE[path], pick?.mode);
    rows.push(`${at} -> ${v.goal} | ${v.experience} | ${v.discipline || '-'} | ${pick?.mode}: ${pick?.title}`);
  }
}
check('an unknown answer saves nothing', F.firstRunProfile('fit', 'Nope', 'Not Yet') === null && F.firstRunProfile('x', 'a', 'b') === null);
check('a new fighter is a beginner learner', P.isBeginnerLearner(F.firstRunProfile('fight', 'Boxing', 'None')));
check('a fighter who competes is not', !P.isBeginnerLearner(F.firstRunProfile('fight', 'MMA', 'Compete or Coach')));
check('question 3 names the style', F.questionTitle(F.QUESTIONS.fight[1], 'Muay Thai') === 'How much Muay Thai have you done?');

// The first-visit tips: once per screen (or per shared id), kept across a reload.
const T = await import('../components/training-mode/data/firstTips.js');
const G = await import('../components/training-mode/shared/screenGuides.js');
store.clear();
check('no tip seen on a fresh phone', T.tipsSeen().length === 0);
T.markTipSeen('home'); T.markTipSeen('home');
check('a tip is marked once', T.tipsSeen().join() === 'home');
check('it stays seen after a restart (read back from storage)', JSON.parse(store.get('tm_first_tips_v1')).includes('home'));
check('screens of one feature share one tip', G.FIRST_TIPS.setup.id === 'rounds' && G.FIRST_TIPS.just_train.id === 'rounds' && G.FIRST_TIPS.combo_setup.id === 'rounds');
check('every main screen has a tip', ['home', 'fit_hub', 'fight_hub', 'qm_setup', 'fit_setup', 'programs', 'cardio_mode', 'setup', 'cc_setup', 'training_camp', 'practice', 'arcade', 'progress', 'profile'].every((k) => G.FIRST_TIPS[k]));
check('the new intro walks only screens that have a tip', G.FIRST_INTRO.length >= 12 && G.FIRST_INTRO.every((k) => G.FIRST_TIPS[k]));
T.resetTips();
check('INTRO GUIDE clears them', T.tipsSeen().length === 0);

if (process.argv.includes('--table')) console.log(rows.join('\n'));
console.log(`firstrun: ${pass} passed, ${fail} failed (${rows.length} paths)`);
process.exit(fail ? 1 : 0);
