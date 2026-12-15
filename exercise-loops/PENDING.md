# Waiting on the owner (read this first, and remind them)

Written 2026-11-22. The owner said: do not record now, remind me later, and tell me what is submitted and what is missing.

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
- Batch 2 (41 more loops, prepared, paid render still to do) is in `factory/batch2/` with `HANDOFF.md` and `PROMPT-NEW-CHAT.md` (the owner authorised the Higgsfield credits, balance 900.07). 9 stretches there and 28 Friday-batch stretches need the owner's PC footage.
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
