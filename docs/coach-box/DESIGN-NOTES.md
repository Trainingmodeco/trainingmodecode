# The coach box: three looks (owner, 2026-12-15)

The owner's request: with COACH ON, the box should change in place and say plainly what the coach will do,
either **call the combos** or **set a focus each round**. These are looks only. The live screen
(`components/training-mode/FightRoundsSetup.jsx`) is unchanged, and nothing in them starts a session,
speaks or saves anything.

- Page: `/coach-looks` (hidden, noindex, not linked). `?s=a-off`, `a-combos`, `a-focus`, and the same for `b-` and `c-`.
  Tap COACH on any of them to watch the box change.
- Code: `components/training-mode/coach-looks/CoachLooks.jsx`, route `app/coach-looks.tsx`.
- Shots: `docs/coach-box/shots/<look>-<state>-<w>x<h>.png` at 390x844, 360x740 and 360x640, device scale 2.
- Check: `npm run -s build:web && node scripts/coach-looks-preview.mjs <out>`. It runs every look and state at the three
  sizes, locked as the live screen is. It fails when START or anything else ends under the tab bar, the page would
  scroll, text is cut, a new control is under 48 px, or the words for that state are missing. It also taps COACH and
  checks that the choice appears or goes while the box stays in place. Last run: 27 of 27 pass. START sits 41 to 72 px
  above the tab bar at 360x640.

## The three looks

| | Coach off | Coach on |
| --- | --- | --- |
| **A · Two cards** | COACH OFF / COACH ON as today, then "Just the timer: bell, clock and rest." | Two cards side by side in the same box: **⚡ COMBOS, Calls the combos** and **🎯 FOCUS, Sets a focus each round**. Under them is YOU'LL HEAR and the line. Level and the combo settings stay under the timer rows, where they are today. |
| **B · Switch and list** | One COACH switch row: "COACH · Just the timer · OFF". | The switch reads "What should it do?", with two plain answers under it as radio rows. The chosen row opens to show the line you will hear (🔊). |
| **C · One coach box** | As A. | Everything the coach does sits in the box: the choice as two tabs, the line as a speech bubble, then the level (and for combos, how they are called). The timer rows under the box never change. |

In all three, COACH OFF shows only the timer rows (with TOTAL), and COACH ON opens the choice inside the same box
without moving it.

## Recommendation: A, Two cards

- It keeps the COACH OFF / COACH ON segment the owner already likes, so tapping COACH ON only *adds* to the box.
- Both outcomes stay on screen side by side, each in plain words, so the choice is visible before a tap and shows which
  one is picked. B hides what the other answer does until it is picked, and C packs the most into one box.
- It leaves the most room: at 360x640 START sits 54 px (combos) and 72 px (focus) above the tab bar. B has 42 and C has 41.
- The rows below are where they are today, so there is nothing to relearn.

C is the runner-up: it reads best as "everything the coach does is in this box". But on a short phone the box takes up
half the screen with the coach on.

## How the choice maps to today's state (unchanged)

| Look's choice | `cfg.coach` | `cfg.focus` | Runs | START |
| --- | --- | --- | --- | --- |
| COACH OFF | false | (kept) | Just Train (FightFocusTimer, free-flow rounds) | START TIMER |
| COACH ON · Calls the combos | true | false | Combo Coach (ComboCoachActive) | START COMBOS |
| COACH ON · Sets a focus each round | true | true | Fight Focus (FightFocusTimer, generated focuses) | START SESSION |

The two cards / rows / tabs are just the ROUND FOCUS toggle (`none` / `on`) under new words. A ghost battle or ghost
challenge still forces coach on with the focus chosen, as it does now. Wiring a look in means replacing the ROUND FOCUS
`FightToggle` and the COACH segment's helper line in `FightRoundsSetup.jsx`. `setCoach` and `setFocus` stay the same.

## What the looks also change (design choices to confirm before wiring)

- **The YOU'LL HEAR line replaces the level's description sentence.** The sentence was "NORMAL: Longer combos. Steady pace."
  On a phone under 700 px tall, the DIFFICULTY label row is hidden. The chips (with YOUR LEVEL) stay.
