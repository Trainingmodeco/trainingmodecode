// Home's shortcut row follows what the athlete trains most (retention switch
// `favorites`, data/favorites.js): the owner's two examples, tie-breaks, the
// week edge (Sunday night vs Monday morning), a week off, a brand-new athlete,
// a session type the mapper does not know, the stored week not recomputed
// mid-week, the tagged rows from userStats, the switch off, sync and guides.
// Run with `npm run test:favorites`.
import fs from 'node:fs';

const store = new Map();
const ls = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};
globalThis.localStorage = ls;
globalThis.window = { localStorage: ls, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; } };
globalThis.Event = globalThis.Event || class { constructor(t) { this.type = t; } };
process.env.TZ = 'America/New_York';

const F = await import('../components/training-mode/data/favorites.js');
const U = await import('../components/training-mode/data/userStats.js');
const R = await import('../components/training-mode/data/retentionFlags.js');
const C = await import('../components/training-mode/data/concepts/index.js');
const G = await import('../components/training-mode/shared/screenGuides.js');
const { SYNC_KEYS } = await import('../components/training-mode/data/cloudSync.js');

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const src = (p) => fs.readFileSync(new URL(`../components/training-mode/${p}`, import.meta.url), 'utf8');

// A local wall-clock time (America/New_York).
const at = (iso, hh = 12, mm = 0) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, hh, mm); };
const row = (type, iso, hh = 12, extra = {}) => ({ type, completedAt: at(iso, hh).toISOString(), ...extra });
const many = (n, type, iso, extra) => Array.from({ length: n }, (_, i) => row(type, iso, 8 + (i % 10), extra));
// Weeks (Monday first): last week is Mon 2026-11-23 .. Sun 2026-11-29; this week starts Mon 2026-11-30.
const LAST_MON = '2026-11-23', LAST_WED = '2026-11-25', LAST_SUN = '2026-11-29';
const THIS_MON = '2026-11-30', THIS_THU = '2026-12-03';
const NOW = at(THIS_THU, 10).getTime();
const D = F.DEFAULT_FAVORITES;

console.log('mapper');
check('Quick Mission', F.favoriteFor({ type: 'Quick Mission' }) === 'quickMission');
check('Quick Mission solo', F.favoriteFor({ type: 'Quick Mission', mode: 'solo' }) === 'quickMission');
check('Fight Focus', F.favoriteFor({ type: 'Fight Focus', from: 'fightFocus' }) === 'fightFocus');
check('a row names its start (from)', F.favoriteFor({ type: 'Fight Focus', from: 'justTrain' }) === 'justTrain' && F.favoriteFor({ type: 'Fit Mode', from: 'programs' }) === 'programs' && F.favoriteFor({ type: 'Fit Mode', from: 'arcade' }) === 'arcade');
check('a from that does not fit the type is not trusted', F.favoriteFor({ type: 'Fit Mode', from: 'justTrain' }) === F.UNKNOWN && F.favoriteFor({ type: 'Fight Focus', from: 'programs' }) === F.UNKNOWN);
check('an untagged Fight Focus or Fit Mode row (before the tags): start unknown', F.favoriteFor({ type: 'Fight Focus' }) === F.UNKNOWN && F.favoriteFor({ type: 'Fit Mode' }) === F.UNKNOWN);
check('UNKNOWN is not a shortcut', !F.candidate(F.UNKNOWN));
check('Just Train row', F.favoriteFor({ type: 'Fight Focus', justTrain: true }) === 'justTrain');
check('arcade fight block', F.favoriteFor({ type: 'Fight Focus', arcade: true }) === 'arcade');
check('Combo Coach', F.favoriteFor({ type: 'Combo Coach' }) === 'comboCoach');
check('Fit Mode built workout', F.favoriteFor({ type: 'Fit Mode', from: 'buildWorkout' }) === 'buildWorkout');
check('Fit Mode program day', F.favoriteFor({ type: 'Fit Mode', program: true }) === 'programs');
check('arcade fit block', F.favoriteFor({ type: 'Fit Mode', arcade: true }) === 'arcade');
check('Combat Conditioning', F.favoriteFor({ type: 'Combat Conditioning' }) === 'combatConditioning');
check('Practice', F.favoriteFor({ type: 'Practice' }) === 'practice');
check('Cardio stats row', F.favoriteFor({ type: 'Cardio' }) === 'cardio');
check('a tm_cardio_sessions row', F.favoriteFor({ cardioType: 'run', methodLabel: 'Outdoor Run' }) === 'cardio');
check('camp level', F.favoriteFor({ type: 'Training Camp', camp: { slot: 's1' } }) === 'trainingCamp');
check('arcade stage (camp row with no camp slot)', F.favoriteFor({ type: 'Training Camp', campLevel: 3 }) === 'arcade');
check('bonus rows and lessons count for nothing', ['Mission of the Day', 'Hybrid Training Bonus', 'Start Here', "Coach's Tapes"].every((t) => F.favoriteFor({ type: t }) === null));
check('an unknown type counts for nothing', F.favoriteFor({ type: 'Laser Tag' }) === null && F.favoriteFor(null) === null && F.favoriteFor({}) === null);
check('every candidate has a short label (at most 19 characters, two words)', F.CANDIDATES.every((c) => c.label.length <= 19 && c.label.split(' ').length <= 2));
check('every candidate starts from a Home prop', F.CANDIDATES.every((c) => /^on[A-Z]/.test(c.go)));

