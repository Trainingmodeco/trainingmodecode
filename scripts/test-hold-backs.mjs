// PRO workouts and GAME LINK are held back until launch (data/holdBacks): a
// normal user sees neither; the owner preview and a Pro buyer see the workouts.
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const D = '../components/training-mode/data/';
const H = await import(`${D}holdBacks.js`);
const { PLAN_PROGRAMS } = await import(`${D}workoutLibrary.js`);
const { buildNamedMission } = await import(`${D}namedWorkouts.js`);
const { shelfEntries } = await import(`${D}loadoutMissions.js`);
const { rememberSession, loadLastSession } = await import(`${D}lastSession.js`);

let failed = 0;
const ok = (name, pass) => { console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}`); if (!pass) failed += 1; };
const all = PLAN_PROGRAMS.length + shelfEntries().length;
const seen = () => H.visiblePlans().length + H.visibleWorkouts(shelfEntries()).length;
const pro = buildNamedMission('burpee_hell');

ok('a normal user sees no PRO workout', seen() === all - 15 && !H.visiblePlans().some((p) => p.pro));
rememberSession('quick_mission', { mission: pro });
ok('a PRO last session is not offered again', loadLastSession() === null && H.isHiddenMission({ planId: 'the_hawk' }));
ok('a free one still is', !H.isHiddenMission(buildNamedMission('murph')) && !H.isHiddenMission({ planId: 'bodyweight_week' }));
ok('no GAME LINK', !H.gameLinkShown() && H.withoutGameLink([{ target: 'pr-gamelink' }, { target: 'x' }]).length === 1);
store.set('tm_entitlement_cache', JSON.stringify({ is_pro: true }));
ok('a Pro buyer sees every workout, still no GAME LINK', seen() === all && loadLastSession()?.cfg.mission.named === 'burpee_hell' && !H.gameLinkShown());
store.delete('tm_entitlement_cache');
store.set('tm_owner_preview', '1');
ok('the owner sees both', seen() === all && H.gameLinkShown());

if (failed) process.exit(1);
