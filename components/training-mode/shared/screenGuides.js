// Step scripts for the ⓘ ScreenGuide walkthroughs — one entry per screen.
// Each step: { target: data-guide value (null = centered intro card), title, body }.
// Tone: direct "this is / choose this if…" per the product owner's script.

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

const GAME_LINK_STEP = { target: 'pr-gamelink', title: '🎮 GAME LINK', body: 'Your rank and XP will power your fighter in our coming game. Tap to learn more.' };
// The ghost challenge, shown for real (shared/guideDemos.js, GuideDemo.jsx):
// the classic reveal, or with the `ghostStakes` switch on, the stakes modal
// (withGhostStakes). One line for each answer.
const GHOST_DEMO = { target: 'guide-demo', demo: 'ghost', title: '👻 GHOST CHALLENGE', body: 'A past session returns.\nACCEPT: race it for bonus XP.\nNOT NOW: it waits, bonus shrinks.' };
export const GHOST_STAKES_BODY = 'A past session dares you.\nFIGHT: XP even if you lose.\nDECLINE: lose a little XP.';
export const withGhostStakes = (steps) => steps.map((st) => (st.demo === 'ghost' ? { ...st, demo: 'ghost_stakes', body: GHOST_STAKES_BODY } : st));
const QUICK_TOUR_BODY = 'Three one-tap shortcuts: Quick Mission, Just Train and Combat Conditioning.';