console.log('the owner\'s examples');
{
  const sessions = [...many(5, 'Cardio', LAST_WED), ...many(2, 'Fit Mode', LAST_MON, { program: true }), row('Fight Focus', LAST_SUN, 9, { justTrain: true })];
  const r = F.resolveFavorites({ sessions, stored: null, now: NOW });
  check('mostly Cardio, then Programs, then Just Train', eq(r.ids, ['cardio', 'programs', 'justTrain']), JSON.stringify(r.ids));
  check('the pick is saved under this week', r.save && r.save.weekKey === THIS_MON && eq(r.save.ids, r.ids));
}
{
  const sessions = [...many(3, 'Fight Focus', LAST_MON, { from: 'fightFocus' }), ...many(3, 'Combo Coach', LAST_WED), ...many(2, 'Cardio', LAST_SUN)];
  const r = F.resolveFavorites({ sessions, stored: null, now: NOW });
  check('Fight Focus + Combo Coach + Cardio gives those three', eq([...r.ids].sort(), ['cardio', 'comboCoach', 'fightFocus']), JSON.stringify(r.ids));
  check('most used first, a tie in the CANDIDATES order', eq(r.ids, ['fightFocus', 'comboCoach', 'cardio']), JSON.stringify(r.ids));
}

console.log('tie-breaks');
check('a tie goes to the previous pick first', eq(F.pickFavorites({ cardio: 2, practice: 2, comboCoach: 2, fightFocus: 2 }, D, ['practice', 'comboCoach', 'arcade']), ['practice', 'comboCoach', 'cardio']));
check('then the default order', eq(F.pickFavorites({ cardio: 1, combatConditioning: 1, quickMission: 1, arcade: 1 }, D, null), ['quickMission', 'combatConditioning', 'cardio']));
check('a higher count beats the previous pick', eq(F.pickFavorites({ arcade: 4, practice: 1 }, D, ['practice', 'cardio', 'justTrain']), ['arcade', 'practice', 'quickMission']));
check('fewer than 3 used: filled from the defaults', eq(F.pickFavorites({ cardio: 6 }, D, null), ['cardio', 'quickMission', 'justTrain']));
check('a used default is not repeated', eq(F.pickFavorites({ justTrain: 3, cardio: 2 }, D, null), ['justTrain', 'cardio', 'quickMission']));
check('always exactly 3 distinct ids', [F.pickFavorites({}), F.pickFavorites({ a: 1 }), F.pickFavorites({ cardio: 1, practice: 1, arcade: 1, programs: 1 })].every((ids) => ids.length === 3 && new Set(ids).size === 3));

