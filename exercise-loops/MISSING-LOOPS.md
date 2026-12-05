# Exercises still without an animated loop (2026-12-05)

Measured from the app's own lookup (`loopFor` over the active library): **383 of 476** exercises have a loop, **93** do not. A majority was passed long ago (the "276 of 552, majority 277" line in `PENDING.md` is out of date).

Regenerate with `node --no-warnings --import ./scripts/extensionless-loader-register.mjs <script>` over `FIT_MODE_EXERCISES` and `loopFor`; nothing here needs the board.

## The 93, by primary muscle

### Biceps (16)

| Exercise | Gear | Level |
|---|---|---|
| Alternating Hammer Curl to Press | Weighted | Normal |
| Bicep Curl 21s (Barbell) | Weighted | Normal |
| Bicep Curl with Static Hold (using dumbbells) | Weighted | Normal |
| Bodyweight curls | Bodyweight | Normal |
| Cable Bicep Curl with Straight Bar | Cable | Normal |
| Cable Bicep Curls | Cable | Normal |
| Cable Concentration Curls | Cable | Normal |
| Cable Curl Drop Set | Cable | Normal |
| Isometric Towel Curls | Bodyweight | Easy |
| Resistance Towel Curls | Bodyweight | Easy |
| Light Dumbbell Curls | Weighted | Easy |
| Dumbbell Curls | Weighted | Normal |
| Reverse Curls | Weighted | Normal |
| Concentration Curls | Weighted | Normal |
| Incline Dumbbell Curls | Weighted | Normal |
| Band Curls | Band | Easy |

### Hamstrings (15)

| Exercise | Gear | Level |
|---|---|---|
| Barbell Good Mornings | Weighted | Normal |
| Cable Pull Throughs | Cable | Normal |
| Falling Tower | Bodyweight | Normal |
| Fire Hydrants | Bodyweight | Normal |
| Horse Stance | Bodyweight | Normal |
| Sandbag Good Mornings | Weighted | Normal |
| Lying Hamstring Bridge | Bodyweight | Easy |
| Light Dumbbell Good Mornings | Weighted | Easy |
| Single-Leg Romanian Deadlift | Bodyweight | Normal |
| Nordic Curl Negatives | Bodyweight | Hard |
| Hamstring Walkouts | Bodyweight | Normal |
| Sliding Leg Curls | Bodyweight | Normal |
| Romanian Deadlifts | Weighted | Normal |
| Stiff-Leg Deadlifts | Weighted | Hard |
| Sumo Deadlifts | Weighted | Normal |

### Quads (11)

| Exercise | Gear | Level |
|---|---|---|
| Alt One Leg Wall Sit | Bodyweight | Easy |
| Alternating Reverse Lunge with Hop | Bodyweight | Normal |
| Barbell Forward Lunges | Weighted | Normal |
| Barbell Overhead Lunges | Weighted | Normal |
| Barbell Reverse Lunges | Weighted | Normal |
| Barbell Walking Lunges | Weighted | Normal |
| Battle Ropes x Jump Lunge | Cable | Normal |
| Bike Sprints | Machine | Hard |
| Light Goblet Squat | Weighted | Easy |
| Supported Split Squat | Weighted | Easy |
| Kettlebell Hold Static Lunges | Weighted | Normal |

### Glutes (11)

| Exercise | Gear | Level |
|---|---|---|
| Glute-Ham Developer Raises | Weighted | Normal |
| Weighted Hip Thrusts | Weighted | Normal |
| Glute Bridge Hold | Bodyweight | Easy |
| Standing Glute Kickbacks | Bodyweight | Easy |
| Light Dumbbell Hip Thrust | Weighted | Easy |
| Clamshells | Bodyweight | Easy |
| Frog Pumps | Bodyweight | Easy |
| Single-Leg Hip Thrusts | Bodyweight | Normal |
| Dumbbell Hip Thrusts | Weighted | Normal |
| Banded Glute Bridges | Band | Easy |
| Band Lateral Walks | Band | Easy |

### Core (8)

| Exercise | Gear | Level |
|---|---|---|
| Ab Rollouts | Weighted | Easy |
| Adductor Plank | Bodyweight | Normal |
| Barbell Landmine Rotations | Weighted | Easy |
| Barbell Torque | Weighted | Hard |
| Boat Pose | Bodyweight | Hard |
| Cable Oblique Pushdown | Cable | Easy |
| Knee Plank Hold | Bodyweight | Easy |
| Weighted Plank | Weighted | Hard |

