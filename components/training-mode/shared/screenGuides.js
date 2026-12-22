// Step scripts for the ⓘ ScreenGuide walkthroughs — one entry per screen.
// Each step: { target: data-guide value (null = centered intro card), title, body }.
//
// The copy rules (the owner, 2026-12-05: "too wordy", "dumb down the
// verbiage"), held for EVERY step by scripts/test-guide-copy.mjs: a title of 4
// words or fewer and a body of 16 words or fewer (an emoji does not count),
// plain everyday words, no semicolon, no long dash, no list of five things.
// Say what the thing IS and what a tap DOES; a second idea is a second short
// step, or it is dropped. Keep what matters for safety or money (browsing Pro
// never charges, STOP keeps what you did). A guide written anywhere else in
// components/ fails that test: new guide text goes in this file.

// ── Tab-driven hub tours and page tours (the owner, 2026-12-05) ─────────────
// "Too wordy, and not showing what the options are. Use the tabs in the main
// hub. Show the specific pages, like Practice / Combat Conditioning, and
// explain." Every step below: a title of 4 words or fewer, a body of 16 words
// or fewer, saying what the thing is and what a tap does.
//
// Step props the guide host understands (ScreenGuide.jsx):
//   screen   the app screen the step stands on (App.jsx switches to it)
//   tap      true: the lit element takes a tap, which does what NEXT does;
//            'in': the tap opens the page steps after it, NEXT skips them
//   detour   a page step reached only by tapping in
//   back     the hub a page step belongs to: closing the guide there goes back


import { SHOW_PRO } from '../data/proSwitch.js';

const GAME_LINK_STEP = { target: 'pr-gamelink', title: '🎮 GAME LINK', body: 'Your rank and XP power your fighter in our coming game. Open it after this.' };
// The ghost challenge, shown for real (shared/guideDemos.js, GuideDemo.jsx):
// the classic reveal, or with the `ghostStakes` switch on, the stakes modal
// (withGhostStakes). One line for each answer.
const GHOST_DEMO = { target: 'guide-demo', demo: 'ghost', title: '👻 GHOST CHALLENGE', body: 'Your ghost returns.\nTAKE THE FIGHT: race for bonus XP.\nNOT NOW: it waits, bonus shrinks.' };
export const GHOST_STAKES_BODY = 'A past session dares you.\nFIGHT: XP even if you lose.\nDECLINE: lose a little XP.';
export const withGhostStakes = (steps) => steps.map((st) => (st.demo === 'ghost' ? { ...st, demo: 'ghost_stakes', body: GHOST_STAKES_BODY } : st));
const QUICK_TOUR_BODY = 'Three one-tap shortcuts: Quick Mission, Just Train and Combat Conditioning.';
// The tour's XP step, in its day-streak and week-streak words (the week streak
// switch, retention feature 1, swaps the one phrase: see full_intro_weeks).
const XP_DAY_STREAK = 'Train daily to grow your 🔥 streak.';
const XP_WEEK_STREAK = 'Hit your weekly target to grow your 🔥 week streak.';
const XP_TOUR_BODY = `Workouts earn XP. XP raises your level. ${XP_DAY_STREAK}`;

// A page's own steps, opened from its hub tile. Each reuses the page's
// existing "?" anchors. Not here, on purpose: TRAINING CAMP (its first visit
// opens the PAR-Q health check over the page) and QUICK MISSION (its anchors
// change with the workout-card switch, and its page deals a mission on open).
export const PAGE_TOURS = {
  practice: { screen: 'practice', hub: 'fight_hub', steps: [
    { target: 'pm-upnext', title: 'UP NEXT', body: 'Your next move, with DRILL IT and CUES. All learned? It points to Combo Coach.' },
    { target: 'pm-group', title: 'EVERY MOVE', body: 'Every move of your discipline, in order. Each one opens to watch and learn.' },
    { target: 'pm-combo', title: 'COMBO COACH', body: 'Learned a few? This takes your moves into Combo Coach.' },
  ] },
  combat_conditioning: { screen: 'cc_setup', hub: 'fight_hub', steps: [
    { target: 'ccs-discipline', title: 'YOUR DISCIPLINE', body: 'The same pick as the Fight hub. The drills lean toward it.' },
    { target: 'ccs-style', title: 'PICK A CIRCUIT', body: 'Each circuit is a full workout. Pick one after the tour, then START.' },
    { target: 'ccs-warmup', title: 'WARM-UP INCLUDED', body: 'Circuits open with a warm-up, 5 minutes unless changed. CUSTOMIZE sets OFF, 5, 10 or 15.' },
    { target: 'ccs-start', title: 'START CIRCUIT', body: 'Once a circuit is picked, this starts it. The coach calls each drill and counts reps.' },
  ] },
  just_train: { screen: 'just_train', hub: 'fight_hub', steps: [
    { target: 'jt-presets', title: 'PRESETS', body: 'Common setups, ready to load. You can save your own too.' },
    { target: 'jt-steppers', title: 'YOUR ROUNDS', body: 'Rounds, round length and rest. Each number can be typed in too.' },
    { target: 'jt-start', title: 'START TIMER', body: 'The bell starts round one.' },
  ] },
  fight_focus: { screen: 'setup', hub: 'fight_hub', steps: [
    { target: 'ff-steppers', title: 'BUILD YOUR ROUNDS', body: 'Rounds, length and rest. TOTAL shows the whole session.' },
    { target: 'ff-start', title: 'START SESSION', body: 'The coach announces each round, and the timer runs it.' },
  ] },
  combo_coach: { screen: 'combo_setup', hub: 'fight_hub', steps: [
    { target: 'cc-callstyle', title: 'NAMES OR NUMBERS', body: 'Hear "jab, cross" or "one, two". Pick the one you like.' },
    { target: 'cc-steppers', title: 'ROUNDS & CADENCE', body: 'Rounds, rest, and how often combos are called. Lower cadence is faster.' },
    { target: 'cc-start', title: 'START COMBOS', body: 'The first call comes in. React, throw, reset.' },
  ] },
  build_workout: { screen: 'fit_setup', hub: 'fit_hub', steps: [
    { target: 'wb-duration', title: 'DURATION', body: 'How long you have. The workout fits that time.' },
    { target: 'wb-muscles', title: 'TARGET', body: 'The muscles to hit. Pick one or more.' },
    { target: 'wb-generate', title: 'GENERATE', body: 'Builds your workout. You can change it before you start.' },
  ] },
  programs: { screen: 'programs', hub: 'fit_hub', steps: [
    { target: 'pg-equipment', title: 'TRAIN WITH', body: 'Bodyweight, weights or both. It picks the exercises to match.' },
    { target: 'pg-library', title: 'PROGRAM LIBRARY', body: 'Every plan, with its next day. Pick one to switch to it.' },
  ] },
  cardio: { screen: 'cardio_mode', hub: 'fit_hub', steps: [
    { target: 'cm-method', title: 'ACTIVITY', body: 'Run outdoors on GPS, use a machine, or do fight rounds.' },
    { target: 'cm-effort', title: 'EFFORT', body: 'Run or machine: easy, normal or hard. Rounds: FIGHT ROUNDS, TABATA or CUSTOM.' },
    { target: 'cm-start', title: 'START', body: 'Starts your run or timer, with pace coaching.' },
  ] },
};
// A page tour as steps: each stands on the page, and closing the guide there
// goes back to the hub. `detour`: reached only by tapping the tile.
const pageSteps = (key, detour) => {
  const t = PAGE_TOURS[key];
  return t.steps.map((st) => ({ ...st, screen: t.screen, back: t.hub, ...(detour ? { detour: true } : {}) }));
};