- **Combo settings fold into one line**: `CALLS · NAMES · COMBO · 3.5S · CHANGE ▾`. CALL STYLE joins MODE and CADENCE behind
  CHANGE (today CALL STYLE is its own toggle beside ROUND FOCUS). With the focus picked, the line is hidden, not dimmed:
  Fight Focus rounds call no combos.
- The COACH segment and the choice controls are 48 px tall (today the segment is 38 px). The stepper rows, level chips
  and preset chips are the live screen's own components at their current sizes.
- The subtitle for the focus path reads "Boxing · focus each round" (today: "focus calls").

## The lines shown are real (no new speech)

- Combos: "Jab Cross Hook" · "Jab Cross Uppercut". These are `comboCoachData.js` `bc-07` and `bc-14`, through `formatCall(…, 'names')`, as
  ComboCoachActive calls them.
- Focus: "Round 1. Jab to Body. Bend the knees, not the waist." This is `fightFocusData.js` `box-03`, in the exact form
  FightFocusTimer says at the bell (`Round N. <title>. <cue>`).
- The page imports nothing from `voiceCoach`. `npm run -s test:spoken` (172 passed) and `npm run voice:coverage`
  (0 missing) are unchanged. Only on-screen words were added ("Calls the combos", "Sets a focus each round",
  "Just the timer…", "What should it do?").

## Round 2 (owner, 2026-12-15): four more looks, D to G

The owner liked B and C, and C most. PR #89 (A to C) was merged as is; this round builds on top of it.

What changed in every look:
- **No platform emoji.** The choices use line icons from lucide, the app's own icon set, at stroke 2: a **megaphone**
  for "Calls the combos" (the coach calls out) and a **crosshair** for "Sets a focus each round". START uses the same
  icons (a timer for the timer alone), and the ghost row's 👻 is a lucide ghost. Emoji draw differently on each phone.
- **COACH ON glows a little** (B to G): a soft outer glow in the active blue on a `::after` layer. Only its opacity
  breathes, over 2.6 s, so there is no layout shift and no repaint of the control. It holds still under
  `prefers-reduced-motion`. A is unchanged apart from the icons.
- The shots are taken with motion reduced, so D's bubble shows its first line.

| Look | Coach on | Room at 360x640 (START above the bar: combos / focus) |
| --- | --- | --- |
| **D · Big switch, live bubble** | C with a taller COACH switch (56 px, a timer and a voice icon on its halves) and tabs. The bubble plays two real lines of the chosen kind in turn, one every 2.6 s, with dots to show which. Its height is held so nothing moves. The level and the combo line are in the box. | 40 / 58 px |
| **E · Switch and cards** | B's switch, with the two answers as full-width cards: icon tile on the left, the plain words, and that coach's line inside each card, so both are read before picking. Under 700 px the card not picked drops its line. | 43 / 66 px |
| **F · One row** | One 48 px row: COACH switch, then COMBOS / FOCUS icon buttons. Coach on grows one line under it, in place: "Calls the combos: "Jab Cross Hook" · "Jab Cross Uppercut"". The smallest box by far. | 110 / 145 px |
| **G · Ask the coach** | A small chat: the coach asks "What do you want from me?", the two plain answers are gold reply buttons, and its answer bubble is the line it will say. Under 700 px the question is hidden and the replies stay. | 56 / 73 px |

Each look is checked in 3 states at 390x844, 360x740 and 360x640: 63 of 63 pass (`scripts/coach-looks-preview.mjs`,
which now takes `--looks`). Shots are in `docs/coach-box/shots-2/` (B to G).

### Recommendation for round 2: D

D is C (the owner's favourite) with the two things that make it clearer on a phone:
- A bigger COACH switch that is easy to hit and glows when on.
- A bubble that lets you hear the round before it starts: two real calls, or two real round openings.

The choice stays two plain tabs, and the level stays in the same box, so everything about the coach sits in one place.
It fits 360x640 with 40 px to spare.

If short phones matter most, F is the fallback: the same choice and the same line in a third of the height.

All lines shown still come from the app's data (`bc-07`, `bc-14`, `box-03`, and `box-04` for D's second focus line,
"Round 2. Cross Accuracy. Turn your hip over. Full extension."). No new spoken line: `test:spoken` passes 172 lines.

