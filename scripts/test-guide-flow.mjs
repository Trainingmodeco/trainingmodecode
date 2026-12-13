// The how-to guides' structure (the owner's feedback, 2026-12-05): the Fit and
// Fight hubs are walked by their own tabs, a tile can take the athlete to its
// page and back, and GAME LINK is the last step of the Profile guide and of the
// whole intro tour. Walks every guide the way ScreenGuide does (NEXT only, and
// tapping into every look-inside), with the same forwardIndex rule.
// Run with `npm run test:guide-flow`.
import { routedScreens, guideAnchors } from './lib/guideAnchors.mjs';

const G = await import('../components/training-mode/shared/screenGuides.js');
const { forwardIndex } = await import('../components/training-mode/shared/guideFlow.js');

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };

const screens = routedScreens();
const anchors = guideAnchors();
const HUBS = new Set(['fit_hub', 'fight_hub']);

// The intro tour in each form the app can show it, and both hub guides with and without a drop.
const tours = {
  full_intro: G.SCREEN_GUIDES.full_intro,
  full_intro_weeks: G.SCREEN_GUIDES.full_intro_weeks,
  full_intro_favorites: G.withFavorites(G.SCREEN_GUIDES.full_intro),
  full_intro_weeks_favorites: G.withFavorites(G.SCREEN_GUIDES.full_intro_weeks),
  // The simplified Fit hub (simplify.fitHub): its tabs replace the Build and Programs rows.
  full_intro_fit_tabs: G.withFitTabs(G.SCREEN_GUIDES.full_intro),
  // The simplified Fight hub (simplify.fightHub): a top-card step, two new names.
  full_intro_fight_hub: G.withFightHub(G.withFitTabs(G.SCREEN_GUIDES.full_intro)),
  // FIGHT ROUNDS (simplify.fightRounds): Fight Focus and Combo Coach fold into the Rounds setup.
  full_intro_fight_rounds: G.withFightRounds(G.withFightHub(G.withFitTabs(G.SCREEN_GUIDES.full_intro))),
};
const hubs = {};
for (const start of ['fit', 'fight']) {
  for (const live of [false, true]) hubs[`hub_${start}${live ? '_drop' : ''}`] = G.hubGuide(start, { fitConcept: live, fightConcept: live });
  for (const live of [false, true]) hubs[`hub_${start}${live ? '_drop' : ''}_fit_tabs`] = G.hubGuide(start, { fitConcept: live, fightConcept: live, fitTabs: true });
  for (const live of [false, true]) hubs[`hub_${start}${live ? '_drop' : ''}_fight_hub`] = G.hubGuide(start, { fitConcept: live, fightConcept: live, fitTabs: true, fightHub: true });
  for (const live of [false, true]) hubs[`hub_${start}${live ? '_drop' : ''}_fight_rounds`] = G.hubGuide(start, { fitConcept: live, fightConcept: live, fitTabs: true, fightHub: true, fightRounds: true });
}
// Quick Mission and the Workout maker, simplified (simplify.qm, simplify.builder): screen guides.
const simple = {
  quick_mission_simple: G.withQuickMission(G.SCREEN_GUIDES.quick_mission_card),
  workout_builder_quick: G.withBuilder(G.SCREEN_GUIDES.workout_builder, { tab: 'quick' }),
  workout_builder_custom: G.withBuilder(G.SCREEN_GUIDES.workout_builder, { tab: 'custom' }),
  workout_builder_built: G.withBuilder(G.SCREEN_GUIDES.workout_builder, { built: true }),
  // The simplified first run (simplify.onboarding): Profile's "?".
  profile_onboarding: G.withOnboarding(G.SCREEN_GUIDES.profile),
  // The simplified Cardio (simplify.cardio): the page's "?" on each tab, the tour and the hubs.
  cardio_simple_run: G.withCardio(G.SCREEN_GUIDES.cardio_mode, { tab: 'run' }),
  cardio_simple_machine_timed: G.withCardio(G.SCREEN_GUIDES.cardio_mode, { tab: 'machine', ghost: false }),
  cardio_simple_rounds: G.withCardio(G.SCREEN_GUIDES.cardio_mode, { tab: 'rounds', goal: false, ghost: false }),
  full_intro_cardio: G.withCardio(G.withFightRounds(G.withFightHub(G.withFitTabs(G.SCREEN_GUIDES.full_intro)))),
  hub_fit_cardio: G.hubGuide('fit', { fitTabs: true, fightHub: true, fightRounds: true, cardio: true }),
  hub_fight_cardio: G.hubGuide('fight', { fitTabs: true, fightHub: true, fightRounds: true, cardio: true }),
};
const all = { ...G.SCREEN_GUIDES, ...tours, ...hubs, ...simple };

