# Missing loops and redos (2026-12-20, second update)

Replaces the 2026-12-05 list (91 of 474 missing): that list is gone, most of it was made. Every loop that exists is in `LOOPS-DONE.md`.

## Where the app stands

Measured with the app's own lookup (`loopFor`) on the loop list in this branch (**641 loops**: 17 more approved today, and 16 names linked to loops that show the same move):

| Part of the app | Moves | With a loop | Missing |
|---|---|---|---|
| Fit Mode library, live (`active: true`) | 434 | 433 | **1** |
| Quick workouts | 17 | 17 | 0 |
| Programs | 60 | 59 | 1 |
| Missions | 88 | 57 | **31** |
| New moves | 16 | 16 | 0 |

The 53 Fit Mode moves marked `active: false` are not in the app and are left out (generic headings such as Arms/Back and Agility/Balance, and held-back moves). They are not counted as missing.

## Missing: a loop still has to be made

### Live Fit Mode library (1)

- Triceps: Dumbbell Kickbacks. Needs footage.

### Library moves held back, no loop yet (10)

Not in the app today. They need a loop only if the owner turns them back on: Back Lever Push-Up, Cable Front Raises, Bodyweight Curls, Chain Skull Crushers, Glute-Ham Developer Raises, Light Dumbbell Kickbacks, Light Dumbbell Hip Thrust, Hamstring Walkouts, Sliding Leg Curls, Clamshells.

### Missions (31)

Dumbbell Swings, One-Arm Dumbbell Swings, Kettlebell Presses, Kettlebell Rows, Dumbbell Power Cleans, Power Cleans, Hang Power Cleans, Hang Muscle Cleans, Three-Step Ground-to-Overheads, Bar-Facing Burpees, Step-Over Burpees, Burpees Over the Bell, Weighted Turkish Get-Up, Front-Rack Good Mornings, Plank Pull-Throughs, Knee Plank Pull-Throughs, Devil Presses, Double Devil Presses, Hip Thrusts, Explosive Overhead Presses, Explosive Front Squats, Two-Hand Rows, Two-Hand Presses, and the backpack versions (Backpack Deadlifts, Backpack Rows, Backpack Dead Bugs, Suitcase Deadlifts, Backpack Suitcase Deadlifts, Backpack Pull-Throughs, Backpack Halos, Backpack Devil Presses).

### Programs (1)

Pseudo Planche Push-Ups.

### Linked to an existing loop (owner, 2026-12-20)

Torso Twists → Medicine Ball Squeeze Twist; Lunge Hops → Jumping Lunges; Clean and Jerks and Hang Power Clean + Push Press → Barbell Clean and Push Press; Push Jerks → Barbell Push Press; Front-Rack Reverse Lunges → Goblet Reverse Lunges; Dead-Stop Barbell Rows → Barbell Bent-Over Rows; Dumbbell Halos → Kettlebell Halos; Muscle Clean and Strict Press → Barbell Clean and Strict Press; Kettlebell Dead Bugs → Medicine Ball Dead Bug (the weighted dead bug; plain Dead Bugs keeps its own loop); Ab Rollouts → Ab Wheel Rollouts; Dumbbell Floor Presses → Dumbbell Floor Press; Kettlebell Push Presses → Kettlebell Push Press; Front Squat + Push Press → Front Squat to Push Press; Ground-to-Overheads → Plate Ground to Overhead; Push Press → Plate Push Press. All in `loop-match-include.json` (`aliases`).

## Redos needed

### Failed render, needs a new take (cap: 1,804 of 1,850 used)

The render service refused these clips (content filter) or the check found the move wrong. Redo needs a cap raise; the clearer ones first.

| Stretch | Move | Why it failed |
|---|---|---|
| 25c4c55473-02 | Hack Squat | filter refusal, twice |
| 2e3c7a063c-01 | One-Arm High Pulls | filter refusal |
| 41b8fb80d9-01 | Calf Raises | the render did not show the move (owner: redo) |
| 44c6a39d18-01 | Explosive Medicine Ball Push-Ups | the render did not show the move (owner: redo) |
| 46a6ebaf54-01 | Concentration Curls | filter refusal, twice |
| edf98098bd-02 | Plyo Push-Ups | filter refusal, twice (owner: redo) |
| 8ca063974e-01 | Medicine Ball Wall Throw | wall not drawn; a burpee version exists (Medicine Ball Wall Throws + Burpees) |

### Skipped, needs better footage first

- 45f487f753-01 Dumbbell Bench Press Decline: poor crop, filter refusal twice (owner: redo).
- 62cd1e6b60-01 Gorilla Squat Walks: poor crop, filter refusal twice (owner: redo).

### Redo asked by the owner on the board

- 1b6d3dc2f8-01 Teep to Roundhouse: only the bag, take out the T; film from the back view only.

### Rejected by the owner (no redo asked)

Reverse Barbell Wrist Curls (be5f454a18-01, redone once, rejected again), Cable Woodchop (e10a368810-01).

## To film

- Teep to Roundhouse: back view, bag only, no T.
- Teep to Knee: first 2 s were bad, the rest good (approved as is; retake only if wanted).
- Typewriter pull-ups clip.
- Shuttle Runs: the athlete leaves the frame in the footage.
- Cleaner takes for the filter-refused moves above: shirt on, athlete centred, camera still, no travelling.
- Dumbbell Kickbacks (the one live Fit Mode move without a loop).
- The old "40 stretches" are done: 35 approved; what is left is the failed takes above. Wrist-Assisted Pull-Up is dropped (owner: use the approved Wrist Grip Single-Arm Pull-Ups).
- Mission moves above with no footage (burpee variants, devil presses, kettlebell presses and rows, Three-Step Ground-to-Overheads, Two-Hand Rows and Presses, Dumbbell Swings, Plank and Knee Plank Pull-Throughs).
- Coach clips for every new name (both voices) are listed in `PENDING.md`; not recorded now.

## Also open

- 12 stretches parked as several-workout stretches. Standing Knee Drives (91299942cf-01, made 2026-12-20) is waiting for the owner on the board.
- Owner's custom item "Alternate Kettlebell to press / Around the world catch" has no stretch behind it.
- Three moves held out of the library, waiting for the owner: Alternating Weighted Glute Bridges, Single-Arm Narrow Triceps Extensions, Single-Arm Suitcase Carries.
- `Run` (file `run-treadmill`) shares a name with a library move called Run; kept separate.