// One side of the hub, as the tab shows it. Tiles with a page tour: PRACTICE
// and COMBAT CONDITIONING always go in (the owner named them); the others
// open their page only on a tap ("TAP IT TO LOOK INSIDE · NEXT SKIPS").
const FIGHT = 'fight_hub';
const FIT = 'fit_hub';
const DISCIPLINE_STEPS = [
  { target: 'fh-disciplines-boxing', title: 'BOXING', body: 'Punches, head movement and footwork. Pick it and every mode trains boxing.' },
  { target: 'fh-disciplines-kickboxing', title: 'KICKBOXING', body: 'Punches plus kicks. Pick it and the coach calls kicks too.' },
  { target: 'fh-disciplines-muay_thai', title: 'MUAY THAI', body: 'Punches, kicks, knees and elbows. Pick it and the coach calls all of them.' },
  { target: 'fh-disciplines-mma', title: 'MMA', body: 'Strikes plus MMA moves. Pick it and every mode trains the mix.' },
];
const fightSide = ({ concept = false } = {}) => [
  ...DISCIPLINE_STEPS.map((st) => ({ ...st, screen: FIGHT })),
  { screen: FIGHT, target: 'fh-just-train', tap: 'in', title: '⏱ JUST TRAIN', body: 'A round timer for bag, pads or sparring. Just the bell, no coach.' },
  ...pageSteps('just_train', true),
  { screen: FIGHT, target: 'fh-fight-focus', tap: 'in', title: '🎯 FIGHT FOCUS', body: 'Coached rounds: a coach calls the work, the bell runs the rounds.' },
  ...pageSteps('fight_focus', true),
  { screen: FIGHT, target: 'fh-combo', tap: 'in', title: '🥊 COMBO COACH', body: 'The coach calls combos and you throw them. Builds speed and reaction.' },
  ...pageSteps('combo_coach', true),
  { screen: FIGHT, target: 'fh-camp', title: '⛺ TRAINING CAMP', body: '12 levels that build you to a title fight. Clear one to unlock the next.' },
  { screen: FIGHT, target: 'fh-practice', tap: true, title: '📚 PRACTICE', body: 'Learn every move, one at a time. Tap it to look inside.' },
  ...pageSteps('practice', false),
  { screen: FIGHT, target: 'fh-conditioning', tap: true, title: '🔥 COMBAT CONDITIONING', body: 'Fight-pace circuits for your gas tank. Tap it to look inside.' },
  ...pageSteps('combat_conditioning', false),
  ...(concept ? [{ screen: FIGHT, target: 'fight-concept', title: '🎮 CONCEPT PROGRAMS', body: 'Train like your favourite game or anime hero. The card opens the drop.' }] : []),
];
const fitSide = ({ concept = false } = {}) => [
  { screen: FIT, target: 'fit-today', title: '🎯 QUICK MISSION', body: 'Today\'s quick workout, picked for you. START shows it first, then runs it.' },
  { screen: FIT, target: 'fit-builder', tap: 'in', title: '🛠 BUILD WORKOUT', body: 'Pick muscles, gear and time, and it builds the workout for you.' },
  ...pageSteps('build_workout', true),
  { screen: FIT, target: 'fit-programs', tap: 'in', title: '📋 PROGRAMS', body: 'Follow a plan day by day. It remembers which day is next.' },
  ...pageSteps('programs', true),
  { screen: FIT, target: 'fit-cardio', tap: 'in', title: '❤ CARDIO', body: 'Runs, machines or fight rounds, with pace coaching.' },
  ...pageSteps('cardio', true),
  ...(concept ? [{ screen: FIT, target: 'fit-concept', title: '🎮 CONCEPT PROGRAMS', body: 'Train like your favourite game or anime hero: Fit, Fight and Arcade workouts.' }] : []),
];
// The two mode tabs. "here": the tab the guide opened on; "go": tap it (or
// NEXT) and the hub switches to it.
const TAB_HERE = {
  fit: { screen: FIT, target: 'mode-fit', title: '💪 FIT MODE', body: 'Strength and cardio, no fighting needed. This tab is open now.' },
  fight: { screen: FIGHT, target: 'mode-fight', title: '🥊 FIGHT MODE', body: 'Striking skill: rounds, combos and technique. This tab is open now.' },
};
const TAB_GO = {
  fit: { screen: FIGHT, target: 'mode-fit', tap: true, title: '💪 FIT MODE', body: 'Strength and cardio, no fighting needed. Tap the tab to switch.' },
  fight: { screen: FIT, target: 'mode-fight', tap: true, title: '🥊 FIGHT MODE', body: 'Striking skill: rounds, combos and technique. Tap the tab to switch.' },
};

// The hub's own "?": the open tab and what is under it, then the other tab
// and what is under that, ending on the "?" of the hub it ended on.
// The tabbed Practice Mode (PracticeMode.jsx: where Pad Work shows, PAD_WORK or the owner preview): PRACTICE | PAD WORK
// binder tabs, and the Combo Coach timer on hold there (COMBO_TIMER_PRACTICE), so no COMBO COACH button to light. Its
// step goes to the tabs, and UP NEXT's "all learned" points to Pad Work.
const PRACTICE_TABS_STEP = { target: 'pm-section', title: 'PRACTICE OR PAD WORK', body: 'PRACTICE: learn each move. PAD WORK: hit the pads, by touch or camera.' };
export const withPracticeTabs = (steps) => steps.map((s) => {
  if (s.screen !== PAGE_TOURS.practice.screen) return s;
  if (s.target === 'pm-combo') return { ...s, ...PRACTICE_TABS_STEP };
  if (s.target === 'pm-upnext') return { ...s, body: 'Your next move, with DRILL IT and CUES. All learned? It points to Pad Work.' };
  return s;
});

export const hubGuide = (start, { fitConcept = false, fightConcept = false, fitTabs = false, fightHub = false, fightRounds = false, cardio = false, practiceTabs = false } = {}) => {
  const other = start === 'fit' ? 'fight' : 'fit';
  const side = (k) => (k === 'fit' ? fitSide({ concept: fitConcept }) : fightSide({ concept: fightConcept }));
  const steps = [
    TAB_HERE[start],
    ...side(start),
    TAB_GO[other],
    ...side(other),
    { screen: other === 'fit' ? FIT : FIGHT, target: 'help-icon', title: '❓ ANY SCREEN', body: 'The ? on any screen opens a short guide to it.' },
  ];
  const fit = fitTabs ? withFitTabs(steps) : steps;
  const hub = fightHub ? withFightHub(fit) : fit;
  const rounds = fightHub && fightRounds ? withFightRounds(hub) : hub;
  const cardioed = cardio ? withCardio(rounds) : rounds;
  return practiceTabs ? withPracticeTabs(cardioed) : cardioed;
};

// The simplified Fit hub (switch simplify.fitHub, FitHubTabs): a top card that
// follows what the athlete did last, then QUICK | BUILD | PROGRAMS tabs. The
// Quick Mission step becomes the top card and the tabs; Build and Programs are
// inside a tab now, so their steps (and their pages' look-inside) go. Cardio
// stays as it was.
const FIT_TABS_STEPS = [
  { screen: FIT, target: 'fit-top', title: '⭐ YOUR TOP CARD', body: 'What you trained last. It changes after two of the same kind in a row.' },
  { screen: FIT, target: 'fit-tabs', title: '🗂 MORE WAYS', body: 'Quick Mission, Build Workout and Programs, one tab each.' },
];
const FIT_TAB_PAGES = new Set([PAGE_TOURS.build_workout.screen, PAGE_TOURS.programs.screen]);
export const withFitTabs = (steps) => steps.flatMap((s) => {
  if (s.screen === FIT && s.target === 'fit-today') return FIT_TABS_STEPS;
  if (s.screen === FIT && (s.target === 'fit-builder' || s.target === 'fit-programs')) return [];
  if (s.back === FIT && FIT_TAB_PAGES.has(s.screen)) return [];
  return [s];
});

// The simplified Fight hub (switch simplify.fightHub, FightHubCards): a top
// card that follows what the athlete did last, the other three under it. Every
// old anchor is still there (Fight Focus and Combo Coach as two small buttons on
// the Rounds card), so the steps stay: a top-card step goes in front of them and
// two take the new names.
const FIGHT_TOP_STEP = { screen: FIGHT, target: 'fh-top', title: '⭐ YOUR TOP CARD', body: 'What you trained last. It changes after two of the same kind in a row.' };
const FIGHT_RENAMED = {
  'fh-just-train': { title: '⏱ FIGHT ROUNDS', body: 'A round timer for bag, pads or sparring. Just the bell, no coach.' },
  'fh-conditioning': { title: '🔥 FIGHT CONDITIONING', body: 'Fight-pace circuits for your gas tank. Tap it to look inside.' },
};
export const withFightHub = (steps) => steps.flatMap((s) => {
  if (s.screen !== FIGHT) return [s];
  const named = FIGHT_RENAMED[s.target] ? { ...s, ...FIGHT_RENAMED[s.target] } : s;
  return s.target === 'fh-just-train' ? [FIGHT_TOP_STEP, named] : [named];
});