// Walk a guide: NEXT only, or tapping into every look-inside. Returns the indices visited.
const walk = (steps, tapIn) => {
  const seen = [0];
  let i = 0;
  for (let n = 0; n < 500; n += 1) {
    const j = forwardIndex(steps, i, tapIn && steps[i].tap === 'in');
    if (j == null) break;
    seen.push(j); i = j;
  }
  return seen;
};

// ── 1 · every screen and target exists ──────────────────────────────────────
{
  const badScreen = [], badTarget = [];
  for (const [k, steps] of Object.entries(all)) {
    steps.forEach((s, i) => {
      if (s.screen && !screens.has(s.screen)) badScreen.push(`${k}[${i}] ${s.screen}`);
      if (s.back && !screens.has(s.back)) badScreen.push(`${k}[${i}] back=${s.back}`);
      if (s.target && !anchors.has(s.target)) badTarget.push(`${k}[${i}] ${s.target}`);
    });
  }
  check('1 every step\'s screen (and the hub a page step goes back to) is a real screen', !badScreen.length, badScreen.join(', '));
  check('1 no step lists a target that no screen exposes', !badTarget.length, badTarget.join(', '));
  const pages = Object.entries(G.PAGE_TOURS);
  check('1 every page tour opens a real screen and goes back to a hub', pages.every(([, t]) => screens.has(t.screen) && HUBS.has(t.hub)), pages.filter(([, t]) => !screens.has(t.screen) || !HUBS.has(t.hub)).map(([k]) => k).join(','));
  check('1 every page tour is 2 to 4 short steps on that page\'s own anchors', pages.every(([, t]) => t.steps.length >= 2 && t.steps.length <= 4 && t.steps.every((s) => anchors.has(s.target))));
  check('1 PRACTICE and COMBAT CONDITIONING have page tours (the owner named them)', !!G.PAGE_TOURS.practice && !!G.PAGE_TOURS.combat_conditioning && G.PAGE_TOURS.practice.screen === 'practice' && G.PAGE_TOURS.combat_conditioning.screen === 'cc_setup');
}

// ── 2 · a tap, a look-inside and the way back ───────────────────────────────
{
  const bad = [];
  for (const [k, steps] of Object.entries(all)) {
    steps.forEach((s, i) => {
      if (s.tap && !s.target) bad.push(`${k}[${i}] tap with no target`);
      if (s.tap && s.tap !== true && s.tap !== 'in') bad.push(`${k}[${i}] tap=${s.tap}`);
      if (s.detour && !(steps[i - 1]?.tap === 'in' || steps[i - 1]?.detour)) bad.push(`${k}[${i}] a look-inside step with no tile before it`);
      if (s.tap === 'in' && !steps[i + 1]?.detour) bad.push(`${k}[${i}] TAP TO LOOK INSIDE opens nothing`);
    });
    if (steps.length && steps[steps.length - 1].detour) bad.push(`${k} ends inside a look-inside`);
  }
  check('2 taps have a target, every look-inside hangs off a tile, no guide ends inside one', !bad.length, bad.join('; '));

  // Every page visited (by NEXT or a tap) returns to the hub tab it was opened from.
  const noReturn = [];
  for (const [k, steps] of Object.entries(all)) {
    for (const tapIn of [false, true]) {
      const seen = walk(steps, tapIn);
      seen.forEach((idx, n) => {
        const s = steps[idx];
        if (!s.back) return;
        const nextIdx = seen[n + 1];
        if (nextIdx != null && steps[nextIdx].back === s.back && steps[nextIdx].screen === s.screen) return; // still on the page
        // The page's last step: the step it was opened from stands on the same hub, and so does the next one.
        let o = n - 1; while (o >= 0 && steps[seen[o]].back) o -= 1;
        const opener = steps[seen[o]];
        if (opener?.screen !== s.back) noReturn.push(`${k}: page ${s.screen} opened from ${opener?.screen}, not ${s.back}`);
        if (nextIdx == null) noReturn.push(`${k}: ends on the page ${s.screen}`);
        else if (steps[nextIdx].screen !== s.back) noReturn.push(`${k}: after ${s.screen} goes to ${steps[nextIdx].screen}, not back to ${s.back}`);
      });
    }
  }
  check('2 every page tour returns to the hub tab it started from (NEXT only, and tapping into every page)', !noReturn.length, [...new Set(noReturn)].slice(0, 6).join('; '));

  // NEXT only never sees a look-inside; tapping in sees every step.
  const hubKeys = Object.keys(hubs);
  check('2 NEXT only walks past every look-inside step', [...hubKeys, ...Object.keys(tours)].every((k) => walk(all[k], false).every((i) => !all[k][i].detour)));
  check('2 tapping into every tile visits every step once, in order', [...hubKeys, ...Object.keys(tours)].every((k) => walk(all[k], true).join() === all[k].map((_, i) => i).join()));
  check('2 a plain guide (no taps) still walks one step at a time', walk(G.SCREEN_GUIDES.training_camp, false).join() === G.SCREEN_GUIDES.training_camp.map((_, i) => i).join());

  // BACK retraces the steps taken: walking back from the end lands on each screen in reverse.
  const backOk = Object.entries(hubs).every(([, steps]) => {
    const seen = walk(steps, true);
    const back = [...seen].reverse();
    return back.every((idx, n) => n === 0 || steps[idx].screen === steps[seen[seen.length - 1 - n]].screen);
  });
  check('2 BACK retraces the path, switching the tab and the page back the way it came', backOk);
}