## Live: look D on the real screen (owner's pick, 2026-12-15)

`FightRoundsSetup.jsx` now draws the coach box as look D:
- A COACH OFF | COACH ON switch: 56 px tall, 48 px under 700 px. COACH ON glows, and the glow holds still under reduced motion.
- COACH OFF shows "Just the timer: bell, clock and rest."
- COACH ON opens the box in place:
  - the two-way choice, with megaphone and crosshair line icons;
  - the bubble of lines you'll hear;
  - the level (the DIFFICULTY label is hidden under 700 px, and the level's description sentence is gone);
  - for combos, one `CALLS · NAMES · COMBO · 3.5S · CHANGE` line that opens CALL STYLE, MODE and CADENCE.
- START uses the same line icons.

Behaviour is unchanged. The start payloads, `LAST_KEY`, the round caps, the ghost and challenge paths and the
steppers are untouched. A ghost challenge still locks COACH OFF and "Calls the combos". The mapping now lives in
`data/fightRoundsCoach.js` (`coachPath`, `choiceOf`, `focusFor`).

**The bubble's lines** come from `coachPreviewLines`, which uses the sessions' own generators with `peek`, so no
repeat-avoidance history is written:
- **Combo Coach:** two calls from round 1's deal, for that discipline, level, mode and the beginner's learned strikes,
  as formatCall speaks them in the call style.
- **Fight Focus:** rounds 1 and 2 as FightFocusTimer opens them. A round of 45 s or less says only "Round N.".
- **No lines:** for a discipline the data has no lines for, nothing is shown.
- **Motion:** the lines step every 2.6 s. Under reduced motion only the first shows.

**The /coach-looks gallery keeps its own copies** of the looks, so it still draws A to G exactly as they were shown.

**Tests:**
- `npm run test:rounds-coach` covers the mapping both ways and the source of every line, in all four disciplines,
  every level, both modes and both call styles. It also covers the beginner's arsenal, short rounds, the empty cases
  and that nothing is written.
- The smoke, no-scroll, recap and voice-probe scripts now pick "Calls the combos" and "Sets a focus each round".

**Folder tabs (owner, 2026-12-15).** COACH OFF | COACH ON is now the app's binder-folder tabs (`shared/FolderTabs.jsx`,
blue, 48 px). FolderTabs gained `kind="radio"`, which makes it a radiogroup of radios named "Coach", and per-item
`disabled` and `className` (other screens are unchanged). The picked tab runs into the coach box: the box has no top
edge and continues the tab's blue. COACH ON's glow sits on the tab (an opacity-only `::after`, still under reduced
motion). Look D in /coach-looks draws the same.

**EXAMPLE per level (owner, 2026-12-16).** The bubble now shows one short, curated EXAMPLE for the level that is
picked, so the difficulty chips show the progression. It updates when a chip or the combos / focus choice is tapped.
It replaces the dealt lines, the cycling and the dots, and the "you'll hear" preview code (with its `peek` flag) is gone.
- The examples live in `data/fightRoundsCoach.js` `COACH_EXAMPLES`: combos for 4 levels and focus for Fight Focus's 3
  levels, in boxing, kickboxing, Muay Thai and MMA.
- Every strike name an example shows has a clip of its own in both voices. The bubble only displays it; nothing new is
  spoken.
- **Owner's boxing lines, three names changed:** the coach has no clip for "Double Hook", "Hook to the Body" or
  "Power Cross". They are written as "Hook, Hook", "Body Hook" and "Cross".
- **Owner's fourth focus line has no level:** "Pivot and counter combos" (Advanced) has nowhere to go, because Fight
  Focus has only Easy, Normal and Hard.
- **Fit:** the bubble always keeps room for two lines. Under 760 px tall its text is 13 px, and under 700 px the box
  spacing tightens.
- **Audit:** `audit-no-scroll` now also opens combos at Normal, Hard and Advanced, and focus at Easy and Hard.