// FIGHT ROUNDS (switch simplify.fightRounds, with simplify.fightHub): Just
// Train, Fight Focus and Combo Coach are one setup, so the hub's FIGHT FOCUS
// and COMBO COACH buttons (and their pages' look-inside) go, the Rounds step
// says the coach can be on, and its page gets a COACH step. The Rush row is
// held back on that screen: no step pointed at it.
const ROUNDS_GONE = new Set(['fh-fight-focus', 'fh-combo']);
const ROUNDS_PAGES_GONE = new Set([PAGE_TOURS.fight_focus.screen, PAGE_TOURS.combo_coach.screen]);
const ROUNDS_DISCIPLINE_STEP = { target: 'fr-discipline', title: 'YOUR DISCIPLINE', body: 'Boxing, Kickboxing, Muay Thai or MMA. The same pick as the Fight hub.' };
const ROUNDS_COACH_STEP = { target: 'fr-coach', title: 'COACH OFF OR ON', body: 'OFF: bell, clock and round calls. ON: the coach calls combos or a focus.' };
export const withFightRounds = (steps) => steps.flatMap((s) => {
  if (s.screen === FIGHT && ROUNDS_GONE.has(s.target)) return [];
  if (s.back === FIGHT && ROUNDS_PAGES_GONE.has(s.screen)) return [];
  if (s.screen === FIGHT && s.target === 'fh-just-train') return [{ ...s, body: 'A round timer for bag, pads or sparring. The coach is yours to switch on.' }];
  if (s.back === FIGHT && s.screen === PAGE_TOURS.just_train.screen && s.target === 'jt-presets') return [{ ...s, ...ROUNDS_DISCIPLINE_STEP }, { ...s, ...ROUNDS_COACH_STEP }];
  return [s];
});

// Quick Mission, simplified (switch simplify.qm, FitCardSetup `simple`): the
// card, the swaps, the bonus and the workouts move into the CUSTOM modal, so
// the page's "?" walks the mission line, the sliders, the chips, CUSTOM and START.
const QM_SIMPLE = {
  'fc-card': { title: 'TODAY\'S MISSION', body: 'What START runs: its moves, its time and the gear it needs.' },
  'fc-time': { title: 'TIME', body: '5 to 60 minutes. Slide to your time and the mission rebuilds to fit.' },
  'fc-level': { title: 'LEVEL', body: 'Easy to Advanced. It starts at your level. Your pick lasts for this visit.' },
  'fc-how': { title: 'GUIDED · AT YOUR PACE', body: 'GUIDED: the coach calls every move. AT YOUR PACE: moves and a timer, no coach voice.' },
  'qm-custom': { title: 'MORE', body: 'Swap a move, change the rounds, pick from the library or add a cool-down.' },
};
const QM_SIMPLE_ORDER = ['fc-card', 'fc-time', 'fc-level', 'fc-gear', 'fc-how', 'qm-custom', 'fc-start'];
export const withQuickMission = (steps) => {
  const by = (t) => steps.find((s) => s.target === t) || {};
  return [steps[0], ...QM_SIMPLE_ORDER.map((t) => ({ ...by(t), target: t, ...QM_SIMPLE[t] }))];
};

// Workout maker, simplified (switch simplify.builder, FitBuilderSetup
// `simple`): QUICK | CUSTOM tabs, and a built workout shown in place of the
// settings. QUICK has the muscles, the time and BUILD WORKOUT; CUSTOM keeps
// every step; a built workout gets its summary line and its list.
const BUILDER_TABS = { target: 'wb-tabs', title: 'QUICK OR CUSTOM', body: 'QUICK: muscles and time. CUSTOM: every setting, your routines and MAX OUT.' };
const BUILDER_BUILD = { target: 'wb-generate', title: 'BUILD WORKOUT', body: 'Builds it right here. Check the moves, then open it to start.' };
export const withBuilder = (steps, { tab = 'quick', built = false } = {}) => {
  if (built) {
    return [steps[0],
      { target: 'wb-summary', title: 'YOUR SETTINGS', body: 'Your build in one line. Tap it to change a setting and build again.' },
      { target: 'wb-built', title: 'YOUR WORKOUT', body: 'The moves it built. OPEN WORKOUT shows them with swaps, a warm-up and START.' }];
  }
  if (tab === 'quick') return [steps[0], BUILDER_TABS, ...['wb-muscles', 'wb-duration'].map((t) => steps.find((s) => s.target === t)).filter(Boolean), BUILDER_BUILD];
  return [steps[0], BUILDER_TABS, ...steps.slice(1).map((s) => (s.target === 'wb-generate' ? { ...s, ...BUILDER_BUILD } : s))];
};

// Cardio, simplified (switch simplify.cardio, CardioMode `simple`): RUN |
// MACHINE | ROUNDS tabs, the style chips, the goal (a distance that is a goal,
// not a limit; a time; a programme or an interval setup), the ghost. Effort
// and the rest moved into CUSTOMIZE. `goal` and `ghost`: whether those rows
// are on the page now (a tour lands on the RUN tab, which has both).
const CARDIO_SIMPLE = {
  'cm-method': { title: 'RUN, MACHINE, ROUNDS', body: 'Run outdoors on GPS, use a machine, or do fight rounds. One tab each.' },
  'cm-style': { title: 'STYLE', body: 'Steady or intervals. A machine picks its kind first. Rounds pick a format.' },
  'cm-goal': { title: 'GOAL, NOT A LIMIT', body: 'Slide to a distance. Reach it and the run keeps going. STOP ends it.' },
  'cm-ghost': { title: '👻 GHOST', body: 'Race your last or best run at this distance. Finish one first to make a ghost.' },
  'cm-options': { title: 'CUSTOMIZE', body: 'Effort, target time, half-mile calls and more. The line shows what is set.' },
};
const CARDIO_SIMPLE_ROUNDS_GOAL = { title: 'YOUR NUMBERS', body: 'CUSTOM rounds: set your own work, rest and round count here.' };
export const withCardio = (steps, { tab = 'run', goal = true, ghost = true } = {}) => steps.flatMap((s) => {
  if (s.target === 'cm-effort') {
    const out = [{ ...s, target: 'cm-style', ...CARDIO_SIMPLE['cm-style'] }];
    if (goal) out.push({ ...s, target: 'cm-goal', ...(tab === 'rounds' ? CARDIO_SIMPLE_ROUNDS_GOAL : CARDIO_SIMPLE['cm-goal']) });
    if (ghost && tab !== 'rounds') out.push({ ...s, target: 'cm-ghost', ...CARDIO_SIMPLE['cm-ghost'] });
    return out;
  }
  if (CARDIO_SIMPLE[s.target]) return [{ ...s, ...CARDIO_SIMPLE[s.target] }];
  return [s];
});

// The intro tour's hub part: it stands on the Fit hub, so the FIGHT MODE tab
// comes first, then the FIT MODE tab. No concept cards (a drop greets the
// athlete with its own pop-up).
const TOUR_HUB = [
  TAB_GO.fight,
  ...fightSide(),
  { screen: FIGHT, ...GHOST_DEMO },
  TAB_GO.fit,
  ...fitSide(),
  { screen: FIT, target: 'fit-cardio', title: '🗺️ RUN MAPS', body: 'Outdoor runs are mapped as you go. Find each one in PROGRESS → RUNS.' },
];

