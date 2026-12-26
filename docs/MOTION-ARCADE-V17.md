# Motion Arcade V17 in the app (staging, held)

Branch `claude/motion-arcade-v17`. Not merged, not released. Developer note only.

Both camera games of the Motion Arcade V17 hand-off are packaged into `public/pad-work/`:

| Game | App screen | Page | Switch |
|---|---|---|---|
| Pad Work (Boxing, Kickboxing, Muay Thai, MMA) | Practice Mode, PAD WORK tab (`PracticePadWork.jsx`) | `/pad-work/padwork/index.html` | `PAD_WORK` in `PracticeMode.jsx` |
| Night Shift (tempo game; squat, lunge, push-up) | Fit Mode hub, NIGHT SHIFT chip (`FitNightShift.jsx`) | `/pad-work/night/index.html` | `NIGHT_SHIFT` in `FitNightShift.jsx` |

Both switches are `false`: only the owner preview sees the entries, and Netlify's edge answers 404 for `/pad-work/`
without the owner cookie (`docs/pad-work/README.md`).

## Google Play and review (owner, 2026-12-25: "only for review for me, not the public")

Nothing is merged into `app`. `app` deploys to apptrainingmode.com, which is what the Play app loads, and the January
review bars hidden or dormant features (the reason Pad Work was taken out on 2026-12-21). The owner reviews on the
Netlify deploy preview of a draft pull request, with `?owner=1`.

To release, in one update: both constants `true`, delete `netlify/edge-functions/pad-work-gate.mjs` and its test block,
cache headers back to `public`. `public/privacy.html` (camera paragraph) and `docs/store/DATA-SAFETY.md` are already
written on this branch. Play Data safety: camera is **not collected** (processed on the device). Camera permission: the
web page asks through the browser; the Play package is understood to need no change because Chrome asks on its behalf.
**Not confirmed: try a camera round in the installed Play app before submitting.**

Rollback: nothing on `app` changed. The tag `rollback/pre-motion-arcade-v17` marks `app` as it was (`30071c93`).

## Offline download (the app's own, `scripts/motion-arcade/offline-app.mjs`)

| Opened | Downloads | Size |
|---|---|---|
| Pad Work, Boxing | tracker, one runtime, one pose model, boxing art | 37 MB |
| Pad Work, Kickboxing / Muay Thai / MMA | the same with the kick art | 37 MB |
| Night Shift | tracker, one runtime, one pose model, its art and coach clips | 33 MB |

A second game or discipline adds only the missing files. On mobile data, with data saver, or on a phone that cannot say
what it is on (iPhone), nothing is fetched until the athlete taps **Download now**. V17 fetched both games (about 55 MB)
by itself. The pose model is the full one unless the phone proved too slow for it (V17's own measurement, now
remembered for 30 days), and then it is the light one only. V17 already picked one runtime per phone.

## What the athlete can change (owner, 2026-12-25: keep only what matters)

- **Difficulty is not picked.** It unlocks from the athlete's XP, by the app's own level rule (`data/gameLevel.js`): easy
  from the start, normal at athlete level 3, hard at level 6. Pad Work reads the Fight side, Night Shift the Fit side
  (Night Shift calls the three Foundation, Intermediate and Advanced). The screen says the level and what opens next.
- **Gone from the screen:** move and tempo previews, sample results, the gym picker (a gym is drawn at random), the
  sound and storm switches, and camera help unless something is wrong with the camera.
- **Kept:** Pad Work's stance and its camera options under MORE OPTIONS, and the start buttons in both games. Night
  Shift's menu is only the two start buttons.
- **Sound** starts with the round. Pad Work speaks from the app's recorded bank in the app's Coach Voice (`?voice=`);
  the lines are listed in `scripts/motion-arcade/pad-lines.mjs` and copied by the packager (a missing one stops the
  build). The phone's speech engine only speaks if no clip can load at all. Night Shift still follows the trainer's sex.
- **Raise a hand to go again** (Pad Work, camera rounds): after a round that ran to the bell the camera stays on for
  45 s (`raise.mjs`: a wrist above the head, held 1 s, after the hands have been down). CAMERA OFF, leaving the screen
  or hiding the tab ends it. The privacy page and the camera consent box say so. A stopped round switches off as before.
- Pad Work's cut is `scripts/motion-arcade/pad-tailor.mjs`.

## Night Shift is the app's own game (owner, 2026-12-26)

The arcade's page and its six game modes are not shipped. The app's game is `scripts/motion-arcade/night/`; from the
arcade it keeps the camera tracker, the rep counter (`range.mjs`), the coach art and the gym.

- `chamber.mjs`: the rules. Six sets, two each of squats, lunges and push-ups, in random order (push-ups first or last,
  so the phone moves once). Each set draws one of ten tempo styles without repeats: Steady, Slow & Slow, Slow Drop Fast
  Up, Fast Drop Slow Up, Deep Freeze, Heavy Gravity, Pause & Explode, Under Tension, Double Time, Rep Blitz. The level
  sets how long a set is and how close the timing must be.
- `night.js`: the camera learns the athlete's top and one full rep at each new movement, then the set runs on the music's
  beat. Lost tracking or a short rep holds the track instead of letting it run away.
- `stage.mjs`: the moving background (rain, airship, neon, beams, floor ring). It never stops: a slow phone gets fewer
  frames, reduced motion loses only the lightning. The gym picture itself stays still so the coach stays planted.
