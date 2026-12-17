# Prison Fighter routines in Combat Conditioning

Owner, 2026-12-17: "just add the workout routines into Combat Conditioning", the workout he
does himself: 3 minutes on the heavy bag, then a calisthenics circuit, every round.
Not a new feature: the five routines run in the existing Combat Conditioning player.

## What was added

- `data/combatConditioningData.js` `CC_PRISON_ROUTINES` (five routines) and `CC_PRISON_BAG`.
  Kept apart from `CC_PREBUILT_WORKOUTS`, which are dealt by score for the four presets:
  GAS TANK, POWER, STRIKE & STRENGTH and FIGHT ATHLETE deal exactly what they did.
- `data/combatConditioningGenerator.js` `prisonRoutineMission`: focus `prison` plus a routine id
  gives a mission of 6 drills a round: the bag (180 s), then the five stations at their reps,
  counted aloud like every Combat Conditioning rep drill. Rounds come from the ROUNDS stepper
  (2-12, default 10); REST is the rest between rounds. Inside a round: 5 s off the bag, 3 s
  between stations (a rest of 0 would stall the player, see "Gaps"). The reps do not change
  with INTENSITY.
- `CombatConditioningSetup.jsx`: each routine is a CIRCUIT PRESET of its own (owner, 2026-12-17:
  no separate button). With them shown the nine presets sit three across as short tiles, each
  routine next to the preset it is closest to:
  GAS TANK, PRISON CLASSIC, BOXING BLITZ / POWER, STRIKE & STRENGTH, KICKSTORM /
  MUAY THAI GAUNTLET, FIGHT ATHLETE, MMA SURVIVAL. A routine's tile has a gold edge and an
  "80 REPS · BAG" line. The hero, WORKOUTS list, time estimate, Customize and START CIRCUIT
  work as for the other presets; Customize hides WORK (the bag is always 3:00). With
  Customize open the tiles fold into one row that slides sideways, opened on the picked one.
  **Owner preview only** (`tm_owner_preview`): everyone else sees the four presets as before.
  `PRISON_ROW` opens them for everyone.
- Tests: `npm run -s test:cc-prison` (760 checks, in `check:all` and CI). The Combat Conditioning
  sweep (`scripts/sweeps/small-sources.mjs`) now deals every routine, with and without the bag,
  and says the real 180 s. No-scroll audit states `cc_setup_owner`, `cc_prison`,
  `cc_prison_custom`, `cc_prison_player`, `cc_owner_gas`. (With Customize open, a preset's page
  already scrolls inside by 32 px at 360x640 for everyone today; with the nine presets it is
  14 px; those states are not in the audit.)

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
