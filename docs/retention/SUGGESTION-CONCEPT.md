# After-workout suggestion: concept

Status (2026-12-18): the FREE card (look A) is WIRED, owner preview only (section 11). The Pro layer
(section 10) and the quiet Pro note are still concept only. Before that: CONCEPT ONLY (2026-12-16). Owner's decisions of
2026-12-16: looks A (coach sheet, recommended) and B (next stage) are liked; the card is **free for
everyone** (the basic rules as built, 3 picks at most, no Pro lock after a workout); **Pro gets a card built
from the athlete's own training** (section 10). The rule module
(`components/training-mode/data/suggestions.js`) is pure and not called by any real screen. The looks are
on a hidden page, `/suggest-looks` (noindex, not linked from anywhere): `?s=<look>-<sample>`, for example
`?s=a-noabs`. With no `s` it lists every state. Pro states: `?s=a-pro-<athlete>` and `?s=b-pro-<athlete>`
(maya, dan, sam, leo, ana, kai, newbie); the free card with the quiet Pro note: `?s=a-hint-frequent` (shown), `?s=a-hint-occasional` (not shown), and `b-hint-...`.

The owner's idea: when a session ends, the coach suggests what to do next in a small card. After combos
or bag work, cardio or a cool-down. After a full-body workout, a stretch or cardio. If the week had no
abs, abs. A 15 to 20 minute cardio circuit. One tap opens a workout the app already has.

Files:

- `components/training-mode/data/suggestions.js`: the rules (`suggestNext`), the targets, the spoken lines.
- `scripts/test-suggestions.mjs` (`npm run test:suggestions`, part of `check:all`): every rule, plus a voice
  report that plans each spoken line against the real banks (`--json <file>` writes the missing keys).
- `components/training-mode/suggest-looks/`: the three looks (`SuggestLooks.jsx`) and the sample sessions
  (`suggestSamples.js`; `PRO_SAMPLES` there are the Pro sample athletes, with their banked rows).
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

## 7. Spoken coach lines it would need (the 8 free keys recorded 2026-12-18, both voices)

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
Recorded 2026-12-18 (PR on top of the card): the 16 clips are in the banks and `scripts/sweeps/suggest-card.mjs` holds
them in `test:spoken`. Nothing speaks them yet; the Pro lines (`allProSpokenLines`) are not recorded.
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

## 9. Open questions for the owner (free card)

1. ~~Which look~~: A and B liked (2026-12-16). C stays in the preview for reference only.
2. Should the coach say the suggestion out loud, or only show it? Speaking it means 16 new clips.
3. Is "this week" the last 7 days (as built) or the week streak's own week?
4. ~~Free for all?~~ Yes (2026-12-16). Pro athletes keep BURPEE HELL after a short session.
5. Until the cool-down and stretch are filmed, are the stand-ins (an easy 5-minute jog, the 90-second
   mobility block) good enough to show, or should those two picks stay hidden until 2027?

## 10. Pro: the personal layer (2026-12-16)

The owner: "Pro must cater to the user a lot more." The free card stays as it is (sections 2 to 8). A Pro
athlete gets the same gates and the same targets, but the picks are chosen from **their own training** and
each one says why **in their own numbers**. Still concept only: `suggestPro` and `athleteFacts` in
`data/suggestions.js` are pure and called by nothing but the hidden page and the test.

**Owner's answers (2026-12-16, applied):**

1. The quiet Pro note on the free card: only for a free athlete who **trains often** (about a session a
   day, 4+ days a week, held for 2 weeks), then rarely: at most once every **30 days**.
2. The late reminder: **from 18:00** (the 18:00 to 22:00 window, and on into the night until 04:00), still
   never for someone who usually trains in the evening.
3. After **more than 7 days off**: STRETCH first, then a **short workout of 10 minutes or under**.
4. Numbers are **shown only**. Speaking them is late 2027 (see "Late 2027" below).

### Free vs Pro