- On screen: the whole gym picture, never cropped and always as wide as the screen (a short screen thins the track and
  puts the word and number side by side instead), with the coach still at its far right (no bobbing) in the arcade's
  poses with its blink, Pad Work's portrait gestures, and the see-through dancer on the floor ring where the athlete
  is. The set card is inside the picture, behind the coach. Under it: the athlete's camera picture, the word (LOWER,
  LIFT) and **one** big number at a time. A tempo with a phase of 3 s or more is also counted aloud, with a click.
  A hold shows and speaks no number. In a round the purple figure is the athlete, moved by the camera's depth reading
  (the finger in a touch test); a pale guide figure behind it keeps the tempo, so in time means the two overlap.
  Camera setup guides the athlete as Pad Work does (`framing.mjs`): step into view, back up, move to the middle of the
  circle, then every body point in the picture (face, neck, shoulders, torso, elbows, hands, pelvis, knees, toes; nine
  chips) before the top position is read. Facing the camera both sides must show; side on, the near side is enough.
  The prompts are spoken from the recorded clips. A set no longer starts with the feet out of the picture.
- `audio.mjs`: a synth track made on the phone (nothing to license) and the app's recorded coach clips in the profile's
  voice, copied by the packager (64 lines per voice; a missing one stops the build). No speech engine.
- `dancer-*.webp`: the neon dancer, cut from the app's own exercise loops by `build-dancer.py`.
- **To add a movement:** a loop in `build-dancer.py`, an entry in `MOVES`, its place in `makeRound`, and a validated
  motion profile in the counter. Without the last one it must stay unscored.

## Repackaging

The V17 hand-off, trimmed to what the app uses plus its tests, is on branch `claude/training-game-design-concept-h7loec`
in `game-prototype/motion-arcade-v17/`.

The package is generated; do not edit `public/pad-work/` by hand.

```
node scripts/package-motion-arcade.mjs --src <V17 hand-off>/dist            # write public/pad-work
node scripts/package-motion-arcade.mjs --src <V17 hand-off>/dist --check    # compare without writing
node scripts/lock-assets.mjs --write
```

What the packager does (each patch is asserted; it stops if the source no longer matches):

- copies only the files of the arcade's offline pack (the two games, the tracker, both pose models, the art), 224 files,
  58 MB. Left out: the arcade's Night Shift page and games, the arcade hub, its web manifest and install prompt, the Lab and its sample clips, the comparison
  and technique pages and the older prototypes (`combat-arcade`, `fitness`, `fitness-rush`, `arcade`, `boxing`,
  `combo`, `defense`, `kickboxing`), and the unused `moves/thai`, `moves/intro`, `moves/anim`, `moves/box`;
- moves every root address under `/pad-work/` (MediaPipe and the two strike models stay byte for byte);
- re-scopes the arcade's offline worker to `/pad-work/` so it never touches the app's worker, and writes the app's
  downloader over V17's `offline.mjs`;
- turns the 15 game PNGs into lossless WebP, checking that every pixel decodes the same (25 MB of art to 18 MB);
- adds the app's Night Shift, its dancer, its coach clips and the bridge (`scripts/motion-arcade/night-host.mjs`), and
  clears the white backdrop the male coach's pose sheet was exported with;
- replaces V17's camera wording with the app's (`scripts/motion-arcade/camera-words.mjs`): no "open the game in your
  browser" or "copy the game link", and camera help opens by itself only when the view cannot use the camera at all;
- keeps each game's start buttons on screen while its menu is open (they sat below the fold on phones);
- removes the links to the comparison page from Pad Work;
- writes `PACKAGE.json` (sha256 of every file).

## Results and XP (the app decides, never the page)

- Pad Work: unchanged contract (`padwork_result` v1, `padwork_award` v1, `padwork_next`), `data/padworkResult.js`.
- Night Shift: `nightshift_result` v1 from the page, `nightshift_award` v1 back, `data/nightShiftResult.js`.
  Camera rounds only (a touch test sends nothing). Checked: origin, sending window, shape, id, repeats, game, move,
  level, whole numbers, at most 200 reps, at most a rep a second, at most 20 minutes, a fresh timestamp.
  **Rule approved by the owner, 2026-12-25:** 15 XP (one Fit Mode exercise) for a round with 5 or more counted
  reps, at most 3 paid rounds a day (`tm_nightshift_awards`). The page's points, rank and streak never reach the XP.
  One `Fit Mode` row per round (`from: 'nightShift'`), so history, streaks and missions count it once.

## Checks

```
npm run -s test:padwork          # Pad Work contract, wiring, gate (125)
npm run -s test:motion           # Night Shift contract, package integrity, offline pack (80; MOTION_ARCADE_SRC adds the source comparison)
npm run -s build:web && node scripts/motion-arcade-live-check.mjs    # both games through the real app
node scripts/audit-no-scroll.mjs --only "practice_padwork|fit_night_shift"
```

The arcade's own 87 tests (`motion-engine/test`) pass on the untouched hand-off. Against the app copy 86 pass; the one
that does not is written for a site root (its case is repeated on the app's addresses in `test:motion`). Three of them
open the art by its `.png` names, so for that run the original PNGs sit next to the WebP files (the packager proves the
pixels are identical).

## Not done, not verified

- No camera round has been played on a real phone from this branch. Recognition accuracy, heat, battery and memory on
  phones are unmeasured. The hand-off's own notes say its recorded validation used one southpaw athlete.
- Night Shift's timing was checked with the real tracker on a rendered figure moving at exactly 2-0-2 through a fake
  camera (four PERFECT reps out of four), and the counter on a perfect follower in every style. Not on a person.
- Night Shift counts squat, lunge and push-up only. Other exercises need a validated movement profile first and must
  stay unscored until then.
- The game menus scroll inside their frame (the app's screens do not scroll).
- Shadowboxing is not connected to the tracker.