// ── 3 · the hubs are walked by their tabs ───────────────────────────────────
{
  const DISC = ['fh-disciplines-boxing', 'fh-disciplines-kickboxing', 'fh-disciplines-muay_thai', 'fh-disciplines-mma'];
  for (const start of ['fit', 'fight']) {
    const steps = G.hubGuide(start, { fitConcept: true, fightConcept: true });
    const other = start === 'fit' ? 'fight' : 'fit';
    const here = steps[0];
    check(`3 ${start} "?": opens on its own tab`, here.target === `mode-${start}` && here.screen === `${start}_hub` && !here.tap);
    const goI = steps.findIndex((s) => s.target === `mode-${other}`);
    const go = steps[goI];
    check(`3 ${start} "?": the ${other.toUpperCase()} MODE tab is a step that takes a tap, and the next step stands on the ${other} hub`,
      go && go.tap === true && go.screen === `${start}_hub` && steps[forwardIndex(steps, goI)].screen === `${other}_hub`);
    check(`3 ${start} "?": each discipline tab is a step of its own, in order`, DISC.every((t) => steps.some((s) => s.target === t && s.screen === 'fight_hub'))
      && DISC.map((t) => steps.findIndex((s) => s.target === t)).every((v, i, a) => i === 0 || v > a[i - 1]));
    check(`3 ${start} "?": PRACTICE and COMBAT CONDITIONING open their pages`, ['practice', 'cc_setup'].every((sc) => walk(steps, false).some((i) => steps[i].screen === sc)));
    check(`3 ${start} "?": ends on a hub, never on a page`, HUBS.has(steps[steps.length - 1].screen) && !steps[steps.length - 1].back);
    const noDrop = G.hubGuide(start, {});
    check(`3 ${start} "?": no concept step while no drop is live`, !noDrop.some((s) => /concept/.test(s.target || '')) && steps.filter((s) => /concept/.test(s.target || '')).length === 2);
  }
  const tour = G.SCREEN_GUIDES.full_intro;
  const fightTab = tour.findIndex((s) => s.target === 'mode-fight');
  const fitTab = tour.findIndex((s) => s.target === 'mode-fit');
  check('3 the intro tour switches to FIGHT MODE by its tab, then back to FIT MODE by its tab', fightTab > 0 && fitTab > fightTab && tour[fightTab].tap === true && tour[fitTab].tap === true
    && tour[forwardIndex(tour, fightTab)].screen === 'fight_hub' && tour[forwardIndex(tour, fitTab)].screen === 'fit_hub');
  check('3 the intro tour walks PRACTICE and COMBAT CONDITIONING pages with NEXT only', ['practice', 'cc_setup'].every((sc) => walk(tour, false).some((i) => tour[i].screen === sc)));
}