export const SCREEN_GUIDES = {
  home: [
    { target: null, title: '🏠 HOME', body: 'Your daily starting point. Close this guide, then tap the gold START.' },
    { target: 'home-level', title: 'LEVEL · RANK · STREAK', body: 'Workouts add XP. A full bar means a new level. 🔥 counts days in a row.' },
    { target: 'home-continue', title: 'CONTINUE', body: 'Your paused or last workout. START runs it again. New here? It picks one for you.' },
    { target: 'home-modes', title: 'FIT OR FIGHT', body: 'FIT MODE builds strength and cardio. FIGHT MODE builds striking skill. Tap one to open it.' },
    { target: 'home-arcade', title: 'TRAINING ARCADE', body: 'Real workouts as a game. Tap to pick a saga or jump to your next stage.' },
    { target: 'home-quick', title: 'QUICK ACCESS', body: QUICK_TOUR_BODY },
    GHOST_DEMO,
    { target: 'nav-tabs', title: 'THE FOUR TABS', body: 'HOME: today\'s pick. TRAIN: every workout. PROGRESS: stats and trophies. PROFILE: you and settings.' },
    { target: 'help-icon', title: '❓ LOST? TAP THIS ICON', body: 'Tap ? on any screen for a short guide to it.' },
  ],


  profile: [
    { target: null, title: '👤 YOUR PROFILE', body: 'Your fighter, your account and your settings. Here is what each button does.' },
    { target: 'pr-avatar', title: 'YOUR FIGHTER', body: 'Your avatar grows as you level up, from Rookie to Champion. Tap to see your level.' },
    { target: 'pr-stats', title: 'YOUR STATS', body: 'Your body details and answers. Tap a row to change it. Your goal shapes Home\'s pick.' },
    { target: 'pr-google', title: '🔐 GOOGLE SIGN-IN', body: 'Optional. Sign in with Google to save your progress to your account.' },
    { target: 'pr-pro', title: '👑 GO PRO', body: 'Opens the Pro page with plans and prices. Browsing never charges you. You always confirm first.' },
    { target: 'pr-settings', title: '⚙ SETTINGS', body: 'Weight units, sound and voice, and how strikes are called. All your settings live here.' },
    { target: 'pr-notifs', title: '🔔 NOTIFICATIONS', body: 'Workout reminders and streak nudges. Set the days, the time and quiet hours.' },
    { target: 'pr-replay', title: '🔁 REPLAY INTRO GUIDE', body: 'Runs the intro tour again. Replay it any time.' },
    { target: 'pr-social', title: 'FOLLOW TRAINING MODE', body: 'Our official Instagram and website, with news and clips. Both open outside the app.' },
    // Last, in the Profile guide and in the intro tour (the owner, 2026-12-05: "MAKE LAST").
    GAME_LINK_STEP,
  ],

  // The FULL walkthrough — runs after the questionnaire and from Profile →
  // "Replay intro guide", and nowhere else. It crosses screens: a step naming
  // a `screen` drives the app there first, so each feature is spotlighted on
  // its REAL button. Hosted by App.jsx — a guide rendered inside one screen
  // would unmount the instant it navigates away.
  // Beta AN-03 — the mandatory pass is a 4-step CORE (~30 seconds: Home's
  // top card → the Fit / Fight tabs → the tab bar → the ? icon) followed by an
  // OFFER step. NEXT on the offer continues into the full walk-every-mode
  // tour; ✕ starts training (the close path already marks the tour done).
  // Everything cut from the core is covered by each screen's own ? guide,
  // and the whole tour stays available under Profile → Replay Intro Guide.
  full_intro: [
    { screen: 'home', target: 'home-continue', title: '▶ START HERE', body: 'Your next workout lives here. After this tour, START runs it.' },

    { screen: 'fit_hub', target: 'mode-tabs', title: '🥊 FIT OR FIGHT', body: 'FIT MODE builds strength and cardio. FIGHT MODE builds striking. The tabs switch between them.' },
    { screen: 'fit_hub', target: 'nav-tabs', title: 'WHERE THINGS LIVE', body: 'HOME: today\'s pick. TRAIN: every workout. PROGRESS: stats and trophies. PROFILE: settings and sign-in.' },
    { screen: 'fit_hub', target: 'help-icon', title: '❓ LOST? LOOK HERE', body: 'The ? on any screen opens a short guide to it.' },

    { screen: 'fit_hub', target: null, title: '🎬 WANT THE FULL TOUR?', body: 'NEXT walks you through every tab and page. ✕ starts training now.' },

    // The grand tour walks the hub BY ITS TABS (the owner, 2026-12-05): the
    // FIGHT MODE tab, each discipline, each tile (PRACTICE and COMBAT
    // CONDITIONING open their pages), then the FIT MODE tab and its tiles.
    ...TOUR_HUB,

    { screen: 'home', target: 'home-arcade', title: '🕹 THE ARCADE GAME', body: 'Real workouts played like a retro game. Let us step inside.' },
    { screen: 'arcade', target: 'ar-carousel', title: 'THE CAMPAIGN SHELF', body: 'Each card is a saga with 10 stages and a boss.' },
    { screen: 'arcade_series', target: 'arc-ladder', title: 'THE STAGE LADDER', body: 'Climb from the bottom. Each stage is a workout. Clear one to unlock the next.' },

    { screen: 'home', target: null, title: '⚡ XP & LEVELS', body: XP_TOUR_BODY },
    // Back on Home for its two shortcuts, then Game Link LAST (the owner wrote
    // "MAKE LAST" over it, 2026-12-05).
    { screen: 'home', target: 'home-arcade', title: '🕹 ARCADE SHORTCUT', body: 'It picks up the saga you are climbing, or lets you pick one.' },
    { screen: 'home', target: 'home-quick', title: '⚡ QUICK ACCESS', body: QUICK_TOUR_BODY },
    { ...GAME_LINK_STEP, screen: 'profile' },
  ],

  // The everyday "?" on each screen — compact and single-screen. The full
  // cross-screen walkthrough above only runs after the questionnaire or from
  // Profile → Replay intro guide.

  // `campModal: true` steps open the current level's card so the guide can
  // highlight the REAL controls inside it (TrainingCampMap drives this from
  // onStep); the modal closes again on any step without the flag.
  training_camp: [
    { target: null, title: '🏕 TRAINING CAMP', body: '12 levels that build you to a title fight. Clear one to unlock the next.' },
    { target: 'tc-current', title: 'THE CAMP RAMP', body: 'Levels 1 to 6 build basics, then volume. The gold ring is where you are.' },
    { target: 'tc-current', title: 'PEAK, THEN FIGHT', body: 'Levels 7 to 9 are hardest. 10 and 11 ease off. 12 is the title fight.' },
    { target: 'tc-pips4', title: 'TWO SESSIONS A DAY', body: 'From level 4, each level has two sessions: S1 is skill, S2 is conditioning.' },
    { target: 'tc-pips4', title: 'WHY SPLIT THEM?', body: 'Skill first, while fresh. Best 4 to 8 hours apart. Both done ✓✓ clears the level.' },
    { target: 'tc-difficulty', campModal: true, title: 'PICK YOUR DIFFICULTY', body: 'Choose EASY, NORMAL or HARD. A clean easy session beats a sloppy hard one.' },
    { target: 'tc-archetype', campModal: true, title: '🥊 FIGHTING STYLE', body: 'Pressure, counter or well-rounded. It shapes your combos and footwork. Switch any time.' },
    { target: 'tc-readiness', campSheet: true, title: 'READINESS CHECK', body: 'A quick check before every session. Feeling rough? You get an easier one that still counts.' },
    { target: 'tc-readiness', campSheet: true, title: 'DANGER SIGNS', body: 'Dizziness, chest pain, sharp pain or concussion signs? Camp says REST. No penalty, no lost streak.' },
    { target: 'tc-belt', title: 'EARN THE BELT', body: 'Clear all 12 levels to win the belt. Every session also earns XP.' },
  ],

  programs: [
    { target: null, title: '📋 PROGRAMS', body: 'A program is a plan to follow, one day at a time.' },
    { target: 'pg-equipment', title: 'TRAIN WITH', body: 'Bodyweight, weights or both. It picks the exercises to match.' },
    { target: 'pg-continue', title: 'YOUR NEXT DAY', body: 'Your program and its next day. RESUME builds that day. You can edit it first.' },
    { target: 'pg-library', title: 'PROGRAM LIBRARY', body: 'Every plan, with its next day. Tap one to switch to it.' },
    { target: 'pg-more', title: 'MORE PROGRAMS', body: `Full plans with their own exercises, for Fit and Fight.${SHOW_PRO ? ' PRO plans are part of Pro.' : ''}` },
  ],

  // Crosses into the stage ladder for the last three steps (hosted by
  // App.jsx like full_intro); closing it lands back on the saga page.
  arcade_saga_select: [
    { screen: 'arcade', target: null, title: '🕹 TRAINING ARCADE', body: 'Workouts played as a game. Each saga is a story with stages and a boss.' },
    { screen: 'arcade', target: 'ar-carousel', title: 'CHOOSE YOUR SAGA', body: 'Swipe to browse sagas. Tap a card to open its stage ladder.' },
    { screen: 'arcade', target: 'ar-player', title: 'YOUR PLAYER BAR', body: 'Your arcade progress lives here: XP, badges and your active challenge.' },
    { screen: 'arcade', target: 'ar-code', title: '⚔️ CHALLENGE CODES', body: 'Got a code? Paste it to race that run. Clear a stage to make your own.' },
    { screen: 'arcade', target: null, title: 'HOW A STAGE WORKS', body: 'Every stage is a real workout. Each rep chips down its HP bar. Now, the ladder.' },
    { screen: 'arcade_series', target: 'arc-stage', title: '▶ ENTER A STAGE', body: 'Tap a stage to see its workout and star goals. ENTER STAGE starts it.' },
    { screen: 'arcade_series', target: 'arc-stars', title: '★ STAR RANKS', body: 'Finish fast for ★ to ★★★. The fastest fighters earn MYTHIC. Your best time is saved.' },
    { screen: 'arcade_series', target: 'arc-boss', title: '👑 THE BOSS', body: 'The last stage is the boss. Beat it for a trophy and double XP.' },
    { screen: 'arcade_series', target: 'arc-boss', title: '🔔 ANSWERING THE BELL', body: 'A boss fight starts with one tap. There is no menu or back button.' },
  ],

  fight_focus_setup: [
    { target: null, title: '🎯 FIGHT FOCUS', body: 'Coached rounds. Set difficulty and rounds, then start. The coach calls the work.' },
    { target: 'ff-difficulty', title: 'DIFFICULTY', body: 'How hard the coach pushes. Higher means harder rounds.' },
    { target: 'ff-steppers', title: 'BUILD YOUR ROUNDS', body: 'Rounds, length and rest. TOTAL shows the whole session.' },
    { target: 'ff-rush', title: '⚡ RUSH MODE', body: 'Optional. Sudden calls to go all-out, as often as you choose. Locked on in ghost challenges.' },
    { target: 'ff-ghost', title: '👻 GHOST BATTLES', body: 'Race a past run. MY BEST is yours, CODE is a friend\'s. Most verified strikes wins.' },
    { target: 'ff-start', title: 'START SESSION', body: 'The coach announces each round, and the timer runs it.' },
  ],

  combo_coach_setup: [
    { target: null, title: '⚡ COMBO COACH', body: 'The coach calls combos and you throw them. Set it up here.' },
    { target: 'cc-difficulty', title: 'DIFFICULTY', body: 'Starts at YOUR LEVEL. Higher means longer, harder combos. Tap another for today only.' },
    { target: 'cc-callstyle', title: 'NAMES OR NUMBERS', body: 'Hear "jab, cross" or "one, two". Tap to choose.' },
    { target: 'cc-callstyle', title: 'WHEN NUMBERS USE WORDS', body: 'Only punches have gym numbers. A combo with a kick, knee, slip or roll uses names.' },
    { target: 'cc-mode', title: 'MODE', body: 'TECHNICAL calls one strike at a time. COMBO calls full combinations. Not sure? Pick COMBO.' },
    { target: 'cc-steppers', title: 'ROUNDS & CADENCE', body: 'Rounds, rest, and how often combos are called. Lower cadence is faster.' },
    { target: 'cc-rush', title: '⚡ RUSH MODE', body: 'Optional. Sudden calls to go all-out mid-round, as often as you choose.' },
    { target: 'cc-start', title: 'START COMBOS', body: 'The first call comes in. React, throw, reset.' },
  ],

  workout_builder: [
    { target: null, title: '🔧 BUILD WORKOUT', body: 'Build a strength workout around what you want to train. Defaults give a balanced one.' },
    { target: 'wb-trainagain', title: '⚡ TRAIN AGAIN', body: 'Repeats your last workout with one more rep or a bit more weight. One tap.' },
    { target: 'wb-duration', title: 'DURATION', body: 'How long you have. The workout fits that time.' },
    { target: 'wb-difficulty', title: 'DIFFICULTY', body: 'Easy, Normal or Hard. It scales the reps, sets and rest.' },
    { target: 'wb-muscles', title: 'TARGET', body: 'Tap to pick the muscles to hit.' },
    { target: 'wb-equipment', title: 'EQUIPMENT', body: 'Bodyweight, Weighted or Hybrid. Pick what you really have.' },
    { target: 'wb-programming', title: 'SET SCHEME', body: 'Optional. AUTO picks the sets and reps. Or choose a fixed scheme like 5×5.' },
    { target: 'wb-cardio', title: 'ADD CARDIO', body: 'Optional. Add a run, intervals or Tabata to the end.' },
    { target: 'wb-generate', title: 'GENERATE WORKOUT', body: 'Builds your workout. You can change it before you start. SURPRISE ME picks muscles and gear.' },
    { target: 'wb-routines', title: 'SAVED ROUTINES', body: 'Your saved workouts, up to ten. Tap one to load it as you left it.' },
    { target: 'wb-maxout', title: 'MAX OUT', body: 'MAX OUT: five max-rep workouts. Your gear and difficulty pick the list and the level.' },
  ],

  // The generated list. Everything the athlete can do to a workout BEFORE
  // starting it lives here, which is why it gets its own guide rather than a
  // paragraph tacked onto the setup screen.
  fit_workout: [
    { target: null, title: '📋 YOUR WORKOUT', body: 'Your workout, built for you. Change anything, then tap START. Nothing counts until you start.' },
    { target: 'fw-legend', title: '↕ ↔ ⇄ ⛓ THE FOUR GESTURES', body: 'HOLD a row to move it. SWIPE to remove. TAP ⇄ to swap. DOUBLE-TAP ⛓ to link.' },
    { target: 'fw-row', title: 'TAP THE NAME', body: 'Tap a name for a demo, cues, mistakes and easier versions.' },
    { target: 'fw-row', title: 'LAST TIME · YOUR HISTORY', body: 'A line under each move shows last time and today\'s target. Tap it for your history.' },
    { target: 'fw-row', title: 'REMOVE & PUT BACK', body: 'Swiped one by mistake? Tap the gold UNDO. It waits until you move another row.' },
    { target: 'fw-legend', title: '⛓ SUPERSETS & CIRCUITS', body: 'Double-tap ⛓, then tap another move. Two is a SUPERSET, three or more a CIRCUIT.' },
    { target: 'fw-legend', title: 'NO REST BETWEEN', body: 'Linked moves run back to back. Rest comes once, after each round. ✕ unlinks.' },
    { target: 'fw-row', title: 'SETS · REPS · REST', body: 'The number on the right is sets × reps, like 4 × 8. Tap it to change it.' },
    { target: 'fw-actions', title: 'REGENERATE · SAVE ROUTINE', body: 'REGENERATE builds a new workout from the same settings. SAVE ROUTINE keeps this one.' },
    { target: 'fw-warmup', title: 'WARM-UP', body: 'Pick OFF, 5 or 10 minutes first. It pays no XP. SKIP jumps straight in.' },
    { target: 'fw-start', title: '▶ START', body: 'Starts the warm-up if it is on, then the coach calls every rep.' },
  ],

  // The guided player. Two things here are genuinely new to a first-timer:
  // the WORKOUT MAP (you are not locked into the order) and the chain pill.
  fit_guided: [
    { target: null, title: '🏋 GUIDED WORKOUT', body: 'The coach runs the session: names each move, counts reps, times your rest.' },
    { target: 'fg-header', title: 'WHERE YOU ARE', body: 'Shows which exercise and set you are on. The bar fills as you go.' },
    { target: 'fg-name', title: 'TAP THE NAME MID-SET', body: 'Forgot the form? Tap the name for cues and a demo. Your set waits.' },
    { target: 'fg-display', title: 'THE COUNT', body: 'The coach counts reps aloud, or seconds on holds. Done early? Tap SET DONE.' },
    { target: 'fg-adjust', title: 'ADJUST · SETS, REPS, REST', body: 'Tap the gold pill between sets to change sets, reps or rest.' },
    { target: 'fg-controls', title: 'CLOCK KEEPS RUNNING', body: 'Leave the app and a floating window keeps your set running, on supported phones.' },
    { target: 'fg-controls', title: 'REWIND AND PAUSE', body: '⟲ replays the last set. ⏸ pauses everything. Leaving the app pauses, unless the floating window is up.' },
    { target: 'fg-controls', title: 'SKIP', body: 'SKIP SET jumps ahead. SKIP EXERCISE moves on, and UNDO brings it back.' },
    { target: 'fg-controls', title: '■ STOP', body: 'STOP asks first, then ends the session. What you finished still counts.' },
    { target: 'fg-map', title: '≡ THE WORKOUT MAP', body: 'Swipe this tab up, or tap it. The workout pauses. Tap any exercise to start it.' },
    { target: 'fg-map', title: 'MOVE OR SKIP', body: 'HOLD and DRAG to move an exercise. HOLD and SWIPE to skip it.' },
    { target: 'fg-map', title: 'WHEN AN EXERCISE FINISHES', body: 'The map slides up by itself. Tap ▶ START on the glowing exercise, or pick another.' },
    { target: 'fg-header', title: '⛓ INSIDE A CHAIN', body: 'Linked moves show a ⛓ pill. No rest between them. Rest comes after each round.' },
  ],

  // Quick Mission: the card, GEAR, TIME and the library row. The setup screen
  // drops the qm-adjust step while the card is closed (ADJUST sits on the
  // open card) and qm-surprise while a library mission is on it.
  quick_mission_setup: [
    { target: null, title: '⏱️ QUICK MISSION', body: 'A quick workout without planning. Set your gear and time, then START.' },
    { target: 'qm-card', title: "TODAY'S QUICK MISSION", body: 'The workout START runs. It changes as you slide the time or pick gear.' },
    { target: 'qm-expand', title: 'SEE ALL', body: 'Opens every move and ADJUST. SHOW LESS folds it back.' },
    { target: 'qm-adjust', title: 'ADJUST', body: 'Set level, focus and an optional cardio finisher. Then tap DONE.' },
    { target: 'qm-adjust', title: 'LEVEL', body: 'It starts at YOUR LEVEL. Pick easy, medium, hard or advanced for today.' },
    { target: 'qm-start', title: 'START', body: 'Runs exactly the workout on the card, timer, coach and all.' },
    { target: 'qm-surprise', title: 'SURPRISE', body: 'A different workout, same gear and time. Your saved picks stay put.' },
    { target: 'qm-gear', title: 'GEAR', body: 'Bodyweight needs nothing. Weighted uses a dumbbell or kettlebell, sets end on DONE. Hybrid mixes both.' },
    { target: 'qm-time', title: 'TIME', body: '5 to 60 minutes. Slide to the time you have. The workout is built to fit.' },
    { target: 'qm-library', title: 'MISSION LIBRARY', body: 'Ready-made workouts, like Murph. Tap one, then START it or PUT ON CARD.' },
  ],

  // Quick Mission v2 (data/qmV2): the same steps, with the library's launch
  // missions, their swaps and GUIDED · AT YOUR PACE.
  quick_mission_setup_v2: [
    { target: null, title: '⏱️ QUICK MISSION', body: 'A quick workout without planning. Set your gear and time, then START.' },
    { target: 'qm-card', title: "TODAY'S QUICK MISSION", body: 'The workout START runs. It changes with time and gear. ‹ TODAY returns from a library pick.' },
    { target: 'qm-expand', title: 'SEE ALL', body: 'Shows every move and ADJUST. Library moves have a swap icon. Swaps cost no XP.' },
    { target: 'qm-adjust', title: 'ADJUST', body: 'Set level, focus, run mode and an optional cardio finisher. Then tap DONE.' },
    { target: 'qm-adjust', title: 'LEVEL', body: 'Starts at YOUR LEVEL. Pick another for today. Library missions keep their own levels.' },
    { target: 'qm-how', title: 'GUIDED · AT YOUR PACE', body: 'GUIDED: the coach calls every move. AT YOUR PACE: moves and a timer, no coach voice.' },
    { target: 'qm-start', title: 'START', body: 'Runs exactly the workout on the card, GUIDED or AT YOUR PACE.' },
    { target: 'qm-surprise', title: 'SURPRISE', body: 'A different workout, same gear and time. Your saved picks stay put.' },
    { target: 'qm-gear', title: 'GEAR', body: 'Bodyweight needs nothing. Weighted uses a dumbbell or kettlebell, sets end on DONE. Hybrid mixes both.' },
    { target: 'qm-time', title: 'TIME', body: '5 to 60 minutes. Slide to the time you have. The workout is built to fit.' },
    { target: 'qm-library', title: 'MISSION LIBRARY', body: 'Ready-made workouts, like Murph. Tap one, then START it or PUT ON CARD.' },
    { target: 'qm-library', title: 'MAX OUT', body: 'MAX OUT: max reps on each move, then switch.' },
  ],

  // Quick Mission with the workout card (switch fitCard, fit-challenge/FitCardSetup).
  quick_mission_card: [
    { target: null, title: '⏱️ QUICK MISSION', body: 'A quick workout without planning. Set your gear and time, then START.' },
    { target: 'fc-card', title: 'THE WORKOUT CARD', body: 'What START runs. A fresh, balanced deal each day. ‹ TODAY brings it back.' },
    { target: 'fc-deal', title: 'SHUFFLE · CHOOSE', body: 'SHUFFLE deals new moves. CHOOSE opens ready-made and saved workouts.' },
    { target: 'fc-rounds', title: 'ROUNDS', body: 'Built for your time. + adds a round, − takes one off. Time and XP follow.' },
    { target: 'fc-expand', title: 'SEE ALL', body: 'Shows every move and its swap, plus ADJUST. SHOW LESS folds it back.' },
    { target: 'fc-adjust', title: 'ADJUST · PULL-UP BAR', body: 'Level, focus and run mode. No pull-up bar? Switch it off for stand-in moves.' },
    { target: 'fc-adjust', title: 'ROWS ON A TABLE', body: 'Rows marked "table or low bar" need a sturdy table.' },
    { target: 'fc-how', title: 'GUIDED · AT YOUR PACE', body: 'GUIDED: the coach calls every move. AT YOUR PACE: moves and a timer, no coach voice.' },
    { target: 'fc-checkoff', title: 'CHECK-OFF', body: 'At your pace, tick each move as you go. Off, tap ROUND after each round.' },
    { target: 'fc-start', title: 'START', body: 'Runs exactly the workout on the card. The XP is paid once, when it ends.' },
    { target: 'fc-gear', title: 'GEAR', body: 'Bodyweight needs nothing. Weighted uses a dumbbell or kettlebell, sets end on DONE. Hybrid mixes both.' },
    { target: 'fc-time', title: 'TIME', body: '5 to 60 minutes. Slide to your time and the card rebuilds to fit.' },
    { target: 'fc-bonus', title: 'BONUS TRAINING', body: 'Optional extras, not counted in totals or XP. CARDIO COOL-DOWN adds an easy 10-minute walk.' },
    { target: 'fc-workouts', title: 'YOUR WORKOUTS', body: 'Every workout you finished. Tap a card workout to put it back on the card.' },
  ],

  combat_conditioning_setup: [
    { target: null, title: '🔥 COMBAT CONDITIONING', body: 'Fight-pace circuits that build your stamina. Pick one and go.' },
    { target: 'ccs-discipline', title: 'YOUR DISCIPLINE', body: 'The same pick as the Fight hub. The drills lean toward it.' },
    { target: 'ccs-style', title: 'PICK A CIRCUIT', body: 'Each circuit is a full workout. Tap one and it is ready to start.' },
    { target: 'ccs-warmup', title: 'WARM-UP INCLUDED', body: 'Every circuit opens with a warm-up, 5 minutes unless changed. The time counts it.' },
    { target: 'ccs-customize', title: 'CUSTOMIZE (OPTIONAL)', body: 'Change the intensity, gear, warm-up or timing. WARM-UP: OFF, 5, 10 or 15 minutes.' },
    { target: 'ccs-workouts', title: 'WORKOUTS', body: 'Every drill this circuit runs, in order. Tap it for reps, seconds and demos.' },
    { target: 'ccs-start', title: 'START CIRCUIT', body: 'Once a circuit is picked, this starts it. The coach calls each drill and counts reps.' },
  ],

  // FIGHT ROUNDS (simplify.fightRounds): only rows that are always on the screen.
  fight_rounds_setup: [
    { target: null, title: '⏱ FIGHT ROUNDS', body: 'One round timer for bag, pads or sparring. The coach is yours to switch on.' },
    { target: 'fr-discipline', title: 'YOUR DISCIPLINE', body: 'Boxing, Kickboxing, Muay Thai or MMA. The same pick as the Fight hub.' },
    { target: 'fr-coach', title: 'COACH OFF OR ON', body: 'OFF: just the timer. ON: it calls the combos or sets a focus each round.' },
    { target: 'jt-steppers', title: 'YOUR ROUNDS', body: 'Rounds, round length and rest. Tap a number to type it. Length is in minutes.' },
    { target: 'ff-ghost', title: '👻 GHOST BATTLES', body: 'Race a past run: MY BEST or a friend\'s CODE. The coach comes on.' },
    { target: 'jt-start', title: 'START', body: 'The bell starts round one. Pause, skip or end any time from the timer.' },
  ],

  just_train_setup: [
    { target: null, title: '⏱ JUST TRAIN', body: 'A plain round timer for bag, pads or sparring. Just the bell, no coach.' },
    { target: 'jt-presets', title: 'SAVED PRESETS', body: 'Common setups. Tap one to load it, or save your own.' },
    { target: 'jt-steppers', title: 'YOUR ROUNDS', body: 'Rounds, round length and rest. Tap a number to type it. Length is in minutes.' },
    { target: 'jt-rush', title: '⚡ RUSH MODE', body: 'Optional. Adds sudden calls to go all-out. The coach only talks when this is on.' },
    { target: 'jt-start', title: 'START TIMER', body: 'The bell starts round one. Pause, skip or end any time from the timer.' },
  ],

  cardio_mode: [
    { target: null, title: '🏃 CARDIO MODE', body: 'Pick how you move and how hard, then START. We set your pace.' },
    { target: 'cm-method', title: 'ACTIVITY', body: 'Run outdoors on GPS, use a machine, or do fight rounds. Tap to pick.' },
    { target: 'cm-effort', title: 'EFFORT', body: 'Run or machine: easy, normal or hard. Rounds: FIGHT ROUNDS, TABATA or CUSTOM.' },
    { target: 'cm-options', title: 'CUSTOMIZE', body: 'Optional extras like distance, intervals or a ghost to race. The line shows what is set.' },
    { target: 'cm-presets', title: 'QUICK START', body: 'One tap starts it: 20-minute treadmill intervals, a 3-mile run or Tabata.' },
    { target: 'cm-start', title: 'START', body: 'Starts your run or timer, with pace coaching.' },
    { target: null, title: '🗺️ YOUR ROUTE IS RECORDED', body: 'On a GPS run the map draws your route. Green is on pace, orange is behind.' },
    { target: null, title: 'WHERE YOUR RUNS LIVE', body: 'Logged runs go to PROGRESS → RUNS. Routes stay on this device.' },
  ],

  combat_conditioning_active: [
    { target: null, title: '🔥 COMBAT CONDITIONING', body: 'Your live circuit. The coach calls every drill. Here is what each part does.' },
    { target: 'cca-title', title: 'SESSION TITLE', body: 'Your circuit\'s name, so you know which one you are running.' },
    { target: 'cca-status', title: 'STYLE, DISCIPLINE & ROUND', body: 'Your circuit style and difficulty, plus which round you are on.' },
    { target: 'cca-volume', title: '🔊 SOUND', body: 'Tap for the volume mixer. Voice and music have their own sliders.' },
    { target: 'cca-volume', title: 'CLOCK KEEPS RUNNING', body: 'Leave the app and a floating window keeps your round running, on supported phones.' },
    { target: 'cca-ring', title: 'THE TIMER', body: 'The ring counts down each work or rest period. Red is WORK, blue is REST.' },
    { target: 'cca-drillcard', title: 'DRILL CARD', body: 'The drill, its demo and its reps or time. Red text is a safety note.' },
    { target: 'cca-ring', title: 'REPS COUNTED FOR YOU', body: 'The coach counts every rep aloud and moves on by itself. DONE only ends early.' },
    { target: 'cca-rewind', title: '⏪ REWIND', body: 'Goes back to redo the previous drill.' },
    { target: 'cca-pause', title: '⏸ PLAY / PAUSE', body: 'Pauses the timer and coach. Leaving the app pauses too, unless the floating window is up.' },
    { target: 'cca-skip', title: '⏭ SKIP', body: 'Jumps to the next drill or round.' },
    { target: 'cca-stop', title: '■ STOP', body: 'Ends the session after you confirm. Drills you finished still count.' },
    { target: 'cca-back', title: '‹ BACK BUTTON', body: 'The top-left arrow works like STOP. It asks first.' },
  ],

  quick_mission_active: [
    { target: null, title: '⏱️ QUICK MISSION', body: 'The coach leads. In the brief, AT YOUR PACE INSTEAD restarts it without the coach.' },
    { target: 'qma-title', title: 'MISSION TITLE', body: 'Your mission\'s name, so you know which session this is.' },
    { target: 'qma-status', title: 'ROUND, TYPE & DIFFICULTY', body: 'Your round, workout type and difficulty, as set on the last screen.' },
    { target: 'qma-volume', title: '🔊 SOUND', body: 'Tap for the volume mixer. Voice and music have their own sliders.' },
    { target: 'qma-volume', title: 'CLOCK KEEPS RUNNING', body: 'Leave the app and a floating window keeps your round running, on supported phones.' },
    { target: 'qma-ring', title: 'THE TIMER', body: 'The ring counts down work and rest. Gold is WORK, blue is REST.' },
    { target: 'qma-ring', title: 'MAX SETS', body: 'On a MAX set, do clean reps until form breaks. Tap DONE, then enter your reps.' },
    { target: 'qma-exercisecard', title: 'EXERCISE CARD', body: 'Your current exercise, or the next one during rest. It flags a FINISHER.' },
    { target: 'qma-rewind', title: '⏪ REWIND', body: 'Goes back to redo the previous exercise.' },
    { target: 'qma-pause', title: '⏸ PLAY / PAUSE', body: 'Pauses the timer and coach. Leaving the app pauses too, unless the floating window is up.' },
    { target: 'qma-skip', title: '⏭ SKIP', body: 'Jumps to the next exercise or round.' },
    { target: 'qma-stop', title: '■ STOP', body: 'Ends the mission after you confirm. Exercises you finished still count.' },
    { target: 'qma-back', title: '‹ BACK BUTTON', body: 'The top-left arrow works like STOP. It asks first.' },
  ],
};

