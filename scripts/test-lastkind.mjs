// The simplified app's top card (data/lastKind.js): the default, two in a row
// to switch, the top kind clearing a pending one, a third kind replacing it,
// the two sides kept apart, bad ids and bad stored data ignored.
// Run with `npm run test:lastkind`.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};
const L = await import('../components/training-mode/data/lastKind.js');

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };
const seq = (side, ids) => ids.map((id) => L.recordKind(side, id));
const stored = () => JSON.parse(store.get(L.LAST_KIND_KEY));

check('default top: fight rounds, fit quick', L.topCardFor('fight') === 'rounds' && L.topCardFor('fit') === 'quick');
check('unknown side gives null', L.topCardFor('arcade') === null && L.recordKind('arcade', 'x') === null);

store.clear();
seq('fight', ['camp']);
check('one session of a new kind: top unchanged, it is pending', L.topCardFor('fight') === 'rounds' && stored().fight.pend === 'camp');
seq('fight', ['camp']);
check('two in a row: top switches', L.topCardFor('fight') === 'camp' && stored().fight.pend === null);

store.clear();
seq('fight', ['camp', 'rounds', 'camp']);
check('the top kind in between clears the pending one', L.topCardFor('fight') === 'rounds' && stored().fight.pend === 'camp' && stored().fight.run === 1);

store.clear();
seq('fight', ['camp', 'cond']);
check('a third kind replaces the pending one', L.topCardFor('fight') === 'rounds' && stored().fight.pend === 'cond');
seq('fight', ['camp']);
check('the replaced kind starts again from one', L.topCardFor('fight') === 'rounds' && stored().fight.pend === 'camp');
seq('fight', ['camp']);
check('then switches on its second in a row', L.topCardFor('fight') === 'camp');
seq('fight', ['camp', 'camp']);
check('more of the top kind keeps it', L.topCardFor('fight') === 'camp' && stored().fight.pend === null);

store.clear();
seq('fit', ['cardio', 'cardio']);
check('fit side switches the same way', L.topCardFor('fit') === 'cardio');
check('the sides are kept apart', L.topCardFor('fight') === 'rounds');
seq('fit', ['build', 'prog', 'prog']);
check('fit: pending replaced, then two of it switch', L.topCardFor('fit') === 'prog');

store.clear();
check('a kind of the other side is ignored', L.recordKind('fit', 'camp') === null && L.topCardFor('fit') === 'quick' && !store.has(L.LAST_KIND_KEY));
store.set(L.LAST_KIND_KEY, '{not json');
check('bad stored data falls back to the defaults', L.topCardFor('fight') === 'rounds' && L.topCardFor('fit') === 'quick');
store.set(L.LAST_KIND_KEY, JSON.stringify({ fight: { id: 'nope', run: 4, pend: 'camp' }, fit: { id: 'build', run: 9, pend: 'build' } }));
check('unknown top id falls back, pending equal to top is dropped', L.topCardFor('fight') === 'rounds' && L.parseLastKind(store.get(L.LAST_KIND_KEY)).fit.pend === null);
check('every recorded state round-trips', (() => { store.clear(); seq('fight', ['prac']); return L.parseLastKind(store.get(L.LAST_KIND_KEY)).fight.pend === 'prac'; })());

// Slice 1: the Fit starts record their kind (App.jsx): Quick Mission (a plan day
// is a program), the builder and program days (a concept day is neither), Cardio.
const fs = await import('node:fs');
const app = fs.readFileSync(new URL('../components/training-mode/App.jsx', import.meta.url), 'utf8');
check('App: Quick Mission start records quick, a plan day prog, not on a switch', /if \(!switched\) recordKind\('fit', c\?\.mission\?\.planId \? 'prog' : 'quick'\)/.test(app));
check('App: a builder start records build, a program day prog, a concept neither', /goFitWorkout:[^\n]*if \(!c\?\.conceptId\) recordKind\('fit', c\?\.programId \? 'prog' : 'build'\)/.test(app));
check('App: a Cardio start records cardio', /rememberCardio:[^\n]*recordKind\('fit', 'cardio'\)/.test(app));

// Slice 2a: the Fight starts record their kind: Just Train and Fight Focus
// (goTimer, a concept day is neither), Combo Coach, all three as rounds; a camp
// session, Combat Conditioning, a Practice drill or group test.
check('App: Just Train / Fight Focus start records rounds, a concept day not', /goTimer:[^\n]*if \(!c\?\.conceptId\) recordKind\('fight', 'rounds'\)/.test(app));
check('App: a Combo Coach start records rounds', /goComboActive:[^\n]*recordKind\('fight', 'rounds'\)/.test(app));
check('App: a camp session records camp', /goCampSession:[\s\S]{0,600}?recordKind\('fight', 'camp'\)/.test(app));
check('App: a Combat Conditioning start records cond', /goCombatCondActive:[\s\S]{0,500}?recordKind\('fight', 'cond'\)/.test(app));
const prac = fs.readFileSync(new URL('../components/training-mode/PracticeMode.jsx', import.meta.url), 'utf8');
check('Practice: a drill and a group test record prac', (prac.match(/primeDrill\(profile\);\n\s*recordKind\('fight', 'prac'\)/g) || []).length === 2);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
