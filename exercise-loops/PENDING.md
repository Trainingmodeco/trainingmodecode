# Waiting on the owner (read this first, and remind them)

Written 2026-11-22, last updated 2026-12-20 (sections 2, 5, 9 and 10). The owner said: do not record now, remind me later, and tell me what is submitted and what is missing.

## 1. New exercise names: ADDED and RECORDED 2026-11-27 (loops still staged)

The owner said "21 new exercise names please add". The 24 loops in `factory-loops/` that had no exact library entry came to 21 names; 10 of
them are new exercises and were added to the library (`fitModeExerciseDataLoops.js`, each with a `// loop: <slug>` comment naming its staged
loop, no `videoUrl`; the loops are NOT copied into `public/` and the loop catalogue and board files are untouched). 402 exercises now.

- Lat pulldowns (Cable): Lat Pulldowns, Close-Grip Lat Pulldowns, Wide-Grip Lat Pulldowns, Single-Arm Lat Pulldowns (each side)
- Bulgarian Jump Lunges with High Knee (Bodyweight, Hard; each side; gear chip BODYWEIGHT + BENCH OR STEP via `gearNote.js`)
- Squat to Fake Thai Roundhouse, Stienborn Squat (the owner's spelling; the lift is usually written Steinborn), Alternating Dumbbell Punches to the Sky
- Crossed-Leg Crunches, Cross Push-Ups (the cue was written from the loop frames: one hand across and ahead of the other, hands switching each rep; worth a look)

Recorded in both voices (bank v30): 9 names x 5 lines (name, complete, straight into, skipping to, back to) = 45 keys, 90 clips. Cross Push-Ups needs no
clip of its own (both banks already play it from "cross" + "push ups", so `test:spoken` lists nothing for it); record "cross push ups" and its four lines
if the owner wants it as one take.

Not added, and why (21 names = 10 added + 3 already there + 6 extra loops + 2 cardio):
- Windshield Wipers: the same move as **Seated Ab Windshield Wipers**, already in the library (library-questions.md says so).
- Landmine single-arm row and Landmine single-side row: the same move, already **Landmine Single-Arm Rows** in the library.
- Extra loops of moves the app already has (no new name): Jumping Lunges (2), Weighted Punches (2), Dumbbell Bench Press, Kettlebell Swings,
  Parallel-Bar Dips, Alternating Roundhouse Kicks.
- Cardio, not an exercise entry: Treadmill sled hands on handles, Treadmill sprint.

When the owner says push the loops, attach them to these entries (the `// loop:` comments name them).

## 2. Where things stand (updated 2026-12-13; the old "276 of 552" count is long out of date)

Measured with the app's own `loopFor` over the active library (434 exercises after 40 were retired on 2026-12-13): **430 have a loop** since the push of 2026-12-13 (a majority passed long ago). The map is in `LOOPMAP-2026-12-13.md`: 180 reuse aliases, 6 loops derived from existing ones, 40 redundant or unused exercises retired. 4 library exercises stay without a loop (Front Raises, Dumbbell Kickbacks, Fire Hydrants, Band Pull-Aparts); the doc says why.
The loops of that map are pushed (521 loops in the app).

**Recounted 2026-12-16** with the same `loopFor` over every move the app can show (`board/board.json` entries):
- Library: as above (430 of 434 active). Quick Mission pools: all have one. New exercises: all but **Seated Knee Tucks**.
- **Shown only in Programs, 7 without a loop:** Jump Rope, Pseudo Planche Push-Ups, Lunge Hops (left out on purpose: the owner can say it is the same move as Jumping Lunges), Torso Twists, Push Press, Reverse Calf Raises, Scissor Tricep Kickbacks.
- **Loadout mission moves, 51 without a loop** (the biggest gap left; mostly kettlebell, barbell complexes and backpack versions): Dumbbell Swings, One-Arm Dumbbell Swings,
  Kettlebell Hang Cleans, Kettlebell Presses, Kettlebell Push Presses, Kettlebell Rows, Kettlebell Dead Bugs, Dumbbell Power Cleans, Dumbbell Hang Clean & Press, Dumbbell Thrusters,
  Dumbbell Halos, Dead-Stop Barbell Rows, Front-Rack Reverse Lunges, Front-Rack Good Mornings, Push Press, Push Jerks, Power Cleans, Hang Power Cleans, Hang Muscle Cleans,
  Muscle Clean and Strict Press, Clean and Jerks, Hang Power Clean + Push Press, Front Squat + Push Press, Ground-to-Overheads, Three-Step Ground-to-Overheads,
  Explosive Front Presses, Explosive Overhead Presses, Explosive Front Squats, Front Squat Hops, Two-Hand Rows, Two-Hand Presses, Bar-Facing Burpees, Step-Over Burpees,
  Burpees Over the Bell, Devil Presses, Double Devil Presses, Weighted Turkish Get-Up, Suitcase Deadlifts, Plank Pull-Throughs, Knee Plank Pull-Throughs,
  Goblet Bulgarian Split Squats, Goblet Lateral Lunges, Hip Thrusts, Bent-Knee Bench Dips, and the backpack moves (Backpack Deadlifts, Backpack Rows, Backpack Dead Bugs,
  Backpack Suitcase Deadlifts, Backpack Pull-Throughs, Backpack Halos, Backpack Devil Presses). Many could take a reuse alias like the 2026-12-13 map (a backpack move
  shown by its dumbbell loop, say) before anything is filmed.

## 3. Ticked on the board but never made (40 stretches)

Needs a Generate run. Six of them are exercises the app still lacks a loop for: Calf Raises, Concentration Curls, Dumbbell Shrugs, Glute Bridges, Hack Squat (Hack Squats), Kettlebell Presses.

- **Reverse Curls**: DONE 2026-11-27. Added to the library (`biceps_reverse_curls_core`) and its five coach lines (name, complete,
  straight into, skipping to, back to) recorded in both voices (bank v29).
- **"Your pace. Tap DONE when the set is done."**: nothing to record. Both phrases ("your pace", "tap done when the set is
  done") are in both banks since 2026-11-23; the note that it was silent was out of date (the comment near line 288 of
  scripts/spoken-sweeps.mjs says the same and is stale too). If the owner still hears silence on that line, it is a
  playback problem, not a missing clip.

## 4. After the app is published on the app store: film the rest (owner, 2026-11-28)

The owner filmed the most-used moves on 2026-11-28: 225 videos, 145 moves ticked on the "Filmed" tab of the filming doc
(https://claude.ai/artifact/428RJ5fSspnKYNLdTYwqey, doc id 1873bb56-add3-4037-8d4e-3f7dd71dae7a). About 80 clips are moves the owner added
that were not on the list, or second takes; the owner will send the names (Google Photos cannot be opened from here), and the videos were still
uploading. Still to film: 233 moves on the first tab, "Still to film": 30 skipped from the first list (most used: 21 TRX/other moves and the 9
bag moves) and 203 for after the app is published. The 4 "slow" moves (Slow Mountain Climbers, Slow Tyson Push-Ups, Slow Dive Bombers,
Slow Bodyweight Rows) need no filming: the owner (2026-11-28) said they can be recreated by slowing the original clip; they are listed at the end of that tab.
  **Done 2026-12-09** (owner: "any slow stuff you can just do that"): `slow-mountain-climbers`, `slow-tyson-push-ups`, `slow-dive-bombers`, `slow-bodyweight-rows` are the loops of Mountain Climbers, Tyson Push-Ups, Dive Bomber Push-Ups and Inverted Rows at half speed (`factory/tools/slow.mjs`), attached in `loop-match-include.json`; tick them off the filming list.

- Reminders are scheduled as one-shot tasks: **2027-02-01** (Quarter 1) and **2027-04-01** (Quarter 2 fallback), 10:00 Pacific, push to the owner's phone.
  When the owner talks about loops, exercises or recording, say in one line that the rest of the filming is due then.
- When clips come in: add the exercises to the library (the TRX base moves, 35 new, are not in the app yet and need entries, group and gear; 21 of them were
  filmed), record the coach names in both voices (CLAUDE.md, "The coach's voice"), and attach the loops only when the owner says push.
- The list's data is from the board of 2026-11-21; re-run `exercise-loops/board/gen-list.mjs` before acting on it, because loops approved since
  then are not taken off it.

## 5. Loops pushed to the app (owner said "push all the current approved loops", 2026-11-30)

- 466 approved loops (45 library + 421 factory) are in the app as tight-cropped 480 px videos in `public/static/exercise-loops/` (54.7 MB), found by exercise id or name (`data/exerciseLoops.manifest.json`, 311 ids, 494 names). Nothing downloads until a screen that shows a loop is open. See `README.md` "How the loops reach the app".
- 20 board matches were removed by a name audit because the loop shows a different move than the app exercise (for example "Push-Ups" would have shown a clasped-hand push-up; plain Burpees would have shown the eight-count burpee with a push-up). The list is `loop-match-exclude.json`; delete a pair there and run `npm run build:loops -- --only none` to bring a match back. Worth the owner's eye: Push-Ups, Burpees, Deadlifts, Triceps Dips, Sit-Ups still have no loop of their own.
- The library loops that were never approved on the board (29 of the 45) went in too: they were counted in the 276-of-552 progress from the start.
- Library entries for the moves that had a loop but no entry: DONE 2026-12-01 (second batch). 147 loops, each judged from a frame of the loop, then re-read by a second agent:
  85 new library moves (`fitModeExerciseDataLoops.js`, 487 exercises now; TRX moves are tagged Cable so the Workout Builder never deals them, `gearNote.js` labels them TRX),
  27 loops attached to an existing move the owner had named differently, and 8 second takes (`exercise-loops/loop-match-include.json`, read by `build-exercise-loops.mjs`),
  24 left out of the library on purpose (Fight Mode technique drills such as the checks, kicks, shadowbox and one-two, the assault bike, the rowing and treadmill
  sprint, and the two warm-up routines; they still show by their own name where a screen says it). Coach names: the 67 new names (plain clips, both voices) are in the banks (v32); `voice:coverage --strict`, `test:spoken`, `test:clips` and `test:voice` pass. Only the names are needed
  (the lines around a name, "Straight into X", "Skipping to X", "Back to X", "X complete", tile from the name and the clips the banks already have). One take was picked by hand: the female
  "Box jump push up burpees" (the female voice said it as a double take in 17 of 17 takes; the picked one is one voice, one group, but has a 0.29 s pause inside and ends a little abruptly: worth a listen).
  `voice-names.mjs` now counts TRX and MMA as spelled out ("T R X") when it judges speed, and has `--rejudge`.
  **Three moves wait for the owner** (held out of the library, their loops show nowhere yet): Alternating Weighted Glute Bridges (the loop has the dumbbell on the floor,
  not on the hips: keep the name and remake the loop, or call it a bodyweight move?), Single-Arm Narrow Triceps Extensions (what does narrow mean here, and is it its own move?),
  Single-Arm Suitcase Carries (the loop never walks: it bends to the dumbbell like a single-side deadlift, so a new carry or the existing Single-Side Dumbbell Deadlifts?).
- Batch 2: DONE 2026-11-30 (298 credits; Higgsfield balance after it 602.07): 41 rendered, 35 approved by the owner and pushed in PR #29 (511 loops then). The record is in `factory/batch2/run-2026-11-30/`.
  **6 refused twice by the render service** ("not allowed" / "something went wrong", no credits spent), they need a new export of the footage or another clip:
  Plyo Push-Ups, Dumbbell Bench Press Decline, Wrist-assisted one-arm pull-up, Gorilla squat walks, Hack Squat, Concentration Curls.
  **Not rendered, they need the owner's laptop/PC footage:** the 9 stretches in `factory/batch2/skipped.json` and the 28 Friday-batch stretches (folder `Photos-1-001`).
- Render prices changed on 2026-11-30: the flash model is 1080p only and 2 credits a second.
- Run 1 of 2026-11-30 (11 loops made, 1 failed and refunded, 134 credits) is on the board's REVIEW tab for the owner.

## 6. Reminders the owner asked for (2026-12-06)

- **Google Play developer account**: pay the one-time fee ($25; the owner said "$29", Google's fee is $25) and start identity verification this week. It can take days and gates the Android release; a new personal account also needs a closed test with testers for about two weeks (verify the current number).
- **Film the last 40 stretches this week**: the owner is on military drill, off Thursday, free to film after work (about 0730 to 1600 duty); the Navy boxing gym in Ventura is mostly empty and is where most of it will be shot (martial-arts moves at the same spot as the combat-sports videos, fitness moves in another area of that gym).
- Phone reminders are scheduled: 2026-12-08 18:30 (fee), 2026-12-10 18:00 (filming), 2026-12-12 10:30 (weekend check). When the owner talks about loops, exercises, recording or the store, say in one line that these two are still waiting.

## Lighter coach clips (owner, 2026-12-08): LATER, only after the voice is verified everywhere
Do NOT touch the clip format until every line is confirmed working and every recording present on Android Chrome, the
installed web app and iPhone Safari (VOICE CHECK + the voice chip on the owner's phone). Then re-open the comparison
(12 clips, five formats): Opus 24k (about 83 MB of 218) with MP3 as the fallback where Opus does not play, or AAC 32k (plays
everywhere, about 145 MB). Opus 16k only if it plays on both Android and Apple. Remind the owner when the voice is
verified or when clips come up. Coach's corner voice pack: after release.

## 7. Sounds on hold (owner, 2026-12-08)

The owner is collecting free game sounds from Freesound for the app and said: hold on the sounds for now, just remind me. Nothing is wired in. First one seen:
"Teleport In Arrival" by Qvantor (https://freesound.org/people/Qvantor/sounds/880773/), CC0, 2.6 s, 48 kHz 24-bit stereo WAV. Its pack is
https://freesound.org/people/Qvantor/packs/46764/. Only the saved web page reached the session (no audio; the session cannot reach cdn.freesound.org), so the
owner has to send the `.wav` files themselves, one per message (about 4 of them). When the owner brings up sounds, tap effects or hub transitions, say in one line
that the sounds are waiting; check each file's licence when it arrives. The hub tap effects themselves are built and pushed (branch `claude/hub-tap-effects-179668138010820`,
owner preview only) and wait for the owner to say "open the pull request".

## 8. Later, 2027: after-workout suggestions (owner's idea, 2026-12-15, not now)

After a session the coach suggests what to do next, so the app gives a reason to come back:
- after a combo session: cardio, or a cool-down / stretch;
- after a full-body workout: stretching or cardio;
- a workout that had no abs: an abs routine;
- after bag work: a 15 or 20 minute cardio circuit.

Needs first: a cool-down stretch routine filmed and recorded (the owner is fine doing that), and clips for every new
spoken line in both voices (CLAUDE.md voice rule). Nothing is built. Also listed in `RETENTION-PLAN.md`'s release
table under 2027. Remind the owner in one line when 2027 planning or recording comes up.

## 9. Coach's Tapes: the six long-form follow-along videos (none filmed yet; written 2026-12-16)

**What they are.** Six full workouts the coach films once and puts on his YouTube channel. The app is only the shelf
(`components/training-mode/data/tapes.js`): the athlete picks a tape, PLAY opens it on YouTube (so YouTube keeps the view), and on coming back says
how it went (cleared, partial, skip). XP is on trust and capped: 3 XP a minute of tape, half for a partial, each tape pays once a day and two tapes a day
at most; CLEARED unlocks after 60 % of the tape's length. A cleared tape counts as a training day even when the cap paid 0 XP.

**Status.** No tape has a video (`youtubeId` is empty on all six), and the shelf is hidden from everyone but the owner's phone (the one that unlocked
the Strike Lab): `ENABLED_FOR_EVERYONE = false` in `tapes.js`.

| # | Tape | What to film | Length | Gear | XP | Shelf | Filmed version of |
| --- | --- | --- | --- | --- | --- | --- | --- |
| #01 | Kickboxing Basics | Shadowboxing, 3 rounds | 22 min | No gear | 66 | Fight | the 7-Day Shadowbox Mini program |
| #02 | Deadly Seven | 7 rounds of 7 moves x 7 reps: Burpees, Push-Ups, Jump Squats, Lunges, Sit-Ups, Mountain Climbers, Tuck Jumps; 20 s rest between rounds | 30 min | No gear | 90 | Fit | Deadly Seven (Quick Mission) |
| #03 | One-Bell 300 | Kettlebell, 300 reps in all | 25 min | 1 kettlebell | 75 | Fit | Quick Mission |
| #04 | Heavy Bag: 6 Rounds | Bag work, 6 rounds | 24 min | Bag + gloves | 72 | Fight | (tape only) |
| #05 | Calisthenics Power | Calisthenics, 4 rounds | 25 min | Pull-up bar | 75 | Fit | (tape only) |
| #06 | Fight Conditioning | Conditioning, 5 rounds | 20 min | No gear | 60 | Fight | (tape only) |

About 2.4 hours of finished video in all. Only Deadly Seven has its moves written in the app (`data/namedWorkouts.js`); for the other five the title,
rounds, length and gear above are all the app says, so the coach chooses the moves. Keep each length close to the table: the XP and the 60 % unlock follow it.

**When a tape is up on YouTube:**
1. Paste its link on the owner's phone (the tape's link field on the shelf): it works at once, but only on that phone.
2. For everyone: put the video id in that tape's `youtubeId` in `tapes.js` (and in `content-kit/content-kit.json`), and ship.
3. When the tapes to launch with are in, flip `ENABLED_FOR_EVERYONE` to `true`.
4. Run `npm run -s test:tapes`; if a length changed, change `minutes` too (it sets the XP).

Also still without a video (short technique tutorials, not tapes): Practice mode techniques; the list is `MISSING-VIDEOS.md` section 2.
When the owner talks about filming, YouTube or the tapes, remind them of this section in one line.

## 10. Loops waiting for your approval (2026-12-16, filmed 2026-12-10 and 11)

Twelve loops are on the Exercise Loop Board's REVIEW tab. Nothing is in `public/` and nothing is attached to a library entry until you say "push".

- Moves the app already has, with no loop: Jump Rope, Goblet Bulgarian Split Squats, Goblet Lateral Lunges, Reverse Calf Raises, Scissor Tricep Kickbacks, Bent-Knee Bench Dips.
- New names (not in the app; they need coach clips in both voices once you approve them, do not record yet): Weighted Glute Kickbacks, Push-Up Kickouts, Doorframe Rows, Single-Arm Doorframe Rows, Squat Knee Strikes, Alternating Cherry Pickers.
- Weighted Glute Kickbacks is not the triceps Dumbbell Kickbacks: that one still has no loop.

Cost note: `hf_mult_motion_control_flash` charged 4 credits a second of driving clip in this run (196 credits for 12), not 2. Get a live price before the next batch.

### 10b. Five more loops on the board (2026-12-20, filmed 2026-12-12 and 13 in San Pedro)

On the REVIEW tab with the twelve above, nothing in `public/`, nothing attached until you say "push".

- Library moves with no loop today: Fire Hydrants, Band Pull-Aparts, Front Raises (the Front Raises loop raises and curls, check it).
- New names (need coach clips in both voices once approved, do not record yet): Plank Up-Downs, Plank Arm Shuffles.
- Price this run: 16 credits for a 4 s driving clip, 24 for 6 s (96 credits for the five).

### 10c. Twelve more loops on the board (2026-12-20, San Pedro, filmed 2026-12-12 and 13)

On the REVIEW tab, nothing in `public/`, nothing attached until you say "push". Only 12 of the 50 asked for: the rest of the 158 clips repeat moves that already have loops, are bag work the Fit Mode library does not hold, or were filmed too far away.

- New names (need coach clips in both voices once approved, do not record yet): Barbell Overhead Lunges, Single-Arm Dumbbell Devil Press, Single-Arm Kettlebell Overhead Squat, Double Kettlebell Overhead Press, Skater Hops, Plate Push Press, Plate Punch-Outs, Plate Uppercuts, Plate Ground to Overhead, Knee Strike Burpees, Explosive Front Presses, Front Squat to Push Press.
- The barbell lunge and the kettlebell overhead squat play once and fade; the skater hop figure drifts toward the frame edge.
- Price this run: 16 credits for a 4 s driving clip, 20 for 5 s (200 credits for the twelve).

### 10d. Four more loops on the board (2026-12-20, San Pedro)

On the REVIEW tab, nothing in `public/`, nothing attached until you say "push". Asked for 20: only four more clips were new moves and filmed close enough (the rest repeat moves with loops, or the athlete is a few pixels tall).

- New names (need coach clips in both voices once approved, do not record yet): Front Squat Hops, High Knee Skips, Front Kick to Knee Raise (clip list called it Lunge to Chamber, check the name), Teep to Knee (seen from behind).
- High Knee Skips and Teep to Knee play once and fade.
- Price this run: 16 credits for 4 s, 24 for 6 s, 32 for 8 s (88 credits for the four).

### 10e. Twenty-one equipment versions on the board (2026-12-20, San Pedro plus the band pull-up)

On the REVIEW tab, nothing in `public/`, nothing attached until you say "push". These are second loops of moves the library already has, drawn with the real equipment (barbell, dumbbell, kettlebell, plate, medicine ball), so no new names to record.

- Barbell: Power Clean, Overhead Press, Clean and Push Press, Clean and Strict Press, Front Squats, Deadlifts, Romanian Deadlifts, Push Press, Seated Front Press, Close-Grip Rows. Dumbbell: Floor Press, Snatches (two takes), Hang Clean Press, Thrusters. Also Medicine Ball Dead Bug, Kettlebell Push Press, Archer Push-Ups on Bench, Sumo Squat Hold, Plate Goblet Squats.
- Assisted Pull-Ups (band): made from the existing pull-up loop with a band drawn in, as asked. The figure turns around mid-rep, check it. Barbell Push Press looks see-through in the middle.
- Still no footage for the open list items: Superman Pulls, Resistance Towel Curls, Sliding Leg Curls, Cable Oblique Pushdown, Clamshells, Glute-Ham Raises.
- Price this run: 4 credits a second of driving clip, 392 credits for the 21.

## 10f. Kettlebell variants and San Pedro movement loops (2026-12-20)

On the Exercise Loop Board for approval. Nothing is attached to the library yet.

New names (not in the app; each needs a coach clip in both voices later, do not record now): Goblet Reverse Lunges, Kettlebell Side Lunge, Sandbag Carries, Sandbag Lift to Shoulder, Jump Rope, Battle Ropes to Burpee, Battle Rope Plank Shakes.

Variants of moves the library already has: Kettlebell Sumo Squats, Kettlebell Halos (second loop of that clip), Bodyweight Squats (side view), Squat Jumps, Tuck Jumps, Bear Crawl, Ladder Drill High Knees, Battle Rope Waves, Alternating Battle Rope Waves.

Check before approving: Tuck Jumps and Squat Jumps (the figure turns around in the air), Ladder Drill High Knees (the figure changes size). Plays once and fades: Kettlebell Side Lunge, Bodyweight Squats, Tuck Jumps, Sandbag Lift to Shoulder, Battle Ropes to Burpee.

Dropped as poor footage, not made: landmine rows, step-ups, and the boxing and heavy-bag clips (no bag drawn by the style). One Goblet Reverse Lunge take failed on Higgsfield and was refunded.

Price: 4 credits a second of driving clip. 72 credits for the 4 kettlebell loops, 228 for the 12 San Pedro loops.

Added later the same day: Plank to Bear Crawl (variant) and Switch Kick and Back Step Knee (new name; heavy-bag footage, the bag is not drawn and the figure is seen from behind, a test for bag work). 40 credits. The other heavy-bag clips were not made: the athlete is small and the bag cannot be drawn.

10g (2026-12-20): 13 more San Pedro bag-work and combo loops on the board, 288 credits. New names needing coach clips later: Standing Knee Drives, Heavy Bag Power Punches, Heavy Bag Back Kicks, Heavy Bag Speed Punches, Switch Kick, Check Roundhouse, Blitz Combo One Two Switch Roundhouse, Blitz Combo with Switch, Dip to Roundhouse, Teep to Knee, Knee Strikes, One Two Three Low Kick Sprawl, Low Kick Sprawl Clinch Lift. Check before approving: the two punch loops draw a heavy bag; Dip to Roundhouse and Teep to Knee turn to show the back; Low Kick Sprawl Clinch Lift does not show the clinch and lift.

10h (2026-12-20): redo and new loops on the board, 260 credits. Redone: Teep to Roundhouse (replaces Dip to Roundhouse), Incline Push-Ups, Bear Crawl, Bodyweight Squat Hold, Kettlebell Halos, Alternating Kettlebell Hang Cleans; Teep to Knee trimmed (first 2 s cut). New names needing coach clips later: Teep to Roundhouse, Incline Push-Ups, Bodyweight Squat Hold, Alternating Kettlebell Hang Cleans, Seated Uppercuts, Double Uppercut, V-Sit Punches, Short Combo Burpees, Ab Wheel Rollouts, Treadmill Sprints, Treadmill Jog, Jab Cross Slip. Check before approving: Seated Uppercuts (source is a seated athlete), V-Sit Punches and Ab Wheel Rollouts (renamed from the filed names), the treadmill loops (no treadmill drawn). Not redone: Assisted Pull-Ups (band) typewriter version (no footage of the move); Shuttle Runs (athlete leaves the frame).

## 10i. Redo of failed attempts (2026-12-20, 208 credits)

12 more loops are on the board for review (Kettlebell Cleans x2, Shoulder Taps, Devil Burpees, Kettlebell Snatches, Dumbbell Snatch, Sumo Deadlifts, Reverse Barbell Wrist Curls, Barbell Wrist Curls, Dumbbell Cleans, band Assisted Pull-Ups, Medicine Ball Wall Throws + Burpees).
New name needing coach clips later (both voices): **Medicine Ball Wall Throws + Burpees**.
Check before approving: the two wrist-curl loops (wrists small), the wall-throw burpee (no wall drawn), the band pull-up (small pull).
Still failed (filter refusals or unusable crops; need re-filming): Hack Squat, One-Arm High Pulls, Wrist assisted pull-up, Calf Raises, Explosive Medicine Ball Push-Ups, Concentration Curls, Plyo Push-Ups, Dumbbell Bench Press Decline, Gorilla Squat Walks.

## 11. New names from the loop board: Teep to Knee, Teep Chamber to Lunge, Jab Cross Switch Kick (owner, 2026-12-20)

The owner approved a new loop on the Exercise Loop Board (filmed 2026-12-13, file 20261213_121523.mp4, folder "Final Training Mode San Pedro Filming")
and named it **Teep to Knee** (the board's guess was Knee Strikes). It is not in the library yet: when the owner says add the new names, add it
(Fight/strike move, check where it belongs) and record its five coach lines (name, complete, straight into, skipping to, back to) in both voices
(about 10 clips, about 2 credits). Until then neither the timer nor the app can say it aloud. When the owner talks about loops or recording,
remind them of this in one line.

Also named on the board the same day: **Teep Chamber to Lunge** (was Standing Knee Drives, approved) and **Jab Cross Switch Kick** (was Switch Kick; only named,
not yet ticked or approved). Same job for each: library entry, then the five coach lines in both voices. More names may follow as the owner goes through the board.
