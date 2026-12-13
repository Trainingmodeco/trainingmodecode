# Exercise loops

Violet outline avatar demo loops for exercises, made 2026-11-14 onward. **This folder is the staged masters** (640x640): it is outside `public/`, so the Expo build and Netlify do not ship it. What the app serves is a tight-cropped 480 px copy of every approved loop in `public/static/exercise-loops/`, built by `scripts/build-exercise-loops.mjs` (see "How the loops reach the app" below). First push: 2026-11-30, the owner said "push all the current approved loops".

## What is here

| Path | What |
| --- | --- |
| `loops/<id>.mp4` | 45 loops. 640x640, h264, no audio, about 1 to 5 s, about 11 MB in total. |
| `posters/<id>.webp` | 320 px still of each loop (a frame at about 35 percent). |
| `originals/` | The three loops before ghost frames were trimmed (`narrow-squats`, `zercher-squats`, `snatch-to-zercher-squat`). |
| `loops.json` | Per loop: file, poster, size, duration, where it came from, flags. |
| `catalog.json` | Every exercise the app can ask for (library, Quick Mission pool, mission moves) with which loop shows it. `match` is `direct` (shows exactly that move), `close` (a variation that could stand in), `none`, or `new` (loop has no library entry yet). |
| `usage.json`, `usage-unmatched.json` | How often the app puts each move in front of a person (programs weigh most), and the moves programs show that the library does not have. |
| `new-exercises.draft.js.txt` | Draft library records for 13 of the 16 new exercises. Rename to `.js` to use. All copy needs the owner's review. |
| `exercises-to-submit.md` | The 363 exercises that still need a video, most used first. |
| `board/` | Source of the Exercise Loop Board artifact (`index.html`), the data it loads (`board.json`), the scripts that build that data (`merge.mjs`, `gen-list.mjs`) and its tests (`test/`). |
| `factory/` | The Loop Factory: the tools and runbook that turn raw workout footage into loops. See below. |
| `contact-sheet.jpg` | All 45 posters in one picture. |
| `APPROVED.md`, `approved.json` | What the owner has approved on the board and how far that gets the library toward a majority animated. Rewritten by `factory/tools/approved.mjs` (see below). |
| `factory-loops/` | Loops the factory made from raw footage that the owner approved on the board (not yet in `loops/`): `<name>.mp4` (640x640) and `<name>.webp` (poster) for each, `index.json` (name, source video and times, credits, the board's asset id, the app exercise it matches or none), and `contact-sheet.jpg`. 146 loops, 30 MB, saved 2026-11-20. 102 of them match no exercise the app has yet, so they would be new exercises; names are as typed on the board, typos included. |

## The 16 new exercises

These loops have no library exercise yet: seated-cable-rows, straight-arm-pulldowns, alternate-arm-dead-hang, hanging-knee-raises, heel-touches, barbell-clean, pull-up-hold, landmine-rows, zercher-squats, reverse-lunge-knee-drives, front-barbell-squats, pull-up-negatives, wide-grip-pull-ups, decline-pike-push-ups, seated-knee-tucks, tuck-ups.

Three of them (zercher-squats, reverse-lunge-knee-drives, front-barbell-squats) already exist as mission or Quick Mission moves, so the draft file has records for the other 13 only.

## Known loop issues

- `alligator-push-ups`: was starting from a blank frame (dipped dark on every repeat). Re-cut on 2026-11-18 from the original render; the pre-recut file is not kept.
- `reclined-leg-raises`: 0.93 s, shorter than the others.
- `pistol-squats`: slight judder in the fast part.
- `wide-grip-pull-ups`: two versions exist. This is the newest (from the owner's 2026-11-16 clip). The older one was 1.9 s with a closer frame.
- Squat loops: the owner is naming them on the board. `squats` is a bodyweight squat at about shoulder width. No loop shows a clearly wide stance.

## How the loops reach the app (pushed 2026-11-30)

Approved loops go from the board to the app in four steps. Nothing is downloaded by the app until a screen that shows a loop is open.

1. **Save the approved loops here.** Export the board's `items` and `segs` (ArtifactData with `out_dir`), run `node factory/tools/approved.mjs <dbExportDir> --list list.json`, download each loop asset the list names that is not in `factory-loops/` yet (Artifact `read`, one asset per call, `path` = the asset id), then `node factory/tools/save-approved.mjs list.json <dlDir>`. This adds `factory-loops/<slug>.mp4` + poster and `factory-loops/index.json`.
2. **Build what the app serves:** `npm run build:loops` (from the repo root; about 15 minutes for 466 loops on 4 cores, `--only slug,slug` for a few). It crops every loop to the avatar (the box of everything bright over seven moments of the loop, squared, +22 %: a floor move fills a third of the square, so a 76 px tile was a speck), scales to 480 px, encodes h264 with no sound and writes `public/static/exercise-loops/<slug>.mp4` and `components/training-mode/data/exerciseLoops.manifest.json` (`loops` with a content hash and length, `byId`, `byName`).
3. **Which loop shows which move** is the manifest: `byId` holds the ids of the app's exercises that the board matched to a loop (direct matches only, never a "close" variation) and `byName` the loop's own name and the names of the entries it serves, through `loopKey` (lower case, no brackets, trailing s dropped). `data/exerciseLoops.js` `loopFor(ex)` tries the id, then the name, so Quick Mission pools, missions and Combat Conditioning drills (which have no ids) find theirs by name. A move with no loop gets null and each screen has a look for that.
4. **Test and ship:** `npm run test:loops` (part of `check:all` and CI), then a PR into `app`.

Hosting: the files sit in `public/static/exercise-loops/` on the same Netlify site, one file per request, cached for a year (the URL carries `?h=<hash>`, so a changed loop is a new URL; see `netlify.toml`). The service worker ignores video requests, so nothing is precached. To move them to a storage bucket or CDN (for a store build, say), upload the folder and set `EXPO_PUBLIC_LOOPS_URL` to its URL: no code change.

Screens that show a loop (component `shared/ExerciseLoop.jsx`): the Fit Mode guided player (above the move name), the Fit builder workout list, the exercise info sheet (a square panel), the swap sheet, Quick Mission (guided card, the rest card, the AT YOUR PACE check-off list, the WORKOUTS list), Programs (day card and opened list) and Combat Conditioning (the drill card). New moves with a loop but no library entry yet (about 68 of them: TRX, machines, medicine ball, battle rope, shadowbox drills) are in the folder and the manifest by name, and show as soon as the library has an entry with that name.

## The Loop Factory (raw footage to loops)

Published board: https://claude.ai/artifact/PyNEAD4AtbxzpoFu3S1Wst (its database holds the stretches and the owner's choices; this folder holds the code).

The flow: a session on the owner's PC scans the raw footage and writes `segs` (one document per exercise stretch), `clips` (a small copy of each whole video for the cut editor) and, on request, `srcs` (the source clip of each queued stretch). The owner names, cuts and ticks stretches on the board and presses Generate. A cloud session then renders each one on Higgsfield (motion transfer onto the violet avatar, 480p, about 4 credits a loop), cuts the loop and writes it back to the board's REVIEW tab for Approve, Redo or Reject.

| Path | What |
| --- | --- |
| `factory/RUNBOOK.md` | The step-by-step procedure, the budget and retry rules, and the contract for every collection (section 0 covers footage on the PC). |
| `factory/PC-SESSION-PROMPT.md` | What to paste into the PC session: make the whole-video copies (`clips`) and export the queue (`srcs`). |
| `factory/tools/` | Node 22 + ffmpeg tools. `scan.mjs`, `split*.mjs` (find exercise stretches in a long video), `prep.mjs` (crop to the athlete, pick one clean rep, cut the driving clip), `cut.mjs` (render to a seamless loop), `queue-plan.mjs`, `result-doc.mjs`, `run-log.mjs`, `db-docs.mjs`, `dups.mjs`, `slow.mjs` (a loop at half speed: every frame held twice, 640 master + poster; the four `slow-*` loops of 2026-12-09 are made with it and sit in `factory-loops/` like any other), `derive.mjs` (a new loop from frames of an existing one: a frame range, ping-pong, frame hold, mirror, slow-down; the six loops of 2026-12-13 are made with it, see `LOOPMAP-2026-12-13.md`) and the rest. Each prints its usage when called wrongly. |

On the board, each stretch has a cut editor (CUT THE VIDEO): watch the whole video, drag or step the start and end, split a stretch, add one Claude missed, or go back to the auto cut. A video that shows several workouts is parked with the tick "This video shows several workouts" (not made until it is cut into one stretch per workout; PC session job 3 or the cut editor). Stretches that repeat an exercise already looped or already chosen are hidden (only when the guessed name is 60 % sure or more, never one you touched); Show them brings them back.

### Tracking approvals

```
# export the board's database (ArtifactData list with out_dir, for the collections "items" and "segs"), then:
node exercise-loops/factory/tools/approved.mjs <dbExportDir>
```

It lists the library loops approved on the board (with the name the owner gave each), the factory loops approved, waiting, redone or rejected, how many ticked stretches are not made yet, and the progress against a majority (half of the exercises the app asks for, plus one). To save the approved factory loops into `factory-loops/`:

```
node exercise-loops/factory/tools/approved.mjs <dbExportDir> --list <list.json>   # the approved loops and their asset ids
# download each asset from the board (Artifact `read` with the asset id as `path` and out_dir <dlDir>; one call per file, so use parallel helpers)
node exercise-loops/factory/tools/save-approved.mjs <list.json> <dlDir>          # copies, makes posters, writes factory-loops/index.json
node exercise-loops/factory/tools/approved.mjs <dbExportDir>                    # rewrites APPROVED.md with where each is saved
```

A loop already saved is left as it is; a stretch redone since is saved again over its old file.

### Tests

```
node exercise-loops/board/test/build.cjs     # wraps index.html with the mock runtime (needs Playwright, Node 22)
node exercise-loops/board/test/smoke.cjs      # 210 checks, runs fixes.cjs and extra checks too
node exercise-loops/board/test/cut.cjs        # cut editor, 56 checks
node exercise-loops/board/test/cut-fixes.cjs  # replays of the review findings with real touch, 34 checks
node exercise-loops/board/test/dups.cjs       # duplicate hiding, 20 checks
node exercise-loops/board/test/split.cjs      # "This video shows several workouts", 15 checks
```

`board/test/index.html` and `board/test/board.json` are written by `build.cjs` and are not committed. Run the scripts from `exercise-loops/board/test/` or anywhere: they find their own files. The splitter's accuracy test set (11 videos with truth files) is not in the repo: the videos are large.

### Not here

The loop made through the factory so far (Vertical Leg Crunches, 4 credits) is waiting for the owner's verdict on the board, so it is not in `loops/`. The raw footage and the PC session's scan live on the owner's PC and in the board's database.
