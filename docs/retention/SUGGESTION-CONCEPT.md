# After-workout suggestion: concept

Status: CONCEPT ONLY (2026-12-16). Nothing is live and no session flow changed. The rule module
(`components/training-mode/data/suggestions.js`) is pure and not called by any real screen. The looks are
on a hidden page, `/suggest-looks` (noindex, not linked from anywhere): `?s=<look>-<sample>`, for example
`?s=a-noabs`. With no `s` it lists every state.

The owner's idea: when a session ends, the coach suggests what to do next in a small card. After combos
or bag work, cardio or a cool-down. After a full-body workout, a stretch or cardio. If the week had no
abs, abs. A 15 to 20 minute cardio circuit. One tap opens a workout the app already has.

Files:

- `components/training-mode/data/suggestions.js`: the rules (`suggestNext`), the targets, the spoken lines.
- `scripts/test-suggestions.mjs` (`npm run test:suggestions`, part of `check:all`): every rule, plus a voice
  report that plans each spoken line against the real banks (`--json <file>` writes the missing keys).
- `components/training-mode/suggest-looks/`: the three looks (`SuggestLooks.jsx`) and the sample sessions
  (`suggestSamples.js`).
- `app/suggest-looks.tsx`: the hidden route.
- `scripts/suggest-looks-preview.mjs`: photographs every state at 394x716, 360x640 and 390x844. It fails on
  scroll, sideways overflow, anything off screen, cut text, or a button under 44 px.

## 1. What a finished session records today

There are two sources: the row banked in `tm_user_stats` (data/userStats.js), and what App still holds in
memory when the end screen opens (`cfg`, `comboCfg`, `fitCfg`, `qmCfg`, `ccMission`, the cardio result).
`tm_last_session_v1` (data/lastSession.js) keeps the config of the **last started** session only.
`tm_last_kind_v1` (data/lastKind.js) keeps only the Home top-card kind.

| Session | Row `type` in userStats | What the row keeps | What the end screen has in memory |
|---|---|---|---|
| Fight Focus / Just Train | `Fight Focus` (`justTrain`, `arcade`, `from`) | done/total rounds, XP | `cfg`: discipline, rounds, round length, rest, preset label (`Bag 6×3`), difficulty |
| Combo Coach | `Combo Coach` | done/total rounds, XP | `comboCfg`: discipline, rounds, round length, difficulty, strikes |
| Workout Builder / Program day | `Fit Mode` (`program`, `from`) | done/total exercises, difficulty, XP | `fitCfg`: **muscleGroups**, equipment, duration, programId, cardio add-on |
| Quick Mission (guided / at your pace) | `Quick Mission` (v2: `missionId`, `level`, `workedSec`; solo: `elapsedSec`) | counts, XP, a few v2 fields | `qmCfg`: **focus** (Full Body / Upper / Lower / Core / Combat), duration, classic `mission`, cardio add-on |
| Combat Conditioning | `Combat Conditioning` | drills and rounds done, XP | `ccMission`: drills, equipment (Heavy Bag), warm-up |
| Training Camp | `Training Camp` | rounds, camp level, XP | the camp session |
| Cardio Mode | `Cardio` | method, cardioType, **completedTimeSeconds**, distance | the cardio result |
| Arcade | `Fight Focus` or `Fit Mode` with `arcade: true` | counts, XP | series and stage (boss flag) |

So the **current** session is fully known at its end screen. **History** is not: no row keeps the muscle
groups, the Quick Mission focus, the discipline or the minutes (Cardio and Quick Mission SOLO excepted).
The "no abs this week" rule therefore needs one new field on each row (see section 6). Until it exists,
a row with no groups and no focus counts as "unknown" and never as core, so the rule suggests abs a little
too often, never too rarely.

## 2. The rules (data/suggestions.js)

Input: `session` = `{ kind, outcome, minutes, groups, focus, preset, boss, maxEffort, cardioDone }`, plus
`history` (recent rows `{ kind, groups, focus, at }`), `pro`, `sessionsToday`, `now`. Output: `{ show, gate,
items, say, restOnly }`, where each item is `{ id, title, why, minutes, target, needsNewRoutine, standIn,
pro, rule }`. `target` is the existing workout the item opens, or `'needs-new-routine'` with a `standIn`.

Kinds: striking = `combo`, `bag` (the Just Train Bag preset, or Combat Conditioning with a heavy bag),
`rounds`, `conditioning`, `camp`, `arcade-fight`. Fit = `quick`, `build`, `program`, `classic`, `arcade-fit`.
Also `cardio`. Quiet = `practice`, `lesson`.