// The hubs' own "?" (hosted by App.jsx, because a tab step switches the
// screen): every step, both concept cards included. The host drops a concept
// step while no drop is live (see hubGuide).
SCREEN_GUIDES.fit_hub = hubGuide('fit', { fitConcept: true, fightConcept: true });
SCREEN_GUIDES.fight_hub = hubGuide('fight', { fitConcept: true, fightConcept: true });

// Home and the intro tour while the week streak is on (retention feature 1,
// data/retentionFlags `weeks`): the header's chip is the week streak, and the
// top card is TODAY'S BOUT, with its daily bonus and its done state.
const WEEKS_HOME = {
  'home-level': {
    title: 'LEVEL · RANK · WEEK STREAK',
    body: 'Workouts fill the bar. 🔥 counts weeks you hit your target. 1UP saves a short week.',
  },
  'home-continue': {
    title: 'TODAY\'S BOUT',
    body: 'Today\'s pick, kept all day. Finish it from START for +25 XP, once a day.',
  },
};
SCREEN_GUIDES.home_weeks = SCREEN_GUIDES.home.map((s) => (WEEKS_HOME[s.target] ? { ...s, ...WEEKS_HOME[s.target] } : s));

// POWER, RUSTY and REVIVE (data/retentionFlags `power`): two beats after the
// header's step, each showing the real RUSTY pop-up as an example
// (shared/guideDemos.js): the fighter covered in dust, then the same card
// mid-REVIVE with the dust blown off.
export const RUSTY_DEMO_STEPS = [
  { target: 'guide-demo', demo: 'rusty', title: '⚡ POWER · RUSTY', body: 'Power drains while you rest. A month away and your fighter turns rusty.' },
  { target: 'guide-demo', demo: 'revive', title: '✨ REVIVE', body: 'Finish one session to revive it to full. Nothing you earned is lost.' },
];
const withPower = (steps) => {
  const i = steps.findIndex((s) => s.target === 'home-level');
  return [...steps.slice(0, i + 1), ...RUSTY_DEMO_STEPS, ...steps.slice(i + 1)];
};
SCREEN_GUIDES.home_power = withPower(SCREEN_GUIDES.home);
SCREEN_GUIDES.home_weeks_power = withPower(SCREEN_GUIDES.home_weeks);