// ── 4 · GAME LINK is last ───────────────────────────────────────────────────
{
  for (const [k, steps] of Object.entries(tours)) {
    const last = steps[steps.length - 1];
    check(`4 ${k} ends on GAME LINK, on the Profile screen`, last.target === 'pr-gamelink' && last.screen === 'profile');
    const gl = steps.filter((s) => s.target === 'pr-gamelink').length;
    check(`4 ${k}: GAME LINK appears once`, gl === 1);
    const quick = steps.findIndex((s) => s.target === 'home-quick');
    const arcade = steps.map((s) => s.target).lastIndexOf('home-arcade');
    check(`4 ${k}: Arcade and Quick Access come just before it`, arcade === steps.length - 3 && quick === steps.length - 2);
  }
  const prof = G.SCREEN_GUIDES.profile;
  check('4 the Profile guide ends on GAME LINK, and has it once', prof[prof.length - 1].target === 'pr-gamelink' && prof.filter((s) => s.target === 'pr-gamelink').length === 1);
  check('4 the Profile guide still has every other button', ['pr-avatar', 'pr-stats', 'pr-google', 'pr-pro', 'pr-settings', 'pr-notifs', 'pr-replay', 'pr-social'].every((t) => prof.some((s) => s.target === t)));
}

// ── 5 · Quick Access stays true with the favourites switch ──────────────────
{
  const fav = tours.full_intro_favorites.find((s) => s.target === 'home-quick');
  const plain = tours.full_intro.find((s) => s.target === 'home-quick');
  check('5 with favourites on, the tour\'s Quick Access says the row follows what you train', fav.body === G.FAVORITES_QUICK_BODY);
  check('5 with favourites off, it names the three fixed tiles', /Quick Mission, Just Train and Combat Conditioning/.test(plain.body));
}