1. **Gate.** No card unless the session finished (`outcome === 'pass'`). A partial, failed, refused or
   ended session gets the near-miss panel there instead, so the two never compete. No card after a lesson,
   or after a session under 3 minutes.
2. **Recovery only.** After a boss, MAX OUT, 45 minutes or more, or a third session today (retrySafety's
   daily cap), only cool-down or stretch is offered, never more work.
3. **Striking (combos, bag, rounds, camp...):** cardio circuit and cool-down. Cool-down leads after 25
   minutes or more. Cardio leads after a short session.
4. **Fit:** stretch and cardio circuit. A full-body session (upper and lower, or Quick Mission FULL BODY)
   says so in the stretch's reason. The stretch leads after 25 minutes or more.
5. **After cardio:** cool-down, then stretch. Never more cardio.
6. **No abs:** if this session did not train core and no row in the last 7 days (rolling) did, add ABS (a
   10-minute Quick Mission CORE). It ranks high after a short session or an upper-only or lower-only one.
7. **Cardio circuit, 15 to 20 minutes:** 20 minutes after a session under 20, else 15. Either way it is
   40 seconds on and 20 off (2 + 16 rounds + 2, or 1 + 12 + 2). Skipped when the session already ran its
   cardio finisher (`cardioDone`, the existing add-on).
8. **Short session (under 15 minutes):** more work leads (cardio, abs) and recovery goes last. A Pro athlete
   also gets BURPEE HELL (a 9-minute Pro classic).
9. **Free vs Pro:** a free athlete never sees a Pro target: no lock appears after a workout.
10. **At most 3 picks**, ranked by a small score. Ties keep the rule order. The first pick is the one the
   coach says.

What the samples give:

| Sample | Picks |
|---|---|
| Combos, 30 min | COOL-DOWN, CARDIO CIRCUIT (15) |
| Bag, short (12 min) | CARDIO CIRCUIT (20), COOL-DOWN |
| Full body, 35 min | STRETCH, CARDIO CIRCUIT (15) |
| No abs (chest + triceps, 18 min) | ABS, CARDIO CIRCUIT (20), STRETCH |
| Short, free (Quick Mission Lower, 8 min) | CARDIO CIRCUIT (20), STRETCH |
| Short, Pro | CARDIO CIRCUIT (20), BURPEE HELL, STRETCH |
| After a 27-min run, no core this week | COOL-DOWN, STRETCH, ABS |
| Arcade boss, 40 min | COOL-DOWN only |

## 3. Where it shows (recommendation: one place)

Put it on the **shared end screen, `shared/MissionComplete.jsx`**. Every mode already lands there (Fit,
Quick Mission, Combat Conditioning, the Fight Rounds and Combo summary through `SessionSummary`), so one
hook covers them all. The card opens once, as a sheet, after the XP count-up has finished. It does not
open:

- when the near-miss panel shows (the rules' gate already says so),
- when the GAME OVER board opens first (it opens after that board closes),
- in the middle of the cardio finisher flow (it opens on the end screen that follows),
- on the classic Arcade stage clear, which has its own NEXT STAGE.

Of the three looks, **A, the coach sheet, is recommended.** It has one clear pick with a big START, the
others as rows, and NOT NOW. **C, the slide-up strip,** is the quietest and fits "small card" best, but on
a 360x640 phone it covers the end screen's own buttons until it is closed. **B, next stage,** is the most
"game" of the three and the heaviest.

The end screen is locked (no scroll), so the card is a sheet over it, not a card inside it.

## 4. How it deep-links (all existing App actions)

| Pick | App action | What it is handed | Exists |
|---|---|---|---|
| ABS | `goQuickMissionActive` | `quickMissionConfig({ duration: 10, focus: 'CORE' })` | yes (the Fit hub's one-tap start) |
| CARDIO CIRCUIT | `goCardioMode` | `entry.setup` = ROUNDS, CUSTOM, `cfgByStyle.intervals` = 40/20 x 16 (or 12) | yes (Home's Continue path); check the custom-cfg key when wiring |
| BURPEE HELL (Pro) | `goQuickMissionActive` | `buildNamedMission('burpee_hell')`, as QuickMissionSetup's `startClassic` | yes |
| COOL-DOWN | needs a new routine. Stand-in: `goCardioMode` | an easy 5-minute jog (`effortMode: 'jog'`, `effortTier: 'easy'`) | stand-in yes |
| STRETCH | needs a new routine. Stand-in: `shared/MobilityBlock` | 6 named moves, 90 s, voiced | the block yes; it needs a small route of its own (it lives inside the boss gate) |

START runs the pick straight away, with no setup screen (it is a suggestion: one tap). Its session banks
like any other session of that mode. The suggestion card itself banks nothing.

## 5. Free vs Pro

Every pick opens a free mode: Quick Mission, Cardio Mode, and the stand-ins. The only Pro pick is BURPEE
HELL (`pro: true` in data/workoutLibrary), offered to a Pro athlete after a short session. A free athlete
never sees it, so no lock and no paywall appears after a workout. While the paywall is off, everyone counts
as Pro (`isPro()`), so everyone would get BURPEE HELL. **Recommendation:** keep the card free for everyone.
It exists to bring people back, like the retention features.

## 6. What is missing

**New routines to film (owner, 2027):**

- **Cool-down**, about 5 minutes: walk, breathing, light shake-out. Stand-in: an easy 5-minute jog in
  Cardio Mode.
- **Stretch**, about 5 minutes, full body. It overlaps the 40 stretches ticked but never made
  (`exercise-loops/PENDING.md`, section 3). Stand-in: the 90-second mobility block.

**New data to record (small, no new screens):**

- On every session row in userStats: `kind` (the rules' kind, including `bag`), `groups` (the muscle groups,
  or the Quick Mission focus mapped to them) and `minutes`. This feeds the no-abs rule and lets history
  replace guesses.
- `cardioDone` on the end screen state: whether the session's cardio add-on was finished (App already knows
  this; `cardioContext.mainCompleted` and the hybrid bonus key).
- Sessions today, for the recovery-only rule: already countable from the rows' `completedAt`.

**Code still to write when it is built:** the MissionComplete hook and sheet, the kind/groups/minutes
stamp on the rows, the mobility block's own route, and the five App calls above.

## 7. Spoken coach lines it would need (NOT recorded)

The coach says the intro, the first pick and its minutes, then the way out. Example: "Nice work. No abs
this week. Up next: abs. 10 minutes. Or call it a day." Names and numbers sit after a colon or in their
own sentence (CLAUDE.md), so the minutes reuse the bank.

| Line | Plays today? |
|---|---|
| `Nice work.` | from two pieces (`nice` + `work`) |
| `Up next: cool down.` | from `up next` + `cool down` |
| `Up next: cardio circuit.` | from three pieces (`up next` + `cardio` + `circuit`) |
| `Up next: stretch.` | **no** |
| `Up next: abs.` | **no** |
| `No abs this week.` | **no** |
| `Up next: Burpee Hell.` | **no** |
| `Or call it a day.` | **no** |
| `5 minutes.` `9 minutes.` `10 minutes.` `15 minutes.` `20 minutes.` | yes (closing takes) |

**Keys to record so every line plays at all** (5 keys x 2 voices = 10 clips; `npm run test:suggestions`
lists them): `stretch`, `abs`, `no abs this week`, `burpee hell`, `or call it a day`.

**Keys to record so the lines sound natural** (one take per sentence, the owner's rule of 2026-11-13; a
sentence with a colon is one recording, key = its phrases joined with `, `):

- `nice work`
- `up next, cool down`
- `up next, stretch`
- `up next, abs`
- `up next, cardio circuit`
- `up next, burpee hell`
- `no abs this week`
- `or call it a day`

That is 8 keys x 2 voices = 16 clips, which covers the 5 above. The `N minutes.` closings already exist.
When it is wired, add a sweep (`scripts/sweeps/`) over `allSpokenLines()` so `test:spoken` holds it.
The screen that speaks must also be listed for `voice:coverage`. `preloadCoachLines` runs when the card
opens.

## 8. Build size

About **2 days (14 to 16 h)** for the version without the filmed routines:

- the MissionComplete hook, the sheet (look A) and its gates: 4 h
- the row stamp (kind, groups, minutes), the history read and its test: 3 h
- the five START calls in App, and the mobility block's route: 3 h
- recording and cleaning 16 clips, a spoken sweep, coverage: 2 to 3 h
- the no-scroll preview at three phone sizes, check:all, owner review fixes: 2 h

Swapping the stand-ins for the filmed cool-down and stretch in 2027 is about half a day once the videos
exist (two routines in the player, plus their coach lines).

## 9. Open questions for the owner

1. Which look: A (coach sheet, recommended), B (next stage) or C (slide-up strip)?
2. Should the coach say the suggestion out loud, or only show it? Speaking it means 16 new clips.
3. Is "this week" the last 7 days (as built) or the week streak's own week?
4. Should the card be free for all (recommended), and should Pro athletes get BURPEE HELL after a short session?
5. Until the cool-down and stretch are filmed, are the stand-ins (an easy 5-minute jog, the 90-second
   mobility block) good enough to show, or should those two picks stay hidden until 2027?
