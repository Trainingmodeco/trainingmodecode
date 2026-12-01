# Waiting on the owner (read this first, and remind them)

Started 2026-11-22, brought up to date 2026-12-01 (after PR #29). The owner said: do not record now, remind me later, and tell me what is submitted and what is missing.
When the owner talks about loops, exercises, filming or recording, remind them of this file in one line.

## 1. Exercises still without a loop: 206 of 552 (the majority is reached)

Counted 2026-12-01 in the app itself: every exercise the app can ask for (`board/board.json` entries that are not "nonExercise", 552), checked with the
app's own lookup (`data/exerciseLoops.js` `loopFor`: by id, then by name). **346 show a loop (63 %); a majority is 277, so it is reached.**
The full list of the 206 left, most used first, is **`LEFT-TO-LOOP.md`**.

| Where the app shows it | Exercises | With a loop | Left |
| --- | --- | --- | --- |
| Library (Workout Builder, exercise info) | 364 | 268 | 96 |
| Quick Mission pools | 17 | 15 | 2 |
| Programs only | 60 | 22 | 38 |
| Loadout mission moves | 95 | 26 | 69 |
| New exercises | 16 | 15 | 1 |

- Most used of those left: Running Man, Burpees, Shoulder Taps, Weighted Sit-Ups, Hindu Squats, Romanian Deadlifts, Sumo Deadlifts, Hollow Hold, Forward Jacks,
  Ice Skater Jumps, Bodyweight Curls, Jump Rope, Single-Leg Hip Thrusts, Handstand Hold, Glute Bridge Hold.
- Now done (they were on this list before): Push-Ups, Deadlifts, Triceps Dips, Sit-Ups, Calf Raises, Dumbbell Shrugs, Glute Bridges.
- Plain **Burpees** still have no loop: the only burpee loop is the eight-count burpee with a push-up, kept off it by the name audit (`loop-match-exclude.json`).
- **Lunge Hops** was left out on purpose (two checks disagreed, the app does not describe it): the owner can say it is the same move as Jumping Lunges.
- Why 346 and not the 276 in `APPROVED.md`: `factory/tools/approved.mjs` counts only the matches written on the board's entries; the app also finds a loop
  by the entry the owner gave a factory loop and by name. To recount, run the lookup over `board/board.json` the same way (the 2026-12-01 count used
  `components/training-mode/data/exerciseLoops.manifest.json` and the `loopKey` and `loopFor` rules from `data/exerciseLoops.js`).

## 2. Loops: what is in the app, and what failed

- **In the app (PR #29 merged 2026-12-01): 511 loops**, 60.3 MB of tight-cropped 480 px videos in `public/static/exercise-loops/`. Nothing downloads until a
  screen that shows a loop is open. See `README.md` "How the loops reach the app".
- **Batch 2 (rendered 2026-11-30, 298 credits, balance now 602.07):** 41 prepared, 35 made, approved by the owner and in the app. The record is in
  `factory/batch2/run-2026-11-30/`.
- **6 refused by the render service twice** ("not allowed" / "something went wrong", no credits spent). They need a new export of the footage or another clip:
  Plyo Push-Ups, Dumbbell Bench Press Decline, Wrist-assisted one-arm pull-up, Gorilla squat walks, Hack Squat, Concentration Curls.
  About one first try in four was refused this way in that run; a second try with the same clip mostly failed again.
- **Not rendered, they need the owner's PC footage:** the 9 stretches in `factory/batch2/skipped.json` and the 28 Friday-batch stretches (folder `Photos-1-001`).
- **Ticked on the board but never made: 22 stretches** (was 40). Still wanted among them: Kettlebell Presses (no loop yet).
- 20 board matches stay removed by the name audit (`loop-match-exclude.json`): the loop shows a different move than the app exercise. Delete a pair
  there and run `npm run build:loops -- --only none` to bring a match back.
- ~68 moves have a loop but no library entry yet (TRX, machines, medicine ball, battle rope, shadowbox drills, plus the new batch 2 names such as
  TRX Push-Up, Typewriter Pull-Ups, Towel Grip Pull-Ups, Plank Jacks, Reverse Snow Angels). They show by name as soon as the library has an entry with
  that name; each new entry also needs its coach name recorded in both voices (CLAUDE.md, "The coach's voice").
- Render prices since 2026-11-30: the flash model is 1080p only, 2 credits a second.

## 3. Coach's Tapes: the long-form follow-along videos (none filmed yet)

**What they are.** Six full workouts the coach films once and puts on YouTube. The app is only the shelf (`components/training-mode/data/tapes.js`):
the athlete picks a tape, PLAY opens the video on YouTube (so YouTube keeps the view), and on coming back says how it went (cleared, partial, skip).
XP is on trust and capped: 3 XP a minute of tape, half for a partial, once per tape a day and two paid tapes a day; CLEARED unlocks after 60 % of the
tape's length has passed. A cleared tape counts as a training day even when the cap paid 0 XP.

**Status.** Hidden from everyone but the owner's phone (the one that unlocked the Strike Lab): `ENABLED_FOR_EVERYONE = false` in `tapes.js`. None of the six has
a video, so the shelf has nothing to play.

| # | Tape | What to film | Length | Gear | XP | Shelf | Filmed version of |
| --- | --- | --- | --- | --- | --- | --- | --- |
| #01 | Kickboxing Basics | Shadowboxing, 3 rounds | 22 min | No gear | 66 | Fight | the 7-Day Shadowbox Mini program |
| #02 | Deadly Seven | 7 rounds of 7 moves x 7 reps: Burpees, Push-Ups, Jump Squats, Lunges, Sit-Ups, Mountain Climbers, Tuck Jumps; 20 s rest between rounds | 30 min | No gear | 90 | Fit | Deadly Seven (Quick Mission) |
| #03 | One-Bell 300 | Kettlebell, 300 reps in all | 25 min | 1 kettlebell | 75 | Fit | Quick Mission |
| #04 | Heavy Bag: 6 Rounds | Bag work, 6 rounds | 24 min | Bag + gloves | 72 | Fight | (tape only) |
| #05 | Calisthenics Power | Calisthenics, 4 rounds | 25 min | Pull-up bar | 75 | Fit | (tape only) |
| #06 | Fight Conditioning | Conditioning, 5 rounds | 20 min | No gear | 60 | Fight | (tape only) |

About 2.4 hours of finished video in all. Only Deadly Seven has its moves written down in the app (`data/namedWorkouts.js`); for the other five the
title, rounds, length and gear above are all the app says, so the coach chooses the moves (keep the length close: the XP and the 60 % unlock follow it).

**When a tape is up on YouTube:**
1. Paste its link on the owner's phone (the tape's link field on the shelf): it works at once, but only on that phone.
2. For everyone, put the video id in that tape's `youtubeId` in `tapes.js` (and in `content-kit/content-kit.json`), and ship.
3. When all six (or the ones to launch) are in, flip `ENABLED_FOR_EVERYONE` to `true`.
4. Run `npm run -s test:tapes`. If the length changed, change `minutes` too (it sets the XP).

Also still without a video (short tutorials, not tapes): 68 of the 91 Practice-mode techniques; the list is `MISSING-VIDEOS.md` section 2.

## 4. After the app is published on the app store: film the rest (owner, 2026-11-28)

The owner filmed the most-used moves on 2026-11-28: 225 videos, 145 moves ticked on the "Filmed" tab of the filming doc
(https://claude.ai/artifact/428RJ5fSspnKYNLdTYwqey, doc id 1873bb56-add3-4037-8d4e-3f7dd71dae7a). About 80 clips are moves the owner added
that were not on the list, or second takes; the owner will send the names (Google Photos cannot be opened from here). Still to film: 233 moves on the
first tab, "Still to film": 30 skipped from the first list (most used: 21 TRX/other moves and the 9 bag moves) and 203 for after the app is published.
The 4 "slow" moves (Slow Mountain Climbers, Slow Tyson Push-Ups, Slow Dive Bombers, Slow Bodyweight Rows) need no filming: they are made by slowing the
original clip; they are listed at the end of that tab.

- Reminders are scheduled as one-shot tasks: **2027-02-01** (Quarter 1) and **2027-04-01** (Quarter 2 fallback), 10:00 Pacific, push to the owner's phone.
  When the owner talks about loops, exercises or recording, say in one line that the rest of the filming is due then.
- When clips come in: add the exercises to the library (the TRX base moves, 35 new, are not in the app yet and need entries, group and gear; 21 of them were
  filmed), record the coach names in both voices (CLAUDE.md, "The coach's voice"), and attach the loops only when the owner says push.
- The doc's list is from the board of 2026-11-21, so loops approved since then are still on it. Check it against `LEFT-TO-LOOP.md` (2026-12-01)
  or re-run `exercise-loops/board/gen-list.mjs` before acting on it.

## 5. Done (kept for the record)

- **2026-11-27, new exercise names:** 10 new exercises added to the library (`fitModeExerciseDataLoops.js`, each with a `// loop: <slug>` comment):
  Lat Pulldowns, Close-Grip Lat Pulldowns, Wide-Grip Lat Pulldowns, Single-Arm Lat Pulldowns, Bulgarian Jump Lunges with High Knee,
  Squat to Fake Thai Roundhouse, Stienborn Squat (the owner's spelling; usually Steinborn), Alternating Dumbbell Punches to the Sky, Crossed-Leg Crunches,
  Cross Push-Ups (its cue was written from the loop frames: worth a look). Their names are recorded in both voices (bank v30); Cross Push-Ups plays from
  "cross" + "push ups" (record it as one take if the owner wants). Not added: Windshield Wipers (= Seated Ab Windshield Wipers), the two landmine rows
  (= Landmine Single-Arm Rows), extra loops of moves already in the app, and two treadmill cardio clips.
- **2026-11-27, Reverse Curls:** added (`biceps_reverse_curls_core`) and its five coach lines recorded (bank v29).
- **"Your pace. Tap DONE when the set is done."**: both phrases are in both voice banks since 2026-11-23. If the owner still hears silence on that line,
  it is a playback problem, not a missing clip.
- **2026-11-30, first push:** 466 loops into the app (the owner: "push all the current approved loops").
- **2026-12-01, PR #29:** 45 more loops (511 in all); the build squeezes a loop over 500 KB a little harder (only Martial Arts Warm-Up, a 20 s routine); the
  web smoke test for the concept gauntlet no longer depends on which concept drop is live.
