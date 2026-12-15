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