// Training Camp with the path's stars (data/retentionFlags `path`): two
// centred steps after the belt's, the owner's star rule in plain words
// (data/campStars): the stars, then the one extra condition of a split level
// (level 4 up: Session 2 four to eight hours after Session 1, data/campStars
// S2_GAP_MIN_MS and S2_GAP_MAX_MS; test-camp-stars checks the words against
// them). Switch off: the camp's guide as before.
SCREEN_GUIDES.training_camp_stars = [
  ...SCREEN_GUIDES.training_camp,
  {
    target: null,
    title: '★ LEVEL STARS',
    body: 'Up to 3 stars a level. ★ a clear. ★★ every round verified. ★★★ every round to the bell.',
  },
  {
    target: null,
    title: '★★★ SPLIT LEVELS',
    body: '★★★ on a split level: Session 2 four to eight hours after Session 1.',
  },
];

// Home's shortcut row with the favourites switch on (data/favorites): the
// three tiles follow what the athlete trains most, so the step says only that.
export const FAVORITES_QUICK_BODY = 'Shortcuts to what you trained most last week.';
export const withFavorites = (steps) => steps.map((s) => (s.target === 'home-quick'
  ? { ...s, body: FAVORITES_QUICK_BODY }
  : s));

// The simplified Home (switch simplify.home) has no shortcut row until the
// athlete has been around a while (data/favorites goTosReady): no step for it.
export const withoutQuick = (steps) => steps.filter((s) => s.target !== 'home-quick');

