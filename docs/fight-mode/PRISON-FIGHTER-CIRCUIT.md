# Prison Fighter routines in Combat Conditioning

Owner, 2026-12-17: "just add the workout routines into Combat Conditioning", the workout he
does himself: 3 minutes on the heavy bag, then a calisthenics circuit, every round.
Not a new feature: ten routines run in the existing Combat Conditioning player, dealt from the four presets.

## What was added

- `data/combatConditioningData.js` `CC_PRISON_ROUTINES` (ten routines), `CC_PRESET_POOLS` and `CC_PRISON_BAG`.
  Kept apart from `CC_PREBUILT_WORKOUTS`, which are dealt by score for the four presets:
  GAS TANK, POWER, STRIKE & STRENGTH and FIGHT ATHLETE deal exactly what they did.
- `data/combatConditioningGenerator.js` `prisonRoutineMission`: focus `prison` plus a routine id
  gives a mission of 6 drills a round: the bag (180 s), then the five stations at their reps,
  counted aloud like every Combat Conditioning rep drill. Rounds come from the ROUNDS stepper
  (2-12, default 10); REST is the rest between rounds. Inside a round: 5 s off the bag, 3 s
  between stations (a rest of 0 would stall the player, see "Gaps"). The reps do not change
  with INTENSITY.
- Five more routines in the same format (owner: "make 5 more"), library moves only:
  **Cellblock Cardio** (Mountain Climbers, Prison Squats, Shoulder Taps 20 each; Bear Crawls, Flutter Kicks 10),
  **Lockdown Legs** (Wide Squats, Reverse Lunges, Calf Raises 20; Jump Squats, Single-Leg Glute Bridges 10),
  **Solitary Strength** (Wide Push-Ups, Superman Banana Rolls, Leg Raises 20; Diamond Push-Ups, Reverse Snow Angels 10),
  **Yard Day** (Push-Ups, Lunges, Russian Twists 20; Inchworm Push-Ups, Glute Bridges 10),
  **Fight Night** (Knuckle Push-Ups, Squats, Heel Touches 20; Sprawls, Bird Dogs 10).
- `CombatConditioningSetup.jsx`: the four presets look and sit exactly as before. Each has a POOL
  (`CC_PRESET_POOLS`): its own workout plus the routines that fit it. Picking a preset deals one
  at random (`dealPresetWorkout`), again on every re-pick and every visit; the athlete does not
  choose and there is no re-roll. The deal is held in state, so the hero, WORKOUTS list, time
  and START CIRCUIT all show and run the same workout. A dealt routine reads PRISON on the hero
  tag and "Prison" under the preset's stat, sets 10 rounds, HIGH, BAG and rest 0 (between rounds;
  the routine keeps its own short rests inside a round), and Customize hides WORK.
  **Owner preview only** (`tm_owner_preview`): everyone else gets each preset's own workout, as
  today. `PRISON_POOLS` opens the pools for everyone.

  | Preset | Pool |
  |---|---|
  | GAS TANK | its own, Prison Fighter Classic, Cellblock Cardio |
  | POWER | its own, Kickstorm, Lockdown Legs |
  | STRIKE & STRENGTH | its own, Boxing Blitz, Muay Thai Gauntlet, Solitary Strength |
  | FIGHT ATHLETE | its own, MMA Survival, Yard Day, Fight Night |
- Tests: `npm run -s test:cc-prison` (1,647 checks: ten routines, clips, pools, the random deal, in `check:all` and CI). The Combat Conditioning
  sweep (`scripts/sweeps/small-sources.mjs`) now deals every routine, with and without the bag,
  and says the real 180 s. No-scroll audit states `cc_setup_owner`, `cc_prison` (GAS TANK re-picked until it
  deals a routine), `cc_prison_custom`, `cc_prison_player`.. Customize and WORKOUTS open in a capsule card (below).

## Bag work or shadowboxing

Combat Conditioning has one substitution: EQUIPMENT. A drill whose gear is not in the
chosen equipment is left out. For these routines the bag drill is swapped instead of dropped:
EQUIPMENT **BAG** runs Round-Based Bag Work, **NONE** or **WEIGHTS** runs Shadowbox Rounds (both
in the library, both recorded). Each routine's bag focus (boxing, kicks, knees...) shows under
the drill as its coaching cue; it is not spoken.

Later idea (owner): a voice command, "bag work" or "substitute shadowboxing", to switch it
without touching the phone. Not built.

## Exercises: the spec against the library

All stations are library exercises with a plain clip in both voices; no new line was recorded.

| Spec | Used | Why |
|---|---|---|
| 20 abs (your pick) | Sit-Ups | one fixed ab move; no picker in Combat Conditioning |
| bodyweight rows | Inverted Rows | the library's name; needs a bar or sturdy table |
| hanging knee tucks | Hanging Knee Raises | the library's name (needs a bar) |
| step-back burpees | Burpees | no step-back burpee in the library; the cue says nothing extra |
| alternating knee drives | High Knees | no alternating knee drive in the library |
| controlled sprawls | Sprawls | the library's name |

Every other station has the spec's own name. Alternating moves count each side as one rep.

## Gaps against the spec (not built)

- **The circuit is counted, not a 2:00 clock.** Combat Conditioning counts every rep drill
  aloud and ends it on the last rep (default cadence 2 s a rep), so 80 reps plus the station
  calls take about 3 minutes, not 2. A 10-round workout reads ~63 min (plus warm-up), not 50.
  A real 2:00 FIT ROUND (one timer over five stations, reps logged after) would need a new
  drill type in the player.
- **Rest 0 stalls the player.** When a drill ends with the countdown already on 0, a rest of 0
  never changes it and the next drill never starts (`CombatConditioningActive.jsx`, the effect on
  `remaining`; found by reading the code, not reproduced in a browser). The routines keep every rest above 0. The presets' REST stepper still allows 0:
  worth checking separately.
- No per-round combo calls on the bag, no rep logging of short rounds, no 5-10 round limit, no
  difficulty scaling of the reps, no ab picker.

## Waiting on the owner

- Step-Back Burpees and Alternating Knee Drives as library exercises (recorded in both voices),
  if the stand-ins are not right.

## CUSTOMIZE and WORKOUTS in a capsule (owner, 2026-12-18, everyone)

Both rows stay on the setup as buttons with their summaries (CUSTOMIZE (OPTIONAL) ~N MIN; WORKOUTS and
the drill names). A tap opens the app's capsule, `GrowModal variant="split" size="card"` (merged from
#105, commit 77a226b4): the row splits and a compact card opens over the dimmed page. CUSTOMIZE holds the
same rows as before; WORKOUTS lists every drill, scrolling inside the card under its fixed title. DONE, X,
Escape or a tap on the dim close it the same way; reduced motion opens it at once. Settings, saved values,
totals and the dealt circuit are unchanged. The page no longer grows when Customize opens, so its
Customize-open states (`cc_custom`, `cc_workouts`, `cc_prison_custom`, `cc_prison_workouts`) are in the
no-scroll audit again.