console.log('week edges');
check('weekKey: Sunday 23:59 is last week', F.weekKey(at(LAST_SUN, 23, 59)) === LAST_MON);
check('weekKey: Monday 00:00 is the new week', F.weekKey(at(THIS_MON, 0, 0)) === THIS_MON);
{
  const sunNight = row('Cardio', LAST_SUN, 23); sunNight.completedAt = at(LAST_SUN, 23, 59).toISOString();
  const monMorning = row('Practice', THIS_MON, 0); monMorning.completedAt = at(THIS_MON, 0, 1).toISOString();
  const lastMonEarly = row('Combo Coach', LAST_MON, 0); lastMonEarly.completedAt = at(LAST_MON, 0, 0).toISOString();
  const before = row('Arcade?', '2026-11-22', 23);
  const counts = F.lastWeekCounts([sunNight, monMorning, lastMonEarly, before, row('Training Camp', '2026-11-22', 23)], NOW);
  check('Sunday night counts for last week, Monday morning does not', counts.cardio === 1 && !counts.practice, JSON.stringify(counts));
  check('Monday 00:00 of last week is in, the Sunday before is out', counts.comboCoach === 1 && !counts.arcade, JSON.stringify(counts));
  const r = F.resolveFavorites({ sessions: [monMorning, ...many(3, 'Practice', THIS_THU)], stored: { weekKey: LAST_MON, ids: ['cardio', 'programs', 'arcade'] }, now: NOW });
  check('this week\'s sessions wait for next week (a week of nothing keeps the row)', eq(r.ids, ['cardio', 'programs', 'arcade']));
}
check('a far time zone still uses the local Monday', (() => {
  // The week convention is local: weekStart is local midnight, like userStats startOfWeek.
  const d = F.weekStart(at(THIS_THU, 10));
  return d.getDay() === 1 && d.getHours() === 0;
})());

console.log('a week off, a brand-new athlete');
{
  const stored = { weekKey: LAST_MON, ids: ['cardio', 'fightFocus', 'comboCoach'] };
  const sessions = many(4, 'Quick Mission', '2026-11-10');
  const r = F.resolveFavorites({ sessions, stored: JSON.stringify(stored), now: NOW });
  check('holiday week: the previous picks stay', eq(r.ids, stored.ids));
  check('holiday week: saved under the new week, unchanged', r.save && r.save.weekKey === THIS_MON && eq(r.save.ids, stored.ids));
}
{
  const r = F.resolveFavorites({ sessions: [], stored: null, now: NOW });
  check('brand new: the defaults', eq(r.ids, D));
  check('brand new: nothing written (a fresh phone never looks like progress)', r.save === null);
  const r2 = F.resolveFavorites({ sessions: many(2, 'Cardio', THIS_MON), stored: null, now: NOW });
  check('first week of training: defaults until next Monday', eq(r2.ids, D) && r2.save && r2.save.weekKey === THIS_MON);
}
{
  const r = F.resolveFavorites({ sessions: [row('Laser Tag', LAST_WED), row('Mission of the Day', LAST_WED)], stored: null, now: NOW });
  check('only unknown or bonus rows: the defaults, nothing written', eq(r.ids, D) && r.save === null);
  const r2 = F.resolveFavorites({ sessions: [row('Laser Tag', LAST_WED), ...many(2, 'Practice', LAST_WED)], stored: null, now: NOW });
  check('an unknown row is skipped, the rest counted', eq(r2.ids, ['practice', 'quickMission', 'justTrain']));
}
check('a stored pick with junk ids is ignored', F.parseStored({ weekKey: THIS_MON, ids: ['cardio', 'nope', 'cardio'] }) === null && F.parseStored('not json') === null);