// Home's "?" for the switches that are on (each switch off: as before).
export const homeGuide = ({ weeks = false, power = false, favorites = false, ghostStakes = false, quick = true } = {}) => {
  const steps = weeks ? (power ? SCREEN_GUIDES.home_weeks_power : SCREEN_GUIDES.home_weeks)
    : (power ? SCREEN_GUIDES.home_power : SCREEN_GUIDES.home);
  const fav = favorites ? withFavorites(steps) : steps;
  const all = ghostStakes ? withGhostStakes(fav) : fav;
  return quick ? all : withoutQuick(all);
};
SCREEN_GUIDES.full_intro_weeks = SCREEN_GUIDES.full_intro.map((s) => {
  if (s.screen === 'home' && s.target === 'home-continue') {
    return { ...s, title: '▶ TODAY\'S BOUT', body: 'Today\'s pick, kept all day. Finish it from START for +25 XP, once a day.' };
  }
  if (s.screen === 'home' && s.target === null && /🔥 streak/.test(s.body)) {
    return { ...s, body: s.body.replace(XP_DAY_STREAK, XP_WEEK_STREAK) };
  }
  return s;
});

// The arcade ladder's own "?" (ArcadeSeriesDetail): the saga's name, then the
// ladder and a stage lit in place, then the guide changes screen (`screen`
// tells the host which replica to show: the real path and difficulty modal,
// then the timer page) and the athlete lands back on the ladder when it ends.
// The saga's story blurb is not read out here: it is long, and this card is a
// how-to.
export const arcadeHowTo = (series) => [
  { target: null, title: String(series?.title || 'SAGA').toUpperCase(), body: 'Climb the stages, then beat the boss. Here is how it works.' },
  { target: 'arc-ladder', center: true, title: '🪜 THE LADDER', body: 'Climb stage by stage. Clear one to unlock the next.' },
  { target: 'arc-stage', title: '📋 STAGE', body: 'Tap a stage to open its mission briefing, then ENTER STAGE to set it up.' },
  ...(series?.v2Campaign ? [{ target: 'ht-select', screen: 'select', title: '⚙ PATH & DIFFICULTY', body: 'Pick a PATH: FIT, FIGHT or FULL ARC. Pick a DIFFICULTY. Then START.' }] : []),
  { target: 'ht-timer', screen: 'timer', title: '⏱️ THE TIMER', body: 'Work and rest rounds run here, with live coach calls. WORK is push, REST is breathe.' },
  { target: 'ht-volume', screen: 'timer', title: '🔊 VOLUME', body: 'Tap the speaker (top-right) to raise or lower the coach cues mid-round.' },
  { target: 'ht-controls', screen: 'timer', title: '🎛 CONTROLS', body: 'PAUSE / RESUME · SKIP to jump a round · END to stop the session early.' },
  { target: 'ht-back', screen: 'timer', title: '‹ BACK', body: 'The back arrow leaves the session and returns you to the ladder any time.' },
];