### Back (7)

| Exercise | Gear | Level |
|---|---|---|
| Archer Inverted Rows | Bodyweight | Normal |
| Assisted Pull-Ups | Band | Normal |
| Assisted Pull-Ups (using a band) | Band | Normal |
| Light Dumbbell Row | Weighted | Easy |
| Supported Dumbbell Row | Weighted | Easy |
| Band Pull-Aparts | Band | Easy |
| Band Lat Pulldown | Band | Normal |

### Shoulders (7)

| Exercise | Gear | Level |
|---|---|---|
| Cable Front Raises | Cable | Normal |
| Cable Shrugs | Cable | Normal |
| Wall Arm Raises | Bodyweight | Easy |
| Seated Light Shoulder Press | Weighted | Easy |
| Shoulder Taps | Bodyweight | Easy |
| Handstand Hold | Bodyweight | Hard |
| Front Raises | Weighted | Normal |

### Triceps (7)

| Exercise | Gear | Level |
|---|---|---|
| Barbell Overhead Triceps Extension | Weighted | Normal |
| Bench or Step Triceps Dips | Bodyweight | Normal |
| Cable Rope Overhead Triceps Extension | Cable | Normal |
| Cable V-Bar Pushdown | Cable | Normal |
| Chain Skull Crushers | Weighted | Normal |
| Light Dumbbell Kickbacks | Weighted | Easy |
| Dumbbell Kickbacks | Weighted | Easy |

### Chest (6)

| Exercise | Gear | Level |
|---|---|---|
| Assisted Wall Handstand Push-Up | Band | Hard |
| Back Lever Push-Up | Bodyweight | Normal |
| Band-Assisted Push-Ups | Band | Normal |
| Barbell Bench Press (Flat/Incline/Decline) | Weighted | Normal |
| Light Dumbbell Floor Press | Weighted | Easy |
| Dumbbell Floor Press | Weighted | Easy |

### Full Body (3)

| Exercise | Gear | Level |
|---|---|---|
| Air Boxing Combos | Bodyweight | Normal |
| Battle Bike | Machine | Normal |
| Burpees | Bodyweight | Normal |

### Calves (2)

| Exercise | Gear | Level |
|---|---|---|
| Single Leg Calf Raises | Bodyweight | Normal |
| Dumbbell Calf Raises | Weighted | Normal |

## Moves that can probably share one loop

- Curls: Dumbbell Curls, Light Dumbbell Curls (same move, lighter), Incline Dumbbell Curls (different bench angle, its own loop), Concentration Curls and Cable Concentration Curls.
- Hip thrusts: Dumbbell Hip Thrusts, Light Dumbbell Hip Thrust, Weighted Hip Thrusts.
- Rows and presses: Light Dumbbell Row and Supported Dumbbell Row; Dumbbell Floor Press and Light Dumbbell Floor Press; Seated Light Shoulder Press.
- Kickbacks: Dumbbell Kickbacks and Light Dumbbell Kickbacks.
- Assisted Pull-Ups and Assisted Pull-Ups (using a band) are the same move written twice.
- Good mornings: Light Dumbbell Good Mornings, Barbell Good Mornings, Sandbag Good Mornings (same hinge, different load).
- Barbell lunges: Forward, Reverse, Walking and Overhead are four different loops; Light Goblet Squat shares with the Goblet Squat family.

Burpees is missing on purpose: the plain-Burpees match was removed by the 2026-11-30 name audit because the loop on the board was the eight-count burpee with a push-up. It needs its own loop.

## Other things that wait on the owner (from `PENDING.md`)

- Three moves held out of the library: Alternating Weighted Glute Bridges, Single-Arm Narrow Triceps Extensions, Single-Arm Suitcase Carries (the questions are in `PENDING.md` section 5).
- Lunge Hops: left out on purpose; the owner can say it is the same move as Jumping Lunges.
- Six stretches ticked on the board but never made: Calf Raises, Concentration Curls, Dumbbell Shrugs, Glute Bridges, Hack Squats, Kettlebell Presses (a Generate run).
- Batch 2: 41 loops are prepared in `exercise-loops/factory/batch2/` (paid render still to do; the Higgsfield balance is about 0.02 now).
- Filming: 233 moves still to film on the owner's doc (30 skipped from the first list, 203 for after the app is published); the 35 TRX base moves are not in the app yet. Reminders are set for 2027-02-01 and 2027-04-01.