console.log('rows from before the tags');
{
  // The reviewer's case: 4 program days and 3 Just Train rounds, all logged
  // before rows named their start. Read as tagged they would give BUILD
  // WORKOUT and FIGHT FOCUS, neither of which the athlete used.
  const legacy = [...many(4, 'Fit Mode', LAST_MON), ...many(3, 'Fight Focus', LAST_WED)];
  const r = F.resolveFavorites({ sessions: legacy, stored: null, now: NOW });
  check('a week of untagged rows: the defaults, not a wrong guess', eq(r.ids, D), JSON.stringify(r.ids));
  check('and it is remembered under this week', r.save && r.save.weekKey === THIS_MON);
  check('no untagged row ever counts as FIGHT FOCUS or BUILD WORKOUT', !r.ids.includes('fightFocus') && !r.ids.includes('buildWorkout'));
  const mixed = [...legacy, ...many(2, 'Combo Coach', LAST_SUN)];
  const r2 = F.resolveFavorites({ sessions: mixed, stored: null, now: NOW });
  check('a part-known week is not read either (2 Combo Coach would hide 7 unknown)', eq(r2.ids, D), JSON.stringify(r2.ids));
  const prev = { weekKey: LAST_MON, ids: ['cardio', 'practice', 'arcade'] };
  const r3 = F.resolveFavorites({ sessions: mixed, stored: prev, now: NOW });
  check('with a saved row, an untagged week keeps it', eq(r3.ids, prev.ids) && r3.save?.weekKey === THIS_MON);
  const arcade = [...many(4, 'Fight Focus', LAST_WED, { arcade: true }), ...many(3, 'Fit Mode', LAST_WED, { arcade: true })];
  check('rows with the first tags (arcade, justTrain, program) still count', eq(F.resolveFavorites({ sessions: [...arcade, ...many(2, 'Fit Mode', LAST_SUN, { program: true })], stored: null, now: NOW }).ids, ['arcade', 'programs', 'quickMission']));
  const next = F.resolveFavorites({ sessions: [...legacy, ...many(3, 'Fight Focus', THIS_MON, { from: 'justTrain' }), ...many(2, 'Fit Mode', THIS_THU, { from: 'programs' })], stored: JSON.stringify(r.save), now: at('2026-12-07', 9).getTime() });
  check('the next week, all tagged, is picked as usual', eq(next.ids, ['justTrain', 'programs', 'quickMission']), JSON.stringify(next.ids));
}

console.log('never mid-week');
{
  const stored = JSON.stringify({ weekKey: THIS_MON, ids: ['arcade', 'practice', 'programs'] });
  const sessions = [...many(9, 'Cardio', LAST_WED), ...many(9, 'Combo Coach', THIS_MON)];
  const r = F.resolveFavorites({ sessions, stored, now: NOW });
  check('the stored week is kept as is, nothing recomputed', eq(r.ids, ['arcade', 'practice', 'programs']) && r.save === null);
  const later = F.resolveFavorites({ sessions, stored, now: at('2026-12-06', 23, 59).getTime() });
  check('still kept on Sunday 23:59', eq(later.ids, ['arcade', 'practice', 'programs']) && later.save === null);
  const next = F.resolveFavorites({ sessions, stored, now: at('2026-12-07', 0, 1).getTime() });
  check('Monday 00:01: picked again from the week just ended', eq(next.ids, ['comboCoach', 'quickMission', 'justTrain']) && next.save?.weekKey === '2026-12-07', JSON.stringify(next));
}

console.log('rows the app records');
{
  store.clear();
  const before = U.loadStats().sessions.length;  // userStats caches the parsed rows
  U.addFightFocusSession(3, 3, { justTrain: true });
  U.addFightFocusSession(3, 3);
  U.addFightFocusSession(2, 2, { arcade: true });
  U.addFitModeSession(5, 5, 'Normal', { program: true });
  U.addFitModeSession(5, 5, 'Normal');
  U.addFitModeSession(3, 3, undefined, { arcade: true });
  const rows = U.loadStats().sessions.slice(before);
  const got = rows.map(F.favoriteFor);
  check('Just Train, Fight Focus, arcade, program, built workout, arcade', eq(got, ['justTrain', 'fightFocus', 'arcade', 'programs', 'buildWorkout', 'arcade']), JSON.stringify(got));
  check('every row names where it started (from)', eq(rows.map((x) => x.from), got), JSON.stringify(rows.map((x) => x.from)));
  const xp = U.loadStats().sessions.map((s) => s.xpEarned);
  store.clear();
  U.addFightFocusSession(3, 3, { justTrain: true }); U.addFightFocusSession(3, 3); U.addFightFocusSession(2, 2);
  U.addFitModeSession(5, 5, 'Normal'); U.addFitModeSession(5, 5, 'Normal'); U.addFitModeSession(3, 3);
  check('the tags never change the XP', eq(U.loadStats().sessions.slice(-6).map((s) => s.xpEarned), xp.slice(-6)), JSON.stringify(U.loadStats().sessions.map((s) => s.xpEarned)));
}