// ── 6 · the short style ─────────────────────────────────────────────────────
// Every step of the tours and the hub guides: a body of 16 words or fewer, a
// title of 4 words or fewer (an emoji does not count). The first pass left a
// list of untouched steps out; the copy pass (scripts/test-guide-copy.mjs, which
// holds EVERY guide to this and to the plain-words rules) rewrote them, so no
// step is exempt here any more.
{
  const words = (t) => String(t).replace(/[^\p{L}\p{N}'’+\-—:,.?!→ ]/gu, ' ').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  const long = [];
  const look = (k, s) => {
    if (words(s.body) > 16) long.push(`${k} "${s.title}" body ${words(s.body)}`);
    if (words(s.title) > 4) long.push(`${k} "${s.title}" title ${words(s.title)}`);
  };
  for (const [k, steps] of Object.entries({ ...tours, ...hubs })) steps.forEach((s) => look(k, s));
  look('profile', G.SCREEN_GUIDES.profile[G.SCREEN_GUIDES.profile.length - 1]);
  check('6 every step of the tours and hub guides: title 4 words or fewer, body 16 words or fewer', !long.length, [...new Set(long)].slice(0, 8).join('; '));
  check('6 the word count ignores emoji', words('🎮 GAME LINK') === 2);
}

// ── 7 · a guide enters a page the way its tile does (review, 2026-12-06) ────
// The guide switches screens itself (App.jsx onStep), so it must clear what the
// real way in clears. Home's START replays a Cardio run as { setup, autoStart };
// that entry stayed behind, and the Fit "?"'s CARDIO look-inside then opened the
// page with it and CardioMode started a run on its own. The browser half of this
// (a real Home START, then the tour) is in scripts/smoke-web.mjs ("guide page tour").
{
  const fs = await import('node:fs');
  const { guidePageEntry, hubGuideCloseScreen, GUIDE_PAGE_ENTRY } = await import('../components/training-mode/shared/guideFlow.js');
  const app = fs.readFileSync(new URL('../components/training-mode/App.jsx', import.meta.url), 'utf8');
  const action = (name) => (app.match(new RegExp(`\\b${name}:\\s*\\([^)]*\\)\\s*=>\\s*\\{([^\\n]*)\\}`)) || [])[1] || '';
  // What each real way in clears, read from the action itself.
  const real = {
    cardio_mode: { fn: 'goCardioMode', sets: { cardioEntry: /setCardioEntry\(/, resumeData: /setResumeData\(null\)/ } },
    cc_setup: { fn: 'goCombatCondSetup', sets: { ccPreset: /setCcPreset\(null\)/ } },
    setup: { fn: 'goSetup', sets: { ghostLaunch: /setGhostLaunch\(null\)/ } },
  };
  for (const [screen, r] of Object.entries(real)) {
    const body = action(r.fn);
    check(`7 ${r.fn} still clears what the guide clears for ${screen}`, Object.values(r.sets).every((re) => re.test(body)), body.slice(0, 120));
    check(`7 a guide entering ${screen} clears ${Object.keys(r.sets).join(' and ')}`, Object.keys(r.sets).every((k) => (guidePageEntry(screen).clear || []).includes(k)));
  }
  check('7 every page a guide opens is a page tour\'s screen', Object.keys(GUIDE_PAGE_ENTRY).every((sc) => Object.values(G.PAGE_TOURS).some((t) => t.screen === sc)));
  check('7 the fight pages built for a discipline take the athlete\'s own', ['setup', 'combo_setup', 'just_train', 'practice'].every((sc) => guidePageEntry(sc).disc === true));

  // The reviewer's case, as App's state: a Cardio run launched with autoStart by
  // Home's START (and a ghost challenge and a Combat Conditioning preset left
  // over), then the Fit hub's "?" tapped into every page. CardioMode starts a run
  // on mount when entry.autoStart and entry.setup are both set (pendingStart).
  for (const start of ['fit', 'fight']) {
    const steps = G.hubGuide(start);
    const state = { screen: `${start}_hub`, cardioEntry: { setup: { categoryId: 'running' }, autoStart: true }, resumeData: { setup: {} }, ccPreset: 'gas-tank', ghostLaunch: { id: 'g1' } };
    const shown = {};
    for (const i of walk(steps, true)) {
      const sc = steps[i].screen;
      if (sc && sc !== state.screen) { for (const k of guidePageEntry(sc).clear || []) state[k] = null; state.screen = sc; }
      shown[state.screen] = { cardioAutoStarts: !!(state.cardioEntry?.autoStart && state.cardioEntry?.setup), resumeData: state.resumeData, ccPreset: state.ccPreset, ghostLaunch: state.ghostLaunch };
    }
    check(`7 ${start} "?": the CARDIO page opens with no stale autoStart entry and no resume data`, shown.cardio_mode && !shown.cardio_mode.cardioAutoStarts && shown.cardio_mode.resumeData == null, JSON.stringify(shown.cardio_mode));
    check(`7 ${start} "?": COMBAT CONDITIONING opens with no preset, FIGHT FOCUS with no ghost challenge`, shown.cc_setup?.ccPreset == null && shown.setup?.ghostLaunch == null);
  }

  // The wiring in App.jsx: the guide uses the helper before it switches, the
  // arrival effect leaves a paused session alone while a guide is up, and a hub
  // "?" closes on the hub it was opened from.
  const onStep = app.slice(app.indexOf('onStep={(i, cfg) =>'), app.indexOf('setScreen(cfg.screen);', app.indexOf('onStep={(i, cfg) =>')) + 30);
  check('7 App: the guide clears the page\'s entry state before it switches screens', /guidePageEntry\(cfg\.screen\)/.test(onStep) && /setCardioEntry\(null\)/.test(onStep) && /setCcPreset\(null\)/.test(onStep) && /setGhostLaunch\(null\)/.test(onStep));
  check('7 App: arriving on a screen does not retire a paused session while a guide is up', /useEffect\(\(\) => \{ if \(!pathTour\) dropPausedFor\(screen\); \}, \[screen, pathTour, dropPausedFor\]\)/.test(app));
  check('7 App: a hub "?" remembers the hub it opened on and closes there', /setHubTour\(\{ key: `hub_\$\{start\}`, from: `\$\{start\}_hub`/.test(app) && /hubGuideCloseScreen\(hubTour\)/.test(app));
  for (const start of ['fit', 'fight']) {
    const steps = G.hubGuide(start, { fitConcept: true, fightConcept: true });
    const tour = { key: `hub_${start}`, from: `${start}_hub`, steps };
    check(`7 ${start} "?": closed at any step (GOT IT or the close button), it lands on the ${start} hub`, steps.every(() => hubGuideCloseScreen(tour) === `${start}_hub`) && hubGuideCloseScreen(null) === null);
  }
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