| | Free (everyone) | Pro |
|---|---|---|
| When it shows | after a finished session (the gates of section 2) | the same gates |
| Picks | 3 at most, from this session alone (+ "no core in 7 days") | **5 at most**, ranked, from this session **and** the last 14 / 30 days |
| Top pick | the rule's first pick | **COACH'S PICK FOR YOU**: the athlete's biggest gap, sized to the minutes they usually have left |
| Reason | generic ("Bring your heart rate down after the bag.") | in their numbers ("Core: 0 of the last 14 days. 12 minutes left of your usual 30.") |
| Gaps | core only, last 7 days | every region the athlete's **goal** cares about (upper, legs, core, cardio, rounds), last 14 days; weakest **muscle** of the month |
| Recovery | after a boss, MAX OUT, 45 min, 3rd session today | also after a **heavy week** (6 of 7 days, 1.5x the usual weekly minutes, 3 hard days in a row): rest and stretch only |
| Comeback | none | **first session more than 7 days after the last** (8+ days since it): STRETCH first, then a short, easy workout of **10 minutes or under** on their gap (an EASY Quick Mission, or a 30-on/30-off circuit); "two in a row" tomorrow |
| Late | none | **from 18:00** (through 22:00 and on until 04:00) for an athlete whose usual hour is before 17:00: stretch leads, nothing over 10 min |
| Finisher length | 15 or 20 min circuit | **5 to 20 min, sized** to their usual session length minus today's |
| Gear and discipline | none | Hybrid mission when they own light weights; rounds in **their discipline**, on the bag if they own one |
| Tomorrow | none | **one line**: rest (load, or their game plan's rest day), the week streak when it needs every day left, else the next gap at their usual length |
| Facts shown | none | up to 3 chips: week streak, POWER back, the gap, the usual minutes |
| Under 3 sessions | n/a | the free picks, with "Pro learns from your sessions: 2 more sessions to go." |
| Pro classic | n/a | BURPEE HELL after a short session (as before) |

**The quiet note for free athletes** (`proHintDue`, `frequentTrainer`, `PRO_HINT`): one grey line under
NOT NOW, "PRO builds this card from your own training." Text, not a button, no lock icon, no price. Shown
only to a free athlete who **trains often**: in each of the last 2 rolling weeks (the 7 days up to now and
the 7 before) on **4 days or more**, and **12 sessions or more** in those 14 days ("about one a day"; the
session just finished counts). Never to a Pro athlete, never on a recovery-only card. After it shows, not
again for **30 days** (`tm_suggest_hint_v1`). Why 30: a frequent athlete opens this card almost daily, so
once a month is the rarest repeat that still reaches them; it is one line that opens nothing. Preview:
`?s=a-hint-frequent` (shown) and `?s=a-hint-occasional` (3 days a week: not shown); also `b-hint-...`.

Late window, what was kept: the owner set 18:00 to 22:00. The rule starts at 18:00 and **keeps going after
22:00** until 04:00 (a session at 23:00 is later still, not less late). It still **never applies to an
athlete who usually trains in the evening** (usual hour 17:00 or later), so an evening regular is not told
to wind down every night; the cut-off moved from 20:00 to 17:00 with the window. With no usual hour yet,
the clock alone decides.

### The Pro features, and the data each needs

| Feature | Reads | Stored today? |
|---|---|---|
| Coach's pick: the gap (`gapOf`) | each row's regions over 14 days; profile `goal` | **No** for upper/legs/core (needs the row stamp `groups`/`focus`); yes for cardio and rounds (from the row `type`) |
| Weakest muscle of the month | each row's `groups` over 30 days | **No** (`groups` stamp) |
| Finisher sized to the minutes left | the usual session length (median of the last 10 rows' minutes) | Partly: Cardio (`completedTimeSeconds`), QM SOLO (`elapsedSec`), QM v2 (`workedSec`). **No** for Fit, Combo, Fight Focus, Camp, CC (`minutes` stamp). Falls back to the game plan's `sessionMinutes` (stored, `tm_game_plan_v1`) |
| Heavy week (recovery call) | training days in 7 (stored); minutes in 7 vs the 4 weeks before (needs `minutes`); hard days in a row | Days: yes. Minutes: **partly**. Hard: Fit's `difficulty` only, **no** elsewhere (`hard` stamp: boss, MAX OUT, HARD/ADVANCED, 45+ min) |
| Comeback | the last training day before today | Yes (rows' `completedAt`, as POWER reads it) |
| The quiet note: trains often | training rows of the last 14 days (`frequentTrainer`) | Yes (rows' `completedAt`) |
| Late | the usual hour (median of the last 10 rows' `completedAt`) | Yes |
| Tomorrow: streak | `computeWeekStreak` (rows + week target) | Yes (`tm_user_stats`, game plan target) |
| Tomorrow: rest day | game plan `restDays` | Yes (`tm_game_plan_v1`) |
| Gear | `tm_equipment` (LIGHT_WEIGHTS, HEAVY_BAG...) | Yes |
| Discipline | profile `discipline` | Yes (`tm_user_profile`) |
| Level | the mission is built at the athlete's own level (`quickMissionConfig` does this already) | Yes |
| The quiet note's timer | when the note was last shown | **No**: one small key, `tm_suggest_hint_v1` `{ lastShownAt }` |

**New recording, all on the session row in `tm_user_stats`** (the free card already asks for the first
three; Pro adds one):

- `kind`: the rules' kind (`combo`, `bag`, `rounds`, `quick`, `build`, `cardio`...).
- `groups`: the muscle groups (Workout Builder), or the Quick Mission focus (`focus`).
- `minutes`: the session's length, on every row.
- `hard` (Pro): `true` after a boss, MAX OUT, HARD or ADVANCED, or 45 minutes or more.
- `cardioDone` (Pro reads it too): the session's cardio finisher was finished.

Plus `tm_suggest_hint_v1` for the free note. Nothing new on the server: the rows already sync.

Until the stamps exist, Pro says only what it can know: a row of the window with no groups switches off
every upper/legs/core claim (the test holds this), cardio and rounds still work from `type`, and the usual
length falls back to the game plan. About two weeks after the stamp ships, every claim is backed.

### Ideas weighed

Kept: the coach's pick with a reason in the athlete's numbers; the gap over the goal's regions; weakest
muscle of the month (as the reason, and tomorrow's pick, not a pick of its own: it is too narrow for a
one-tap start); the recovery call; the finisher sized to the minutes left; tomorrow; up to 5 ranked picks;
"why this" on every pick. Added: **comeback** (POWER's rusty spell is the moment people quit; a first
session back should end on a win, not more work), **late session**, **gear and discipline**, and the
**learning** state (no fake personal claims for a new Pro).

Dropped: a **streak-saver pick after a workout** (today already counts as a training day, so a second
session saves nothing; the streak lives in tomorrow's line instead). **Near-miss history** (the retry log
keeps only today, and the near-miss panel already owns that moment). **Favourites** as a pick (they are
what the athlete already does; the card's job is what they skip).

### Sample athletes (the hidden page)

| Athlete | What Pro knows | Card |
|---|---|---|
| Maya | Build Strength, light weights, 30 min at 07:00; no core in 14 days, no hamstrings this month; today 18 min | CORE 12 min (Hybrid), CARDIO CIRCUIT, STRETCH; tomorrow LEGS ("Hamstrings: 0 of the last 30 days.") |
| Dan | Muay Thai, every day this week, 310 min vs a usual 105 | recover: STRETCH, COOL-DOWN; tomorrow REST |
| Sam | Lose Weight, 18 days off | comeback: STRETCH, then CARDIO CIRCUIT 10 (easy, 30 on / 30 off); tomorrow "15 MIN · ANY SESSION" |
| Leo | Boxing, conditioning goal, 35 min usual; no cardio or legs in 14 days; target 5 with every day left needed | CARDIO CIRCUIT 15, LEGS 10, COOL-DOWN; tomorrow CORE with the streak line |
| Ana | Get Fit, always 07:00, tonight 22:15 | late: STRETCH ("22:15, later than your usual 07:00."), CORE 5 |
| Kai | Get Fit, 30 min usual at lunch, today 10 min at 13:10; no core, no cardio | CORE 20, CARDIO CIRCUIT 10, BURPEE HELL, STRETCH (4 picks) |
| New Pro | 1 session banked | the free picks + "Pro learns from your sessions: 2 more sessions to go." |

Free athletes for the note: **frequent** (13 sessions in 14 days, 5 days each week: the note shows) and
**occasional** (6 sessions, 3 days a week: no note).

All 7 Pro athletes and both free ones fit 394x716, 360x640 and 390x844 in looks A and B with no scroll, every button 44 px or more
(`scripts/suggest-looks-preview.mjs`).

### New voice lines (list only: nothing recorded)

From `npm run test:suggestions` (the voice report now plans the Pro lines too):

| Line | Plays today? |
|---|---|
| `Welcome back.` `Big week.` `Late one tonight.` `Rest and stretch.` | no |
| `Coach's pick: core.` `Coach's pick: upper body.` | no (`coach's pick`, `core`, `upper body`) |
| `Coach's pick: legs.` `...: cardio circuit.` `...: rounds.` `...: finisher.` | only once `coach's pick` is recorded |
| `Tomorrow: rest.` `Tomorrow: train.` | no (`tomorrow`, `train`) |
| `Keep the streak alive.` | no |
| `5 minutes.` to `20 minutes.` | yes (closing takes) |

Keys so every Pro line plays at all: `welcome back`, `big week`, `late one tonight`, `rest and stretch`,
`coach's pick`, `core`, `upper body`, `tomorrow`, `train`, `keep the streak alive` (10 keys x 2 voices = 20
clips). Keys so they sound natural (one take per sentence with a colon): `coach's pick, core`, `coach's
pick, legs`, `coach's pick, upper body`, `coach's pick, cardio circuit`, `coach's pick, rounds`, `coach's
pick, finisher`, `tomorrow, rest`, `tomorrow, train`, plus the four plain sentences and `keep the streak
alive`: **13 keys x 2 voices = 26 clips**, on top of the free card's 16.

**The athlete's numbers are shown only** (owner, 2026-12-16). "Core: 0 of the last 14 days." and the chips
stay on screen; nothing the coach says carries them.

### Late 2027 (not in the build estimate)

As the owner asked, all Pro voice recording moves out of this build:

- **Spoken numbers**: a carrier sentence per number ("No core in two weeks.", "Eighteen days off."), about
  20 clips.
- **The Pro lines above**: 13 keys x 2 voices = 26 clips, with their spoken sweep and coverage (2 to 3 h).

Until then the Pro card **speaks only the lines the free card's recording covers** and shows the rest.
That means "Nice work.", "Up next: stretch.", "Up next: abs." for a core pick, "Up next: cardio circuit.",
the `N minutes.` closings and "Or call it a day." The Pro-only lines (`Coach's pick: ...`, `Welcome back.`,
`Tomorrow: ...`, `Keep the streak alive.`) are text on the card. Note: those 13 keys carry no athlete
numbers. If the owner wants the Pro coach to speak its own lines at launch and only the numbers to wait,
the 26 clips (2 to 3 h) come back into the estimate.

### Build size (Pro, on top of the free card's 14 to 16 h)

About **1 to 1.5 days (9 to 10 h)**, with no Pro voice recording (late 2027, above):

- the row stamps `hard` (and `minutes` on every mode, if the free card has not added it): 2 h
- `athleteFacts` reading the real stores (stats, profile, game plan, gear, week settings) and its test: 2 h
- the Pro states of the sheet (A, or B), the chips and tomorrow line, the learning line: 3 h
- the three new START targets: a sized Quick Mission (exists: `quickMissionConfig({ duration, focus })`), a
  sized circuit (exists: Cardio Mode custom intervals), rounds of the athlete's discipline (Just Train: check
  the one-tap path when wiring): 2 h
- the free note: `frequentTrainer` on the real rows, its 30-day store, and the owner's review fixes: 1 h
- the Pro card speaking only clips the bank holds (the free card's lines), the rest shown: 0.5 h

### Owner's answers (2026-12-16)

1. The quiet note: only for a free athlete who trains often (about a session a day, 4+ days a week, for
   2 weeks); then at most every 30 days. Built.
2. Late: from 18:00 (18:00 to 22:00, and on until 04:00); still never for an evening regular. Built.
3. Comeback (more than 7 days off): stretch first, then a short workout of 10 minutes or under. Built.
4. Numbers shown only; speaking them is late 2027. The estimate leaves out all Pro voice recording (see
   "Late 2027").

## 11. Stage 1: the free card, wired (2026-12-18)

Free for everyone once opened (the rules of section 2, at most 3 picks, never a Pro pick, no lock). Pro
(section 10) and the quiet Pro note are later stages.

**The gate.** `SUGGEST_CARD = false` in `data/suggestCard.js`: nobody sees the card except the owner
preview (`isOwnerPreview()`, `?owner=1` on a deploy preview). Set it to `true` to open it to everyone. Off,
App notes nothing, the end screens take nothing and no rule runs (the row stamp below still writes).

**Where it shows.** `shared/SuggestSheet.jsx` (look A, a bottom sheet over the end screen, 1.3 s after it
opens, after the 0.9 s XP count-up), on:

- the shared end screen `shared/MissionComplete.jsx` after a finished Fight Focus / Just Train, Combo Coach
  (both through `SessionSummary`), Workout Builder or program day, Quick Mission (guided and at your pace),
  Combat Conditioning; only on the `success` variant and never with the near-miss panel up;
- Cardio Mode's summary (`CardioSummary`, prop `suggest` from `CardioMode` only), once the run is logged
  (LOG CARDIO); SKIP LOGGING shows none.

Not on: a stopped, failed, refused or ended session (the near-miss panel's place), a lesson, under 3
minutes, a workout card run (its own results screen), the cardio finisher's own screens (the card opens on
the end screen after them; a finished add-on counts as `cardioDone`), Training Camp, the Arcade (not
wired: the classic stage clear has NEXT STAGE, camp and the v2 stages are a later stage).

The sheet is an overlay (`position: fixed`), so the locked end screen under it never moves or scrolls; NOT
NOW (or a tap on the dimmed screen) closes it for this end screen.

**The hand-off.** App calls `noteFinishedSession` as it banks a finished session (`finishedSession` /
`finishedQuest` in App); the end screen takes it once (`takeFinishedSession`). A new session start
(`freshStart`) clears it; a note older than 10 minutes is dropped.

**Recorded on each session row** (`stampLastSession` in data/userStats, for everyone, gate on or off):
`kind` (rounds, bag, combo, build, program, quick, classic, conditioning, cardio), `groups` (Workout Builder's
muscle groups), `focus` (a generated Quick Mission's focus), `minutes`. Cardio rows carry `kind: 'cardio'`
and `minutes` from `addCardioSession`. Optional fields on the local row only: no Supabase schema or RPC
change (the rows sync inside the snapshot as they are). A row without them (every row banked before) reads
as unknown, never as core. `hard` is not stamped (Pro, later). `cardioDone` is read from the end screen
(`cardioResult`), not stamped. The minutes come from the config (rounds × length + rests, the builder's
duration, the mission's minutes or its clock, the circuit's estimate + warm-up, the logged run).

**What each pick starts** (App `startSuggested`, every one through an existing App action, no setup
screen):

| Pick | Starts | Verified |
|---|---|---|
| ABS | `goQuickMissionActive(quickMissionConfig({ duration: 10, focus: 'CORE' }))` | driven: a CORE 10-min mission runs |
| CARDIO CIRCUIT | `goCardioMode({ setup: ROUNDS, CUSTOM, intervals 40/20 × 16 or 12, autoStart })` | driven: the 40/20 player runs; fixed: a handed-in `cfgByStyle` now keeps the other styles' defaults (CardioMode) |
| COOL-DOWN (stand-in) | `goCardioMode` RUNNING on JOG / EASY: a free run the athlete ends (GPS has no time limit), "about 5 minutes" | driven: the jog starts |
| STRETCH (stand-in) | `goMobility`: `shared/MobilityBlock` on its own screen (`mobility`), with no boss outro and DONE in place of SKIP → ROUND 1; banks nothing, ends Home | driven: the block runs, then Home |
| rounds (Pro only, not on the free card) | `goTimer(justTrainCfg({ discipline, rounds, roundSec, restSec }))`, the Just Train cfg | unit test only |
| BURPEE HELL (Pro only) | not wired (START returns false) | n/a |

Stand-ins carry the STAND-IN tag and "For now: ... The filmed routine comes in 2027." on the card.

**Voiceless.** The card shows the coach's line as text and says nothing; `test-suggestions` holds that
`SuggestSheet` imports no voice code. The stretch stand-in's block speaks its own existing lines (the boss
gate's, already in the bank) minus the boss outro. To speak the card later, record the 8 keys x 2 voices = 16
clips of section 7 (`nice work`, `up next, cool down`, `up next, stretch`, `up next, abs`, `up next, cardio
circuit`, `up next, burpee hell`, `no abs this week`, `or call it a day`), then add a sweep over
`allSpokenLines()` (`scripts/sweeps/`), list the screen for `voice:coverage`, call `preloadCoachLines` when the
sheet opens and speak `result.say`.

**Checks.** `npm run test:suggestions` (the rules, plus the wiring: gate, hand-off, sessions, row stamp,
targets, voiceless). `node scripts/suggest-live-check.mjs [--shots <dir>]` after `npm run -s build:web`:
drives a real Just Train TABATA to its end on a fake clock and checks card off for everyone, no card after a
stopped session, the card at 394x716, 360x640 and 390x844 with the end screen unmoved and unscrolled,
NOT NOW, and each pick's START (circuit, then the card on the logged cardio summary, stretch, abs,
cool-down).


## 12. Stage 2: the Pro card, wired (2026-12-18, owner preview)

**The gate.** `SUGGEST_PRO = false` in `data/suggestCard.js`, on top of `SUGGEST_CARD`: nobody sees the Pro card or
the free card's quiet note except the owner preview. Off, the free card is exactly stage 1. On, the existing
entitlement check (`isPro()`) decides: Pro athletes get the Pro card, free athletes the free card (plus the note when
due). **Until `PAYWALL_ENABLED` is on, `isPro()` is true for everyone**, so opening `SUGGEST_PRO` before the paywall
would give everyone the Pro card.

**The owner's switch.** On a test host only (a deploy preview or branch deploy `<name>--<site>.netlify.app`,
localhost) and only with the owner flag: `?pro=1` shows the Pro card, `?pro=0` the free card (and its note),
`?pro=auto` hands it back to the entitlement. It is remembered on that address (`tm_suggest_pro_view`). On the live
site (apptrainingmode.com, lovely-hummingbird-5282da.netlify.app) the URL and anything stored are ignored (tested, and driven on
a phone pointed at the live host name). Preview link: `<deploy preview>/?owner=1&pro=1` (or `&pro=0`).

**What the Pro card reads (stored data only).** The banked rows (`tm_user_stats`; the session's own row, banked a
moment before, is left out so it is not counted twice), the profile's goal and discipline, the game plan (usual
minutes until 3 sessions know them, rest days), the gear the athlete **set** (`tm_equipment`; never set = no gear
claimed, although `loadEquipment` assumes all gear for routing), the week target. Chips that name the week streak or
POWER show only while those features are on (`retentionOn`). Under 3 banked sessions: the free picks and "Pro
learns from your sessions: N more sessions to go.", no chips, no tomorrow. A fit row with no groups or focus in the
window switches off every upper / legs / core claim (stage 1). No discipline stored: the rounds pick says "ROUNDS"
and starts in the discipline open in the app. `hard` is now stamped on a HARD or ADVANCED session.

**Text only.** No speech, no new clips (the Pro lines are late 2027, section 10). The sheet imports no voice code.

**What each Pro pick starts** (App `startSuggested`, existing actions, driven in `scripts/suggest-live-check.mjs`):

| Pick | Starts | Driven |
|---|---|---|
| CORE / LEGS / UPPER BODY, FINISHER (Quick Mission) | `quickMissionConfig({ duration: 5..20, focus, workoutType: Hybrid when light weights are set, difficulty EASY in a comeback })` | CORE 20 (boxer), EASY CORE 10 (comeback) |
| CARDIO CIRCUIT (sized) | Cardio Mode ROUNDS 40/20 (30/30 in a comeback), 1 + rounds + 1 minutes | 20 min, 18 rounds, run and logged |
| `<DISCIPLINE>` ROUNDS | Just Train, rounds × 3:00, preset Bag when a bag is set | MUAY THAI 2 × 3:00 Bag |
| BURPEE HELL | the classic, as Quick Mission's startClassic (new: `w.classic`) | runs |
| CARDIO CIRCUIT / ABS / STRETCH / COOL-DOWN | as stage 1 | circuit, stretch (mobility block), cool-down (jog) |

**Checks.** `npm run test:suggestions` (the Pro wiring: gate, owner switch refused on the live host, stored-data
only, the live check's athletes, every Pro target). `node scripts/suggest-live-check.mjs` after `npm run -s
build:web`: stage 1 with `?pro=0`, then the athletes of `scripts/suggest-pro-athletes.mjs` (boxer with no core in 14
days at 394x716, 360x640, 390x844; heavy week; comeback after 9 days off at 19:26; Muay Thai fighter; frequent free
athlete with the note; the live-host refusal).