// A page's own steps, opened from its hub tile. Each reuses the page's
// existing "?" anchors. Not here, on purpose: TRAINING CAMP (its first visit
// opens the PAR-Q health check over the page) and QUICK MISSION (its anchors
// change with the workout-card switch, and its page deals a mission on open).
export const PAGE_TOURS = {
  practice: { screen: 'practice', hub: 'fight_hub', steps: [
    { target: 'pm-upnext', title: 'UP NEXT', body: 'Your next move. DRILL IT runs a short drill; CUES shows how it is done.' },
    { target: 'pm-group', title: 'EVERY MOVE', body: 'Every move of your discipline, in order. Tap one to watch and learn it.' },
    { target: 'pm-combo', title: 'COMBO COACH', body: 'Learned a few? This takes your moves into Combo Coach.' },
  ] },
  combat_conditioning: { screen: 'cc_setup', hub: 'fight_hub', steps: [
    { target: 'ccs-discipline', title: 'YOUR DISCIPLINE', body: 'The same pick as the Fight hub. The drills lean toward it.' },
    { target: 'ccs-style', title: 'PICK A CIRCUIT', body: 'Each circuit is a full workout. Tap one and it is ready to start.' },
    { target: 'ccs-start', title: 'START CIRCUIT', body: 'Once a circuit is picked, this starts it. The coach calls every drill.' },
  ] },
  just_train: { screen: 'just_train', hub: 'fight_hub', steps: [
    { target: 'jt-presets', title: 'PRESETS', body: 'Common setups. Tap one to load it, or save your own.' },
    { target: 'jt-steppers', title: 'YOUR ROUNDS', body: 'Rounds, round length and rest. Tap a number to type it.' },
    { target: 'jt-start', title: 'START TIMER', body: 'The bell starts round one.' },
  ] },
  fight_focus: { screen: 'setup', hub: 'fight_hub', steps: [
    { target: 'ff-steppers', title: 'BUILD YOUR ROUNDS', body: 'Rounds, length and rest. TOTAL shows the whole session.' },
    { target: 'ff-start', title: 'START SESSION', body: 'The coach announces each round, and the timer runs it.' },
  ] },
  combo_coach: { screen: 'combo_setup', hub: 'fight_hub', steps: [
    { target: 'cc-callstyle', title: 'NAMES OR NUMBERS', body: 'Hear "jab, cross" or "one, two". Tap to choose.' },
    { target: 'cc-steppers', title: 'ROUNDS & CADENCE', body: 'Rounds, rest, and how often combos are called. Lower cadence is faster.' },
    { target: 'cc-start', title: 'START COMBOS', body: 'The first call comes in. React, throw, reset.' },
  ] },
  build_workout: { screen: 'fit_setup', hub: 'fit_hub', steps: [
    { target: 'wb-duration', title: 'DURATION', body: 'How long you have. The workout fits that time.' },
    { target: 'wb-muscles', title: 'TARGET', body: 'Tap to pick the muscles to hit.' },
    { target: 'wb-generate', title: 'GENERATE', body: 'Builds your workout. You can change it before you start.' },
  ] },
  programs: { screen: 'programs', hub: 'fit_hub', steps: [
    { target: 'pg-equipment', title: 'TRAIN WITH', body: 'Bodyweight, weights or both. It picks the exercises to match.' },
    { target: 'pg-library', title: 'PROGRAM LIBRARY', body: 'Every plan, with its next day. Tap one to switch to it.' },
  ] },
  cardio: { screen: 'cardio_mode', hub: 'fit_hub', steps: [
    { target: 'cm-method', title: 'ACTIVITY', body: 'Run outdoors on GPS, use a machine, or do fight rounds. Tap to pick.' },
    { target: 'cm-effort', title: 'EFFORT', body: 'Easy, normal or hard. We set the pace for you.' },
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
  ...(concept ? [{ screen: FIGHT, target: 'fight-concept', title: '🎮 CONCEPT PROGRAMS', body: 'Train like your favourite game or anime hero. Tap the card to open it.' }] : []),
];
const fitSide = ({ concept = false } = {}) => [
  { screen: FIT, target: 'fit-today', title: '🎯 QUICK MISSION', body: 'Today\'s quick workout, picked for you. START shows it first, then runs it.' },
  { screen: FIT, target: 'fit-builder', tap: 'in', title: '🛠 BUILD WORKOUT', body: 'Pick muscles, gear and time, and it builds the workout for you.' },
  ...pageSteps('build_workout', true),
  { screen: FIT, target: 'fit-programs', tap: 'in', title: '📋 PROGRAMS', body: 'Follow a plan day by day. It remembers which day is next.' },
  ...pageSteps('programs', true),
  { screen: FIT, target: 'fit-cardio', tap: 'in', title: '❤ CARDIO', body: 'Runs, machines and rounds, with pace coaching and a target you set.' },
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
export const hubGuide = (start, { fitConcept = false, fightConcept = false } = {}) => {
  const other = start === 'fit' ? 'fight' : 'fit';
  const side = (k) => (k === 'fit' ? fitSide({ concept: fitConcept }) : fightSide({ concept: fightConcept }));
  return [
    TAB_HERE[start],
    ...side(start),
    TAB_GO[other],
    ...side(other),
    { screen: other === 'fit' ? FIT : FIGHT, target: 'help-icon', title: '❓ ANY SCREEN', body: 'Tap ? on any screen for a short guide to it.' },
  ];
};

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
    { target: null, title: '🏠 HOME', body: 'Your daily command center. If you only ever press one thing, make it the gold START at the top (once this guide is closed) — everything else on this screen is a way to choose something different.' },
    { target: 'home-level', title: 'LEVEL · RANK · STREAK', body: 'Every finished workout adds XP and fills the bar. Fill it and you level up and climb the ranks. The 🔥 number is how many days in a row you\'ve trained.' },
    { target: 'home-continue', title: 'CONTINUE', body: 'The session you paused, or the last one you started — START runs it again with the same settings. A program moves on to its next day. New here? It shows a workout picked for you instead. A quick mission marked AT YOUR PACE runs the moves and a timer, no coach voice.' },
    { target: 'home-modes', title: 'FIT OR FIGHT', body: 'The two sides of Training Mode. FIT MODE builds strength and cardio; FIGHT MODE builds striking skill. Everything else in the app lives inside one of these.' },
    { target: 'home-arcade', title: 'TRAINING ARCADE', body: 'Real workouts played like a game — sagas with stages and a boss at the end. Clear a stage to unlock the next. While you are climbing a saga or the camp, the banner names your next stage; tap it to go straight there. A new campaign glows here in its first week, and the next one shows as COMING SOON two weeks before it starts.' },
    { target: 'home-quick', title: 'QUICK ACCESS', body: 'Three shortcuts for when you know what you want: an instant Quick Mission, the Just Train round timer, and Combat Conditioning.' },
    GHOST_DEMO,
    { target: 'nav-tabs', title: 'THE FOUR TABS', body: 'HOME is here. TRAIN is every workout in the app. PROGRESS holds your stats, trophies and badges. PROFILE has your fighter, settings and sign-in.' },
    { target: 'help-icon', title: '❓ LOST? TAP THIS ICON', body: 'This glowing "?" sits in the corner of most screens. Tap it any time and it walks you through whatever you\'re looking at.' },
  ],


  profile: [
    { target: null, title: '👤 YOUR PROFILE', body: 'This is your fighter profile — your avatar, stats, account, and every app setting. Here is what each button does.' },
    { target: 'pr-avatar', title: 'YOUR FIGHTER', body: 'Your avatar and rank. It evolves as you level up — Rookie to Champion… and there are secret tiers beyond. Tap it to see your level, what it means and what you have done.' },
    { target: 'pr-stats', title: 'YOUR STATS', body: 'Your body profile and your setup answers — experience, goal and discipline, the same questions you answered on day one. Tap any row to change them: your goal decides the workout Home picks for you, and your discipline is the tab Fight Mode opens on.' },
    { target: 'pr-google', title: '🔐 GOOGLE SIGN-IN', body: 'Continue with Google to attach your progress to your account. Optional — everything trains fine without it; signing in backs up your fighter identity.' },
    { target: 'pr-pro', title: '👑 GO PRO', body: 'Opens the Training Mode Pro page — plans, pricing, and everything Pro unlocks (full Camp levels, all Arcade stages, and more). Browsing never charges you; you always confirm first.' },
    { target: 'pr-settings', title: '⚙ SETTINGS', body: 'The full settings page: weight units (pounds unless you change them), the audio mixer and voice options, how strikes are called out — by name or by number — plus your subscription and the privacy policy. Anything adjustable lives in here.' },
    { target: 'pr-notifs', title: '🔔 NOTIFICATIONS', body: 'Workout reminders and alerts: your if-then training plan (what, which days, what time), quiet hours, streak-safety nudges, and browser push permission.' },
    { target: 'pr-replay', title: '🔁 REPLAY INTRO GUIDE', body: 'Runs the intro walkthrough again — Home, Fight Mode and Practice, Fit Mode and Cardio, Combat Conditioning, the Arcade, rewards and Game Link. Replay it any time.' },
    { target: 'pr-social', title: 'FOLLOW TRAINING MODE', body: 'The official Instagram, @trainingmode.co, and the website trainingmode.co: new sagas, updates and training clips. Both open outside the app.' },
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
    { screen: 'home', target: 'home-continue', title: '▶ START HERE', body: 'This card always holds your next workout — one picked for you today, and after that, whatever you trained last, ready to run again with the same settings. If you only ever press one thing, make it START (once this tour is closed).' },

    { screen: 'fit_hub', target: 'mode-tabs', title: '🥊 FIT OR FIGHT', body: 'FIT MODE builds strength and cardio. FIGHT MODE builds striking. Tap a tab to switch.' },
    { screen: 'fit_hub', target: 'nav-tabs', title: 'WHERE THINGS LIVE', body: 'TRAIN opens your training tabs. HOME is your daily pick. PROGRESS holds your stats, trophies and badges. PROFILE has your fighter, settings and sign-in.' },
    { screen: 'fit_hub', target: 'help-icon', title: '❓ LOST? TAP THIS ICON', body: 'This glowing "?" sits in the corner of most screens. Tap it any time and it walks you through whatever you\'re looking at.' },

    { screen: 'fit_hub', target: null, title: '🎬 WANT THE FULL TOUR?', body: 'NEXT walks you through every tab and page. ✕ starts training now.' },

    // The grand tour walks the hub BY ITS TABS (the owner, 2026-12-05): the
    // FIGHT MODE tab, each discipline, each tile (PRACTICE and COMBAT
    // CONDITIONING open their pages), then the FIT MODE tab and its tiles.
    ...TOUR_HUB,

    { screen: 'home', target: 'home-arcade', title: '🕹 TRAINING ARCADE — THE GAME', body: 'The same real workouts, played like a retro game. Let\'s step inside and see how it works.' },
    { screen: 'arcade', target: 'ar-carousel', title: 'THE CAMPAIGN SHELF', body: 'Every card is a saga — a themed campaign of 10 stages with a boss at the end. Swipe to browse them; locked ones say COMING SOON. Tap a card to open its stage ladder.' },
    { screen: 'arcade_series', target: 'arc-ladder', title: 'THE STAGE LADDER', body: 'Inside a saga you climb bottom to top. Each node is one real workout — clear it to unlock the next, and finish fast for ★ ratings. Stage 10 is the boss: answer the bell, survive the finale, and it pays DOUBLE XP.' },

    { screen: 'home', target: null, title: '⚡ XP, LEVELS & REWARDS', body: 'Every finished session earns XP, and XP raises your fighter level and rank. Beat arcade stages fast enough for ★ ratings, train days in a row to grow your 🔥 streak, and unlock trophies and badges as you go. Bosses pay double XP.' },
    // Back on Home for its two shortcuts, then Game Link LAST (the owner wrote
    // "MAKE LAST" over it, 2026-12-05).
    { screen: 'home', target: 'home-arcade', title: '🕹 ARCADE SHORTCUT', body: 'Tap it to pick a saga, or carry on with the one you are climbing.' },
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
    { target: null, title: '🏕 TRAINING CAMP', body: 'This is your fight camp — 12 levels that build you to a Title Fight the way real camps do. Train it in order: clear the level you are on to unlock the next.' },
    { target: 'tc-current', title: 'THE RAMP — 5 PHASES', body: 'The camp ramps up like a real fight camp. FOUNDATION (1–3) drills the basics → DEVELOPMENT (4–6) builds volume and combinations → HARD CAMP (7–9) is your peak, highest-load block → TAPER (10–11) sharpens you while cutting volume so you arrive fresh → Level 12 is the TITLE FIGHT. The gold ring highlighted here is where you are now.' },
    { target: 'tc-pips4', title: 'SESSION 1 vs SESSION 2', body: 'From Level 4 up, each level is a real two-a-day — the S1 and S2 boxes highlighted here show both. SESSION 1 · SKILL is your combat work (bag, pads, footwork, sparring drills), done FIRST while you are fresh so technique stays sharp. SESSION 2 · CONDITIONING is the physical side (roadwork, intervals, strength) done later.' },
    { target: 'tc-pips4', title: 'WHY SPLIT THEM?', body: 'Skill degrades when you are tired, so combat work goes first; conditioning handles fatigue fine, so it goes second. Leave 4–8 hours between the two. The level only clears — and the next one unlocks — once BOTH sessions are done ✓✓.' },
    { target: 'tc-difficulty', campModal: true, title: 'PICK YOUR DIFFICULTY', body: 'This is your level card — every session runs at EASY, NORMAL, or HARD, and you choose right here. Higher difficulty adds rounds, volume, and complexity. Important: a clean EASY session always beats a sloppy HARD one, so pick the level you can actually finish with good form.' },
    { target: 'tc-archetype', campModal: true, title: '🥊 FIGHTING STYLE', body: 'How you like to fight — a Pressure Fighter, a Counter Fighter, or Well-Rounded (each discipline has its own three). Your pick shapes what the coach drills every session: the combos called, the footwork, the round goals. The line under the buttons says what that style means at the difficulty you chose. Switch any time and the camp adapts.' },
    { target: 'tc-readiness', campSheet: true, title: 'READINESS & SAFETY', body: 'This gut-check appears before every session — rate sleep, energy, soreness, stress and mood, 5 being best. Feeling rough? It offers an EASIER session that still counts and keeps your streak. Flag a danger symptom (dizziness, chest, sharp pain, concussion signs) and the camp tells you to REST — no penalty, no streak lost, ever.' },
    { target: 'tc-belt', title: 'EARN THE BELT', body: 'Every session you finish earns XP toward your fighter level. Clear all 12 levels — Foundation through this TITLE FIGHT at the top — and the belt is yours.' },
  ],

  programs: [
    { target: null, title: '📋 PROGRAMS', body: 'A program is a plan you follow across sessions, so you are not rebuilding your workout every day.' },
    { target: 'pg-equipment', title: 'TRAIN WITH', body: 'Pick what you have: bodyweight, weights, or a mix. The program keeps its sets and reps; this decides which exercises fill them.' },
    { target: 'pg-continue', title: 'YOUR NEXT DAY', body: 'The program you are on and which day of it is next. RESUME builds that day — you can review and edit it before you start.' },
    { target: 'pg-library', title: 'PROGRAM LIBRARY', body: 'Every program, with the day each one would give you next. Tap one to switch to it.' },
    { target: 'pg-more', title: 'MORE PROGRAMS', body: 'Full training plans with their own exercises — a 7-day shadowboxing starter, a bodyweight week, bodyweight circuits at three levels, shadowbox routines for every discipline, and the signature plans. Fit and Fight tabs; each one remembers which day is next. PRO plans are part of Training Mode Pro.' },
  ],

  // Crosses into the stage ladder for the last three steps (hosted by
  // App.jsx like full_intro); closing it lands back on the saga page.
  arcade_saga_select: [
    { screen: 'arcade', target: null, title: '🕹 TRAINING ARCADE', body: 'This is the Training Arcade — workouts as a retro game. Each saga is a training storyline with stages to climb and a boss to beat.' },
    { screen: 'arcade', target: 'ar-carousel', title: 'CHOOSE YOUR SAGA', body: 'Swipe left and right to browse sagas. Tap a card to open its stage ladder and start climbing.' },
    { screen: 'arcade', target: 'ar-player', title: 'YOUR PLAYER BAR', body: 'Your arcade progress lives here — XP, badges, and your active challenge carry across sagas.' },
    { screen: 'arcade', target: 'ar-code', title: '⚔️ CHALLENGE CODES', body: 'Someone cleared a stage and sent you a code? Paste it here and you drop straight into that exact stage, set up the same way, racing their run. Clear a stage yourself and you can copy your own code to send back.' },
    { screen: 'arcade', target: null, title: 'HOW A STAGE WORKS', body: 'Every stage is a real workout with an HP bar — each rep you finish chips it down. Clear the stage to unlock the next one on the ladder. Let\'s look at a real ladder.' },
    { screen: 'arcade_series', target: 'arc-stage', title: '▶ ENTER A STAGE', body: 'Tap a stage node like this one to open its mission card — you\'ll see the workout, your best time and ★ goals. ENTER STAGE starts it, and then the timer takes over.' },
    { screen: 'arcade_series', target: 'arc-stars', title: '★ STAR RANKS', body: 'Beat a stage fast enough to earn stars — ★, ★★, or ★★★. Your best time is saved on the stage, this counter tracks your clears, and an elite MYTHIC tier waits above three stars for the fastest fighters.' },
    { screen: 'arcade_series', target: 'arc-boss', title: '👑 THE BOSS', body: 'The final stage of every saga is the boss — those eyes at the top of the ladder. It\'s the hardest session of the storyline: answer the bell, survive it, and the saga\'s trophy and DOUBLE XP are yours.' },
    { screen: 'arcade_series', target: 'arc-boss', title: '🔔 ANSWERING THE BELL', body: 'Before a boss session there is no menu and no back button — just the bell, your win-loss record against it, and one tap. Put the phone down where you can see it and go. The boss has an HP bar that chips away as you clear rounds, and it does not fall until the last one.' },
  ],

  fight_focus_setup: [
    { target: null, title: '🎯 FIGHT FOCUS', body: 'This screen builds your round session. Set the difficulty and rounds, then hit start — the coach handles the rest.' },
    { target: 'ff-difficulty', title: 'DIFFICULTY', body: 'How hard the coaching pushes — round focuses get more demanding as you go up.' },
    { target: 'ff-steppers', title: 'BUILD YOUR ROUNDS', body: 'Set how many rounds, how long each one runs, and your rest between them. TOTAL shows your full session time.' },
    { target: 'ff-rush', title: '⚡ RUSH MODE', body: 'Optional. Turn it on and the coach interrupts your rounds with surges — sudden calls to go explosive, throw strikes, or both. You choose how often they hit. It is the difference between pacing a round and being made to empty the tank. Opened from a ghost challenge? This row shows the challenge instead, with surprise rushes locked on.' },
    { target: 'ff-ghost', title: '👻 GHOST BATTLES', body: 'Race a recorded session instead of the clock. MY BEST races your own best verified run; CODE loads one a friend sent you. Most verified strikes wins, and a result screen compares you at the end. The button below copies YOUR best as a code you can send to anyone.' },
    { target: 'ff-start', title: 'START SESSION', body: 'Ready? Tap here — the coach announces each round and the timer runs the fight.' },
  ],

  combo_coach_setup: [
    { target: null, title: '⚡ COMBO COACH', body: 'This screen sets up combo training — the coach calls combinations, you throw them.' },
    { target: 'cc-difficulty', title: 'DIFFICULTY', body: 'It starts at your level, set mostly by your Fight work (your Fit work counts at half). YOUR LEVEL marks it. The higher it is, the longer and harder the combos get. Tap any level to change it for today. Next time it starts at your level again.' },
    { target: 'cc-callstyle', title: 'CALL STYLE — NAMES or NUMBERS', body: 'NAMES calls every strike by its name: "jab, cross, hook". NUMBERS calls punches the way a boxing gym does — 1-2-3 — which is faster to hear and react to once you know the count. Your pick follows you into Camp and Arcade too.' },
    { target: 'cc-callstyle', title: 'WHY NUMBERS SOMETIMES SAYS WORDS', body: 'Punches 1 to 8 are standard in every gym. Kicks, knees and elbows are not — no two gyms number them the same way. So on NUMBERS a punch-only combo is called 1-2-3, and any combo with a kick, knee, slip or roll is called by name instead. You will never get half numbers and half words in one call.' },
    { target: 'cc-mode', title: 'MODE', body: 'TECHNICAL calls one strike at a time so you can drill clean technique. COMBO calls full combinations to chain together for flow and speed. Not sure? Leave it on COMBO.' },
    { target: 'cc-steppers', title: 'ROUNDS & CADENCE', body: 'Rounds, round length, rest — and CADENCE, the seconds between combo calls. Lower cadence = faster calls.' },
    { target: 'cc-rush', title: '⚡ RUSH MODE', body: 'Optional. Surges cut into your rounds — sudden calls to go explosive, throw strikes, or both, at whatever frequency you set. Turn it on when a steady cadence has stopped costing you anything.' },
    { target: 'cc-start', title: 'START COMBOS', body: 'Tap here and the first call comes in. React, throw, reset your stance.' },
  ],

  workout_builder: [
    { target: null, title: '🔧 BUILD WORKOUT', body: 'This screen builds a strength workout around exactly what you want to train. Leave everything on its default for a solid balanced session. Rather follow a plan? PROGRAMS on the Fit Mode hub runs one day by day.' },
    { target: 'wb-trainagain', title: '⚡ TRAIN AGAIN', body: 'The fastest way to train. It repeats your last workout with the progression already applied — an extra rep, or a little more weight, on every exercise you finished cleanly last time. One tap and you skip this whole screen. It only appears once you have a workout behind you.' },
    { target: 'wb-duration', title: 'DURATION', body: 'How long you have. The number of exercises comes from this — fifteen minutes is four lifts, an hour is eight — so the list always fits the time.' },
    { target: 'wb-difficulty', title: 'DIFFICULTY', body: 'Easy, Normal, or Hard — scales the reps, sets, and rest.' },
    { target: 'wb-muscles', title: 'TARGET', body: 'Tap to pick the muscle groups you want to hit — they light up on the body map. Fewer groups = more focused volume. Pick at least one, or GENERATE has nothing to build from.' },
    { target: 'wb-equipment', title: 'EQUIPMENT', body: 'Bodyweight, Weighted (dumbbells, a bar, kettlebells, bands), or Hybrid — set what you actually have so every exercise is doable. Nothing here needs a cable stack.' },
    { target: 'wb-programming', title: 'SET SCHEME', body: 'Optional. AUTO lets the generator pick sets and reps; 5×5, 3×10 and the rest apply one scheme to every weighted lift, and CUSTOM is your own numbers. You can still change any single exercise in the player.' },
    { target: 'wb-cardio', title: 'ADD CARDIO', body: 'Optional finisher — tack a run, intervals, or Tabata onto the end of your workout.' },
    { target: 'wb-generate', title: 'GENERATE WORKOUT', body: 'Tap here and your workout is built. Nothing is locked in — the next screen lets you swap, reorder, remove and link exercises before you start. It sits in the build card, which reads back what you picked. SURPRISE ME under the settings rolls the muscles and gear for you.' },
    { target: 'wb-routines', title: 'SAVED ROUTINES', body: 'ROUTINES holds every list you saved with SAVE ROUTINE, up to ten. Tap one to load it exactly as you left it.' },
    { target: 'wb-maxout', title: 'MAX OUT', body: 'MAX OUT: five max-rep workouts. Your gear and difficulty pick the list and the level.' },
  ],

  // The generated list. Everything the athlete can do to a workout BEFORE
  // starting it lives here, which is why it gets its own guide rather than a
  // paragraph tacked onto the setup screen.
  fit_workout: [
    { target: null, title: '📋 YOUR WORKOUT', body: 'This is the workout the builder made you — and none of it is fixed. Shape it however you like, then hit START. Nothing counts until you start.' },
    { target: 'fw-legend', title: '↕ ↔ ⇄ ⛓ THE FOUR GESTURES', body: 'This strip is your cheat sheet, and it stays on screen the whole time. Press and HOLD a row to drag it up or down. SWIPE a row sideways to remove it. TAP ⇄ to swap that exercise for a different one. DOUBLE-TAP ⛓ to link exercises together.' },
    { target: 'fw-row', title: 'TAP THE NAME — WHAT IS THIS?', body: 'Never seen the exercise before? Tap its NAME. You get a demo, numbered how-to cues, the two mistakes people actually make, and EASIER / HARDER versions you can swap straight to. Use it any time you are not sure — that is what it is for.' },
    { target: 'fw-row', title: 'LAST TIME · YOUR HISTORY', body: 'Under an exercise you have done before, a line shows what you managed last time and what to try today — TRY 9 REPS in gold, or = HOLD if it says repeat it. Tap that line to open the full history: your best ever, every past session, and a chart of the trend. 🏆 marks a personal record.' },
    { target: 'fw-row', title: 'REMOVE & PUT BACK', body: 'Swipe a row away and it leaves a gap where it used to be, with a small gold UNDO on the right. That offer waits — it does not time out — so you can change your mind. It only disappears once you move one of the rows beside it.' },
    { target: 'fw-legend', title: '⛓ SUPERSETS & CIRCUITS', body: 'Double-tap the ⛓ on an exercise and it starts glowing — now tap any other exercise to link them. Two moves is a SUPERSET, three or more is a CIRCUIT with a rounds setting you can step up or down. Linked moves run back-to-back with NO rest between them; the rest comes once at the end of each round. Tap ✕ on the bracket to unlink and get plain rows back.' },
    { target: 'fw-row', title: 'SETS · REPS · REST', body: 'The number on the right of a row is its dose — 4 × 8, or 3 × 40s for a hold. Tap it to change sets, reps or rest for that exercise, or leave it: you can also change any of them from inside the player before a set starts.' },
    { target: 'fw-actions', title: 'REGENERATE · SAVE ROUTINE', body: 'REGENERATE rolls a whole new workout from the same settings. SAVE ROUTINE keeps this exact list — exercises, sets, reps, chains and all — so you can run it again in one tap. Saved routines live under SAVED ROUTINES on the Build Workout screen, up to 10 of them.' },
    { target: 'fw-warmup', title: 'WARM-UP', body: 'OFF, 5 MIN or 10 MIN — what START runs first, remembered on this phone. It is one block on the ring timer: pick an idea (light run, jumping jacks, mobility, shadowbox) or do your own thing. Nothing is counted, it pays no XP, and SKIP → START WORKOUT takes you straight in.' },
    { target: 'fw-start', title: '▶ START', body: 'Starts the session: the warm-up first if it is on (the button says how long), then the guided workout takes over, calling every rep.' },
  ],

  // The guided player. Two things here are genuinely new to a first-timer:
  // the WORKOUT MAP (you are not locked into the order) and the chain pill.
  fit_guided: [
    { target: null, title: '🏋 GUIDED WORKOUT', body: 'The coach runs the session from here — announcing each exercise, counting your reps out loud, and timing your rest. You do not have to touch anything unless you want to.' },
    { target: 'fg-header', title: 'WHERE YOU ARE', body: 'Exercise 3 of 6, set 2 of 4 — how far through the workout you are, and how far through this exercise. The bar underneath fills as you go.' },
    { target: 'fg-name', title: 'TAP THE NAME MID-SET', body: 'Forgot the form halfway through? Tap the exercise name and the how-to sheet opens right there — cues, mistakes, demo. Your set is waiting where you left it when you close it.' },
    { target: 'fg-display', title: 'THE COUNT', body: 'On rep exercises the coach counts every rep aloud and the number climbs with you. On holds and timed work it counts the seconds down instead. Finish early? Hit SET DONE and it moves on.' },
    { target: 'fg-adjust', title: 'ADJUST · SETS, REPS, REST', body: 'The gold pill under the name is this exercise\'s dose. Tap it between sets to change the sets, reps or rest — the defaults are a starting point, not a rule. It disappears while a set is running.' },
    { target: 'fg-controls', title: 'LEAVE THE APP, KEEP THE CLOCK', body: 'Step out to your music or a message and the set follows you as a small floating window — the count, the exercise, what is next. It pops up by itself when you leave, on phones that support it, and stays hidden until then, warm-up included. Nothing pauses while the window is up.' },
    { target: 'fg-controls', title: 'THE CONTROLS', body: 'They stay in the same place the whole session. ⟲ REWIND replays the previous set. ⏸ pauses everything (leaving the app pauses it too). SKIP SET jumps to the next set — during rest it becomes SKIP REST; skip every set and the exercise counts as skipped, not done. SKIP EXERCISE moves on to the next one you have not done, and UNDO brings it back for a few seconds. STOP ends the session and asks first; whatever you finished still counts.' },
    { target: 'fg-map', title: '≡ THE WORKOUT MAP', body: 'Swipe this tab up — or tap it — for the map, and the workout pauses while it is open. You are NOT locked into the order: TAP any exercise to start that one instead, HOLD + SWIPE to skip it (with an UNDO), HOLD + DRAG to move it. Finished exercises keep a gold ✓. A skipped one says SKIPPED · TAP TO DO IT — tap it whenever you are ready. Closing the map counts you back in 3-2-1.' },
    { target: 'fg-map', title: 'WHEN AN EXERCISE FINISHES', body: 'The map slides up on its own, your finished exercise gets its ✓, and the next one glows. Tap ▶ START on it, or tap a different one if you would rather do that instead. Closing the map starts the glowing one too.' },
    { target: 'fg-header', title: '⛓ INSIDE A CHAIN', body: 'If you linked exercises, a ⛓ pill shows which move of the chain you are on. There is no rest between them — the coach says GO STRAIGHT IN and hands you the next one. The rest comes at the end of the round, and the counter tells you which round you are on.' },
  ],

  // Quick Mission: the card, GEAR, TIME and the library row. The setup screen
  // drops the qm-adjust step while the card is closed (ADJUST sits on the
  // open card) and qm-surprise while a library mission is on it.
  quick_mission_setup: [
    { target: null, title: '⏱️ QUICK MISSION', body: 'A quick workout without the planning. Set your gear and time, then START. Build Workout is for the specifics.' },
    { target: 'qm-card', title: "TODAY'S QUICK MISSION", body: 'The workout START runs: its name, its first moves and the reps or seconds each gets. It rebuilds as you slide the time or change the gear.' },
    { target: 'qm-expand', title: 'SEE ALL', body: 'Opens the card where it is: every move, how long it really takes with the rest, and ADJUST. SHOW LESS folds it back. The card stays open or closed for next time.' },
    { target: 'qm-adjust', title: 'ADJUST', body: 'Level, focus (the whole body or one area) and an optional cardio finisher. Then DONE. Your gear, time and focus are kept for next time.' },
    { target: 'qm-adjust', title: 'LEVEL', body: 'The workout starts at your level, set mostly by your Fit work (your Fight work counts at half): the higher you climb, the harder it starts. In ADJUST you can scale it to easy, medium, hard or advanced for today. YOUR LEVEL marks yours, and your pick lasts for this visit.' },
    { target: 'qm-start', title: 'START', body: 'Runs exactly the workout on the card, timer, coach and all.' },
    { target: 'qm-surprise', title: 'SURPRISE', body: 'A different workout with the same gear and time: a new focus and moves, at a level within one step of yours. Your saved picks stay as they are.' },
    { target: 'qm-gear', title: 'GEAR', body: 'Bodyweight needs nothing. Weighted uses dumbbells or a kettlebell; hybrid mixes both. A weighted set ends when you tap DONE.' },
    { target: 'qm-time', title: 'TIME', body: '5 to 60 minutes, a minute at a time. Slide to the time you have and the workout is built to fit that time: the card changes as you slide. With weights a set ends on DONE, and your rest flexes so the time holds. Drag the knob, tap a minute, or use the arrow keys.' },
    { target: 'qm-library', title: 'MISSION LIBRARY', body: 'Ready-made workouts, like Murph. Tap one to see it on top, then START, or PUT ON CARD to bring it here. The coach calls every move; on a run, tap DONE when you are back.' },
  ],

  // Quick Mission v2 (data/qmV2): the same steps, with the library's launch
  // missions, their swaps and GUIDED · AT YOUR PACE.
  quick_mission_setup_v2: [
    { target: null, title: '⏱️ QUICK MISSION', body: 'A quick workout without the planning. Set your gear and time, then START. Build Workout is for the specifics.' },
    { target: 'qm-card', title: "TODAY'S QUICK MISSION", body: "The workout START runs: its name, its first moves and the reps or seconds each gets. It rebuilds as you slide the time or change the gear. A library mission on the card has a ‹ TODAY to come back." },
    { target: 'qm-expand', title: 'SEE ALL', body: "Opens the card where it is: every move, how long it really takes, and ADJUST. On a library mission every move has a swap icon; swaps never cost XP, the run is marked SCALED. SHOW LESS folds it back." },
    { target: 'qm-adjust', title: 'ADJUST', body: "Level, focus, run mode (guided or at your pace: the same choice as the switch above START), and an optional cardio finisher. A library mission's notes (loadout, score, how to scale) are here too. Then DONE." },
    { target: 'qm-adjust', title: 'LEVEL', body: 'Today\'s workout starts at your level, set mostly by your Fit work (your Fight work counts at half): the higher you climb, the harder it starts. In ADJUST you can scale it to easy, medium, hard or advanced for today. YOUR LEVEL marks yours, and your pick lasts for this visit. A library mission keeps its own levels.' },
    { target: 'qm-how', title: 'GUIDED OR AT YOUR PACE', body: "GUIDED: the coach calls every move and keeps time; tap DONE after a loaded set. AT YOUR PACE: just the moves and a timer, with beeps and no coach voice. Your pick is kept for next time, and START on Fit Mode and Home follows it. Classics like Murph run with the coach." },
    { target: 'qm-start', title: 'START', body: 'Runs exactly the workout on the card, GUIDED or AT YOUR PACE.' },
    { target: 'qm-surprise', title: 'SURPRISE', body: 'A different workout with the same gear and time: a new focus and moves, at a level within one step of yours. Your saved picks stay as they are.' },
    { target: 'qm-gear', title: 'GEAR', body: 'Bodyweight needs nothing. Weighted uses dumbbells or a kettlebell; hybrid mixes both. A weighted set ends when you tap DONE.' },
    { target: 'qm-time', title: 'TIME', body: '5 to 60 minutes, a minute at a time. Slide to the time you have and the workout is built to fit that time: the card changes as you slide. With weights a set ends on DONE, and your rest flexes so the time holds. Drag the knob, tap a minute, or use the arrow keys.' },
    { target: 'qm-library', title: 'MISSION LIBRARY', body: 'Ready-made workouts: new missions for no gear, one bell or one bar, and classics like Murph. LOADOUT and THEME narrow the list. MAX OUT: max reps on each move, then switch. Tap one to see it on top, then START, or PUT ON CARD to bring it here. START follows your GUIDED or AT YOUR PACE pick; a YOUR PACE ONLY tag means that is the only way to run it.' },
  ],

  // Quick Mission with the workout card (switch fitCard, fit-challenge/FitCardSetup).
  quick_mission_card: [
    { target: null, title: '⏱️ QUICK MISSION', body: 'A quick workout without the planning. Set your gear and time, then START. Build Workout is for the specifics.' },
    { target: 'fc-card', title: 'THE WORKOUT CARD', body: "What START runs. It opens on a fresh, balanced deal each day: pushing, pulling, legs, core and arms. A workout from CHOOSE or YOUR WORKOUTS has a ‹ TODAY to come back." },
    { target: 'fc-deal', title: 'SHUFFLE · CHOOSE', body: 'SHUFFLE deals new moves at the same level, gear and rounds. CHOOSE opens the library: FULL BODY WARRIOR, your saved workouts and the ready-made missions, by body part. SURPRISE ME sits at its foot.' },
    { target: 'fc-rounds', title: 'ROUNDS', body: 'The rounds and reps are built for your time. Want more? + adds a round of the same moves and − takes one off; the totals, the time and the XP follow.' },
    { target: 'fc-expand', title: 'SEE ALL', body: 'Opens the card where it is: every move with its swap, the BALANCED line, ADJUST and the PULL-UP BAR switch. SHOW LESS folds it back.' },
    { target: 'fc-adjust', title: 'ADJUST · PULL-UP BAR', body: 'Level, focus and run mode. No pull-up bar? Switch it off and every bar move gets a stand-in with the same reps. Rows marked "table or low bar" need a sturdy table.' },
    { target: 'fc-how', title: 'GUIDED OR AT YOUR PACE', body: 'GUIDED: the coach calls every move and keeps time. AT YOUR PACE: just the moves and a timer, with beeps and no coach voice. Your pick is kept for next time.' },
    { target: 'fc-checkoff', title: 'CHECK-OFF', body: 'At your pace, tick each move as you go; a round counts when all its moves are ticked. Off, you tap ROUND after each round. Your choice is kept.' },
    { target: 'fc-start', title: 'START', body: 'Runs exactly the workout on the card. The XP is paid once, when it ends.' },
    { target: 'fc-gear', title: 'GEAR', body: 'Bodyweight needs nothing. Weighted uses dumbbells or a kettlebell; hybrid mixes both. A weighted set ends when you tap DONE.' },
    { target: 'fc-time', title: 'TIME', body: '5 to 60 minutes. The moves, reps and rounds are built to fit the time you have; the card changes as you slide.' },
    { target: 'fc-bonus', title: 'BONUS TRAINING', body: 'Optional extras, never in your totals or XP. Tick CARDIO COOL-DOWN and your workout goes straight into an easy 10-minute walk when it ends.' },
    { target: 'fc-workouts', title: 'YOUR WORKOUTS', body: 'Every workout you have finished, in every mode. Tap a card workout to put it back on the card.' },
  ],

  combat_conditioning_setup: [
    { target: null, title: '🔥 COMBAT CONDITIONING', body: 'This screen builds a fight-pace circuit — explosive, athletic conditioning that trains your gas tank.' },
    { target: 'ccs-discipline', title: 'DISCIPLINE', body: 'Your fight base — drills lean toward the striking style you pick. It is the same choice as on the Fight Mode hub.' },
    { target: 'ccs-style', title: 'PICK A CIRCUIT', body: 'Each circuit is a complete workout with its own rounds, work, rest and gear. Pick one and you can start straight away.' },
    { target: 'ccs-customize', title: 'CUSTOMIZE (OPTIONAL)', body: 'Only if you want to change it: intensity, equipment, rounds, work and rest. The gold number is the time the circuit will take. This appears once you have picked a circuit.' },
    { target: 'ccs-start', title: 'START CIRCUIT', body: 'Tap here and fight through each round — recover on the rest, reset, go again.' },
  ],

  just_train_setup: [
    { target: null, title: '⏱ JUST TRAIN', body: 'A plain round timer for bag work, pads or sparring — no coaching, just the bell and the clock.' },
    { target: 'jt-presets', title: 'SAVED PRESETS', body: 'Four common setups to start from. Change the numbers and + SAVE CURRENT keeps your own; your three most recent are kept.' },
    { target: 'jt-steppers', title: 'YOUR ROUNDS', body: 'Rounds, round length and rest. Tap a number to type it — round length is in minutes, so 3 means 3:00. TOTAL is the whole session.' },
    { target: 'jt-rush', title: '⚡ RUSH MODE', body: 'Optional. Turns on surges — sudden calls to go all-out. Rushes are spoken, so the coach only talks when this is on.' },
    { target: 'jt-start', title: 'START TIMER', body: 'The bell starts round one. Pause, skip or end any time from the timer.' },
  ],

  cardio_mode: [
    { target: null, title: '🏃 CARDIO MODE', body: 'One page. Pick how you move and how hard at the bottom, then START. We set your pace. An outdoor run opens the live GPS map when it starts; a machine or rounds starts its timer.' },
    { target: 'cm-method', title: 'ACTIVITY', body: 'How you move: RUN outdoors on GPS, MACHINE for a treadmill, bike or rower (free or with a guided programme the announcer calls; tap it again to change machine), ROUNDS for fight rounds, Tabata or your own, with the coach calling every switch.' },
    { target: 'cm-effort', title: 'EFFORT', body: 'EASY, NORMAL or HARD, with the speed each one runs at. On a run EASY is a jog, NORMAL a regular run, HARD a fast one. ROUNDS has its format here instead: FIGHT ROUNDS, TABATA or CUSTOM.' },
    { target: 'cm-options', title: 'CUSTOMIZE', body: 'The rest of the setup, in one sheet: INTERVALS (random sprint chases), a DISTANCE target (a run is a free run until you set one; then the app works out the pace for your level), HALF-MILE CALLS, the machine and its programme, what you are on, your target and elite time, a 👻 ghost to race, the starting speed, the rounds session and the interval setup. The line beside it shows what is set.' },
    { target: 'cm-presets', title: 'QUICK START', body: 'One tap sets up and starts: 20 minutes of guided treadmill intervals, a 3-mile outdoor run, or a Tabata cardio blast.' },
    { target: 'cm-start', title: 'START', body: 'Tap here and the timer, pace coaching, and logging handle the rest.' },
    { target: null, title: '🗺️ YOUR ROUTE IS RECORDED', body: 'On a GPS run the map draws itself as you move — the real shape of where you went, coloured by how fast you were running each stretch. Green is at or under your target pace, orange is behind it. The route, your splits and an estimated calorie burn are saved when you log the run.' },
    { target: null, title: 'WHERE YOUR RUNS LIVE', body: 'Every logged run goes to PROGRESS → RUNS: your career totals, a weekly distance goal you can set, your personal best at each distance, and the map of every run you can tap open. Routes stay on this device.' },
  ],

  combat_conditioning_active: [
    { target: null, title: '🔥 COMBAT CONDITIONING', body: 'This is your live circuit — fight-pace rounds with a coach calling every drill. Here is what everything on this screen does.' },
    { target: 'cca-title', title: 'SESSION TITLE', body: 'Shows COMBAT CONDITIONING plus your mission name below it, so you always know which circuit you are running.' },
    { target: 'cca-status', title: 'STYLE, DISCIPLINE & ROUND', body: 'Your circuit style and difficulty pills, plus ROUND X / Y — how far you are through the full session.' },
    { target: 'cca-volume', title: '🔊 SOUND', body: 'Tap to open the volume mixer — separate VOICE and MUSIC sliders, adjustable mid-round without pausing.' },
    { target: 'cca-volume', title: 'LEAVE THE APP, KEEP THE CLOCK', body: 'Switch apps mid-circuit and the round follows you as a small floating window — the clock, the drill, what is next. It pops up by itself when you leave, on phones that support it, and stays hidden until then. The timer keeps running while the window is up.' },
    { target: 'cca-ring', title: 'THE TIMER', body: 'The ring counts down your work or rest time, or tracks your rep count on cadence drills. It runs blue on REST, red on WORK.' },
    { target: 'cca-drillcard', title: 'DRILL CARD', body: 'Shows the current drill and its coaching cue — and in red, any safety note for that movement. Read it before the drill starts.' },
    { target: 'cca-rewind', title: '⟲ REWIND', body: 'Step back to redo the drill before this one — useful if you got cut off or want another attempt.' },
    { target: 'cca-pause', title: '⏸ PLAY / PAUSE', body: 'Pause anytime — the timer and coach hold until you resume. Stepping away from the app auto-pauses too.' },
    { target: 'cca-skip', title: '⏭ SKIP', body: 'Jump straight to the next drill or round if you need to move on early.' },
    { target: 'cca-stop', title: '■ STOP', body: 'Ends the session — asks you to confirm first. Only the drills you completed before stopping count toward your stats.' },
    { target: 'cca-back', title: '‹ BACK BUTTON', body: 'The top-left arrow does the same thing as STOP — it asks you to confirm before ending, so a stray tap never wipes your progress.' },
  ],

  quick_mission_active: [
    { target: null, title: '⏱️ QUICK MISSION', body: 'This is your guided workout — the timer and coach move you through every exercise. While the coach reads the brief, AT YOUR PACE INSTEAD restarts this mission with just the moves and a timer. Here is what everything on this screen does.' },
    { target: 'qma-title', title: 'MISSION TITLE', body: 'Shows QUICK MISSION plus your generated mission name below it, so you always know which session you are running.' },
    { target: 'qma-status', title: 'ROUND, TYPE & DIFFICULTY', body: 'Your round count, workout type (Bodyweight, Weighted, or Hybrid), and difficulty — set back on the setup screen.' },
    { target: 'qma-volume', title: '🔊 SOUND', body: 'Tap to open the volume mixer — separate VOICE and MUSIC sliders, adjustable mid-round without pausing.' },
    { target: 'qma-volume', title: 'LEAVE THE APP, KEEP THE CLOCK', body: 'Switch to your music or answer a text and the round follows you as a small floating window — the clock, the exercise, what is next. It pops up by itself when you leave, on phones that support it, and stays hidden until then. The timer keeps running while the window is up.' },
    { target: 'qma-ring', title: 'THE TIMER', body: 'Counts down your work or rest time, or tracks reps on cadence-counted exercises. Gold on WORK, blue on REST. On a MAX set the ring says MAX. Do clean reps until your form breaks, then tap DONE and enter your reps.' },
    { target: 'qma-exercisecard', title: 'EXERCISE CARD', body: 'Shows your current exercise (or the next one, during rest), and flags a FINISHER move when one comes up.' },
    { target: 'qma-rewind', title: '⟲ REWIND', body: 'Step back to redo the exercise before this one — useful if you got cut off or want another attempt.' },
    { target: 'qma-pause', title: '⏸ PLAY / PAUSE', body: 'Pause anytime — the timer and coach hold until you resume. Stepping away from the app auto-pauses too.' },
    { target: 'qma-skip', title: '⏭ SKIP', body: 'Jump straight to the next exercise or round if you need to move on early.' },
    { target: 'qma-stop', title: '■ STOP', body: 'Ends the mission — asks you to confirm first. Only the exercises you completed before stopping count toward your stats.' },
    { target: 'qma-back', title: '‹ BACK BUTTON', body: 'The top-left arrow does the same thing as STOP — it asks you to confirm before ending, so a stray tap never wipes your progress.' },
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
    body: 'Every finished workout adds XP and fills the bar; fill it to level up and climb the ranks. Beside it, your week streak: 🔥 counts the weeks in a row you hit your target (set it in PROFILE), the dots are this week\'s days, and 1UP is a spare life that saves the streak in a short week (one more every 4 weeks on target, hold 2). Rest days never break it.',
  },
  'home-continue': {
    title: 'TODAY\'S BOUT',
    body: 'Today\'s one pick, kept all day: your last session one day, something new the next. Finish it from START for +25 XP, once a day; then the card turns green and TRAIN AGAIN runs it again.',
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

// Training Camp with the path's stars (data/retentionFlags `path`): one
// centred step after the belt's, the owner's star rule in plain words
// (data/campStars). Switch off: the camp's guide as before.
SCREEN_GUIDES.training_camp_stars = [
  ...SCREEN_GUIDES.training_camp,
  {
    target: null,
    title: '★ LEVEL STARS',
    body: 'Each cleared level earns up to three stars. ★ for the clear. ★★ when every round is done and verified. ★★★ for doing it the camp\'s way: every round to the bell, none cut short, and on a two-a-day level Session 2 four to eight hours after Session 1. Tap a cleared level to see its stars and what the next one needs; a replay keeps your best.',
  },
];

// Home's shortcut row with the favourites switch on (data/favorites): the
// three tiles follow what the athlete trains most, so the step says only that.
export const FAVORITES_QUICK_BODY = 'Shortcuts to what you trained most last week.';
export const withFavorites = (steps) => steps.map((s) => (s.target === 'home-quick'
  ? { ...s, body: FAVORITES_QUICK_BODY }
  : s));

// Home's "?" for the switches that are on (each switch off: as before).
export const homeGuide = ({ weeks = false, power = false, favorites = false, ghostStakes = false } = {}) => {
  const steps = weeks ? (power ? SCREEN_GUIDES.home_weeks_power : SCREEN_GUIDES.home_weeks)
    : (power ? SCREEN_GUIDES.home_power : SCREEN_GUIDES.home);
  const fav = favorites ? withFavorites(steps) : steps;
  return ghostStakes ? withGhostStakes(fav) : fav;
};
SCREEN_GUIDES.full_intro_weeks = SCREEN_GUIDES.full_intro.map((s) => {
  if (s.screen === 'home' && s.target === 'home-continue') {
    return { ...s, title: '▶ TODAY\'S BOUT', body: 'This card holds today\'s bout: a workout picked for you, and once you have trained, the last session you ran one day and something new the next. Finish it from START and you earn +25 XP, once a day; then the card says so until tomorrow\'s bout. If you only ever press one thing, make it START (once this tour is closed).' };
  }
  if (s.screen === 'home' && s.target === null && /🔥 streak/.test(s.body)) {
    return { ...s, body: s.body.replace('train days in a row to grow your 🔥 streak', 'reach your weekly target to grow your 🔥 week streak') };
  }
  return s;
});