console.log('switch, sync, guides, Home');
{
  store.clear();
  // Held for everyone until JAN 2027 (the owner, 2026-12-13); the owner preview has it.
  check('switch off for everyone (held until JAN 2027)', R.retentionOn('favorites') === false);
  C.setOwnerPreview(true);
  check('switch on in the owner preview', R.retentionOn('favorites') === true);
  ls.setItem('tm_preview_off', 'favorites');
  check('held off inside the preview', R.retentionOn('favorites') === false);
  store.clear();
  ls.setItem('tm_classic_ui', '1');
  check('classic screens (tm_classic_ui=1): off without the preview', R.retentionOn('favorites') === false);
  C.setOwnerPreview(true);
  check('classic screens: on in the owner preview', R.retentionOn('favorites') === true);
  store.clear();
}
{
  store.clear();
  const SUBS = ['onboarding', 'home', 'fightRounds', 'fightHub', 'fitHub', 'qm', 'builder', 'cardio', 'arcade', 'capsule', 'surpriseRush'];
  check('simplify: on for everyone (the owner, 2026-12-13), Surprise bursts held until AUG-OCT 2027', R.simplifyOn() === true && SUBS.filter((k) => k !== 'surpriseRush').every((k) => R.simplifyOn(k)) && R.simplifyOn('surpriseRush') === false);
  ls.setItem('tm_preview_off', 'simplify,simplify.home');
  check('simplify: tm_preview_off holds nothing outside the owner preview', R.simplifyOn() === true && R.simplifyOn('home') === true);
  C.setOwnerPreview(true);
  check('simplify: tm_preview_off=simplify no longer holds the whole switch, even in the preview', R.simplifyOn() === true && R.simplifyOn('arcade') === true);
  check('simplify: the owner preview has every part, the held Surprise bursts too', R.simplifyOn('surpriseRush') === true);
  check('simplify: one sub-key held off inside the preview', R.simplifyOn('home') === false && R.simplifyOn('arcade') === true);
  store.clear();
  ls.setItem('tm_classic_ui', '1');
  check('simplify: tm_classic_ui=1 holds the whole switch off (the test hook)', R.simplifyOn() === false && SUBS.every((k) => !R.simplifyOn(k)));
  C.setOwnerPreview(true);
  check('simplify: tm_classic_ui=1 holds it off in the owner preview too', R.simplifyOn() === false && R.simplifyOn('home') === false);
  store.clear();
  ls.setItem('tm_classic_ui', '0');
  check('simplify: any other value of tm_classic_ui leaves it on', R.simplifyOn('home') === true);
  store.clear();
}
{
  const now = Date.parse('2026-11-30T12:00:00Z');
  const rows = (days, n, type = 'Fight Focus') => Array.from({ length: n }, (_, i) => ({ type, completedAt: new Date(now - (days - i) * 86400000).toISOString() }));
  check('go-tos: the two numbers are named', F.GO_TOS_AFTER_DAYS === 14 && F.GO_TOS_AFTER_SESSIONS === 6);
  check('go-tos: day one, no row', F.goTosReady(rows(0, 1), now) === false && F.goTosReady([], now) === false);
  check('go-tos: 14 days but 5 sessions, no row', F.goTosReady(rows(14, 5), now) === false);
  check('go-tos: 6 sessions in 13 days, no row', F.goTosReady(rows(13, 6), now) === false);
  check('go-tos: 14 days and 6 sessions, the row', F.goTosReady(rows(14, 6), now) === true && F.goTosReady(rows(20, 9), now) === true);
  check('go-tos: award rows are not sessions', F.goTosReady([...rows(20, 5), ...rows(3, 3, 'Mission of the Day')], now) === false);
  const g = G.homeGuide({ favorites: true, quick: false });
  check('go-tos hidden: the Home guide has no shortcut step, the rest as before', !g.some((s) => s.target === 'home-quick') && g.length === G.homeGuide({ favorites: true }).length - 1);
  check('go-tos hidden: withoutQuick drops the intro tour\'s step too', !G.withoutQuick(G.SCREEN_GUIDES.full_intro).some((s) => s.target === 'home-quick'));
}
check('the stored pick is synced with the account', SYNC_KEYS.includes(F.FAVORITES_KEY));
{
  const off = G.homeGuide({});
  const on = G.homeGuide({ favorites: true });
  const q = (steps) => steps.find((s) => s.target === 'home-quick');
  check('guide, switch off: the step as before', q(off).body === G.SCREEN_GUIDES.home.find((s) => s.target === 'home-quick').body);
  check('guide, switch on: one short sentence', q(on).body === G.FAVORITES_QUICK_BODY && G.FAVORITES_QUICK_BODY.split(/[.!?]/).filter((x) => x.trim()).length === 1 && G.FAVORITES_QUICK_BODY.length <= 60);
  check('guide, switch on: every other step unchanged', on.length === off.length && on.every((s, i) => s.target === 'home-quick' || s === off[i]));
  check('guide with weeks and power on too', q(G.homeGuide({ weeks: true, power: true, favorites: true })).body === G.FAVORITES_QUICK_BODY);
  const tour = G.withFavorites(G.SCREEN_GUIDES.full_intro).find((s) => s.target === 'home-quick');
  // GAME LINK is the tour's last step now (the owner, 2026-12-05), so Quick Access no longer closes it.
  check('the intro tour\'s step names the row too', tour.body === G.FAVORITES_QUICK_BODY);
}
{
  const home = src('HomeDashboard.jsx');
  check('Home: YOUR GO-TOS is the favourites feature and waits for its switch (held until JAN 2027)', /const \[goTos\] = useState\(\(\) => simpleHome && retentionOn\('favorites'\) && goTosReady\(/.test(home) && /simplifyOn\('home'\) && !\(retentionOn\('favorites'\) && goTosReady\(/.test(src('App.jsx')));
  check('Home: switch off keeps the three old tiles in order', /\{ key: 'qm', label: 'QUICK MISSION', go: onQuickMission \},\s*\{ key: 'jt', label: 'JUST TRAIN', go: \(\) => onJustTrain\?\.\(disc\) \},\s*\{ key: 'cc', label: 'COMBAT CONDITIONING', go: onCombatConditioning \}/.test(home));
  check('Home: the pick is read once per mount, behind the switch', /useState\(\(\) => \{\s*if \(simpleHome && !goTos\) return null;\s*if \(!retentionOn\('favorites'\) && !goTos\) return null;/.test(home));
  check('Home: every candidate\'s handler is passed to the tiles', F.CANDIDATES.every((c) => new RegExp(`favoriteGo = \\{[^}]*\\b${c.go}\\b`).test(home)));
  const router = src('ScreenRouter.jsx');
  const tag = router.match(/<HomeDashboard [^\n]*\/>/)?.[0] || '';
  check('Router: Home gets every handler a tile can call', F.CANDIDATES.every((c) => tag.includes(` ${c.go}=`)), F.CANDIDATES.filter((c) => !tag.includes(` ${c.go}=`)).map((c) => c.go).join(','));
  check('Router: CARDIO opens Cardio Mode like the Fit hub', /onCardioMode=\{\(\) => goCardioMode\(\)\}/.test(tag));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