// ── The simplified first run (switch simplify.onboarding) ───────────────────
// The 11-step intro tour does not run: each screen shows one short tip the
// first time it is reached (data/firstTips, shared/FirstTip.jsx), then never
// again. Keyed by the app screen. Never blocks: GOT IT, or just carry on.
export const FIRST_TIPS = {
  home: { title: '▶ YOUR WORKOUT', body: 'Today\'s workout. One tap on START and you\'re training. Fit and Fight hold the rest.' },
  fit_hub: { title: '💪 FIT MODE', body: 'Strength and cardio. START runs the top card. Tap ? on any screen for help.' },
  fight_hub: { title: '🥊 FIGHT MODE', body: 'Fight Rounds is your timer. Camp and Practice teach you, step by step.' },
  arcade: { title: '🕹 TRAINING ARCADE', body: 'Each card is a saga with 10 stages and a boss.' },
  progress: { title: '📈 YOUR PROGRESS', body: 'Workouts earn XP and raise your level. Stats, trophies and run maps live here.' },
  profile: { title: '👤 YOUR PROFILE', body: 'Add your name, age and weight when you like. Game Link and settings live here.' },
  // Setup pages: the card sits at the top (`top`), clear of START. One `id`
  // shared by screens that are one feature, so it shows once for all of them.
  qm_setup: { top: true, title: '⚡ QUICK MISSION', body: 'Slide your time and level. START runs the mission shown.' },
  fit_setup: { top: true, title: '🛠 WORKOUT MAKER', body: 'Pick muscles and time, then build it. CUSTOM has every setting.' },
  programs: { top: true, title: '📅 PROGRAMS', body: 'Plans you follow week to week. Pick one to start its next day.' },
  cardio_mode: { top: true, title: '🏃 CARDIO', body: 'A GPS run, a machine or fight rounds. Pick one, then START.' },
  setup: { id: 'rounds', top: true, title: '⏱ FIGHT ROUNDS', body: 'Set your rounds, then START. Switch the coach on for calls.' },
  just_train: { id: 'rounds', top: true, title: '⏱ FIGHT ROUNDS', body: 'Set your rounds, then START. Switch the coach on for calls.' },
  combo_setup: { id: 'rounds', top: true, title: '⏱ FIGHT ROUNDS', body: 'Set your rounds, then START. Switch the coach on for calls.' },
  cc_setup: { top: true, title: '🔥 FIGHT CONDITIONING', body: 'Pick a circuit, then START CIRCUIT. A warm-up comes first.' },
  training_camp: { top: true, title: '🏕 TRAINING CAMP', body: '12 levels to a title fight. Tap the gold ring to open yours.' },
  practice: { id: 'practice', top: true, title: '🥋 PRACTICE', body: 'Learn one move at a time. DRILL IT to try it.' },
  practice_starthere: { id: 'practice', top: true, title: '🥋 PRACTICE', body: 'Learn one move at a time. DRILL IT to try it.' },
};
// The new intro (Profile's INTRO GUIDE under the switch): the tips above, one
// screen after another, in this order. It replaces the old 11-step tour; what
// that tour said is folded into the tips (the ? help, XP and levels, run maps,
// Game Link, the arcade's stages and boss).
export const FIRST_INTRO = ['home', 'fit_hub', 'qm_setup', 'fit_setup', 'programs', 'cardio_mode', 'fight_hub', 'setup', 'training_camp', 'practice', 'cc_setup', 'arcade', 'progress', 'profile'];
// Profile's "?" under the switch: INTRO GUIDE replays that walkthrough.
export const withOnboarding = (steps) => steps.map((s) => (s.target === 'pr-replay'
  ? { ...s, title: '🔁 INTRO GUIDE', body: 'Walks you through each screen\'s tip again, one by one.' }
  : s));
