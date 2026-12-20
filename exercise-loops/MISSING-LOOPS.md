# Missing loops and redos (2026-12-20)

Replaces the 2026-12-05 list (91 of 474 missing): that list is gone, most of it was made. Every loop that exists is in `LOOPS-DONE.md`.

## Where the app stands

Measured with the app's own lookup (`loopFor`) on the loop list in this branch (**624 loops**, `test:loops` ok, 76.7 MB):

| Part of the app | Moves | With a loop | Missing |
|---|---|---|---|
| Fit Mode library, live (`active: true`) | 434 | 433 | **1** |
| Quick workouts | 17 | 17 | 0 |
| Programs | 60 | 56 | 4 |
| Missions | 95 | 52 | **43** |
| New moves | 16 | 15 | 1 |
| Board's own list (library + quick + mission + program + new) | 552 | 492 (89 %) | **60** |

The 53 Fit Mode moves marked `active: false` are not in the app and are left out (generic headings such as Arms/Back and Agility/Balance, and held-back moves). They are not counted as missing.

## Missing: a loop still has to be made (60)

### Live Fit Mode library (1)

- Triceps: Dumbbell Kickbacks. Needs footage or a new render (its light version is also still held back).

### Library moves held back, no loop yet (11)

Not in the app today. They need a loop only if the owner turns them back on: Back Lever Push-Up, Cable Front Raises, Bodyweight Curls, Chain Skull Crushers, Ab Rollouts, Glute-Ham Developer Raises, Light Dumbbell Kickbacks, Light Dumbbell Hip Thrust, Hamstring Walkouts, Sliding Leg Curls, Clamshells.

### Missions (43)

Dumbbell Swings, One-Arm Dumbbell Swings, Kettlebell Presses, Kettlebell Push Presses, Kettlebell Rows, Kettlebell Dead Bugs, Dumbbell Power Cleans, Dead-Stop Barbell Rows, Front-Rack Reverse Lunges, Front-Rack Good Mornings, Push Press, Push Jerks, Clean and Jerks, Power Cleans, Hang Power Cleans, Hang Muscle Cleans, Muscle Clean and Strict Press, Hang Power Clean + Push Press, Front Squat + Push Press, Ground-to-Overheads, Three-Step Ground-to-Overheads, Bar-Facing Burpees, Step-Over Burpees, Burpees Over the Bell, Weighted Turkish Get-Up, Backpack Deadlifts, Backpack Rows, Backpack Dead Bugs, Suitcase Deadlifts, Backpack Suitcase Deadlifts, Plank Pull-Throughs, Knee Plank Pull-Throughs, Backpack Pull-Throughs, Dumbbell Halos, Backpack Halos, Hip Thrusts, Devil Presses, Double Devil Presses, Backpack Devil Presses, Explosive Overhead Presses, Explosive Front Squats, Two-Hand Rows, Two-Hand Presses.

### Programs (4) and new moves (1)

Pseudo Planche Push-Ups, Lunge Hops (left out on purpose until the owner says it is the same move as Jumping Lunges), Torso Twists, Push Press (camp). New move: Seated Knee Tucks.

## Redos needed

### Failed render, can be redone (credits needed, cap is spent: 1,488 of 1,500)

The render service refused these clips (content filter) or the check found the move wrong. Redo needs a cap raise; the clearer ones first.

| Stretch | Move | Why it failed |
|---|---|---|
| 25c4c55473-02 | Hack Squat | filter refusal, twice |
| 2e3c7a063c-01 | One-Arm High Pulls | filter refusal |
| 2fdbe0d359-02 | Wrist assisted pull-up | filter refusal, twice (owner: redo) |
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

Bulgarian Jump Lunges with High Knee (09459defcd-07), Reverse Barbell Wrist Curls (be5f454a18-01, redone once, rejected again), Cable Woodchop (e10a368810-01).

## To film

- Teep to Roundhouse: back view, bag only, no T.
- Teep to Knee: first 2 s were bad, the rest good (approved as is; retake only if wanted).
- Typewriter pull-ups clip.
- Shuttle Runs: the athlete leaves the frame in the footage.
- Cleaner takes for the filter-refused moves above: shirt on, athlete centred, camera still, no travelling.
- Dumbbell Kickbacks (the one live Fit Mode move without a loop).
- The 40 stretches waiting for the owner to film or review (`PENDING.md`).
- Coach clips for every new name (both voices) are listed in `PENDING.md`; not recorded now.

## Also open

- 13 stretches ticked on the board but not made; 12 parked as several-workout stretches.
- Owner's custom item "Alternate Kettlebell to press / Around the world catch" has no stretch behind it.
- Three moves held out of the library, waiting for the owner: Alternating Weighted Glute Bridges, Single-Arm Narrow Triceps Extensions, Single-Arm Suitcase Carries.
- `Run` (file `run-treadmill`) shares a name with a library move called Run; kept separate.
