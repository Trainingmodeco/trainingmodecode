# Motion Arcade V17 in the app (staging, held)

Branch `claude/motion-arcade-v17`. Not merged, not released. Developer note only.

Both camera games of the Motion Arcade V17 hand-off are packaged into `public/pad-work/`:

| Game | App screen | Page | Switch |
|---|---|---|---|
| Pad Work (Boxing, Kickboxing, Muay Thai, MMA) | Practice Mode, PAD WORK tab (`PracticePadWork.jsx`) | `/pad-work/padwork/index.html` | `PAD_WORK` in `PracticeMode.jsx` |
| Night Shift (six games; squat, lunge, push-up) | Fit Mode hub, NIGHT SHIFT chip (`FitNightShift.jsx`) | `/pad-work/night/index.html` | `NIGHT_SHIFT` in `FitNightShift.jsx` |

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
| Night Shift | tracker, one runtime, one pose model, its art | 31 MB |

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
- **Kept:** Night Shift's game and movement choice, stance, the camera options under MORE OPTIONS, and the start buttons.
- **Sound** starts with the round. Night Shift's spoken voice stays off: it is the phone's speech engine, and coach
  lines in this app play from recorded clips. Pad Work's spoken cues still use the phone's voice, as V17 shipped them.
- Pad Work's cut is `scripts/motion-arcade/pad-tailor.mjs`; Night Shift's is in `night-host.mjs`.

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

- copies only the files of the arcade's offline pack (the two games, the tracker, both pose models, the art), 107 files,
  58 MB. Left out: the arcade hub, its web manifest and install prompt, the Lab and its sample clips, the comparison
  and technique pages and the older prototypes (`combat-arcade`, `fitness`, `fitness-rush`, `arcade`, `boxing`,
  `combo`, `defense`, `kickboxing`), and the unused `moves/thai`, `moves/intro`, `moves/anim`, `moves/box`;
- moves every root address under `/pad-work/` (MediaPipe and the two strike models stay byte for byte);
- re-scopes the arcade's offline worker to `/pad-work/` so it never touches the app's worker, and writes the app's
  downloader over V17's `offline.mjs`;
- turns the 15 game PNGs into lossless WebP, checking that every pixel decodes the same (25 MB of art to 18 MB);
- keeps Night Shift to its own site with a `connect-src` content policy (Pad Work already had one);
- replaces V17's camera wording with the app's (`scripts/motion-arcade/camera-words.mjs`): no "open the game in your
  browser" or "copy the game link", and camera help opens by itself only when the view cannot use the camera at all;
- keeps each game's start buttons on screen while its menu is open (they sat below the fold on phones);
- removes the links to the comparison page from Pad Work;
- adds the app bridge to Night Shift (`scripts/motion-arcade/night-host.mjs`, two one-line hooks in `night.js`);
- writes `PACKAGE.json` (sha256 of every file).

## Results and XP (the app decides, never the page)

- Pad Work: unchanged contract (`padwork_result` v1, `padwork_award` v1, `padwork_next`), `data/padworkResult.js`.
- Night Shift: `nightshift_result` v1 from the page, `nightshift_award` v1 back, `data/nightShiftResult.js`.
  Camera rounds only (a preview sends nothing). Checked: origin, sending window, shape, id, repeats, game, move,
  level, whole numbers, rep limits per game, at most a rep a second, at most 20 minutes, a fresh timestamp.
  **Rule approved by the owner, 2026-12-25:** 15 XP (one Fit Mode exercise) for a round with 5 or more counted
  reps, at most 3 paid rounds a day (`tm_nightshift_awards`). The page's points, rank and streak never reach the XP.
  One `Fit Mode` row per round (`from: 'nightShift'`), so history, streaks and missions count it once.

## Checks

```
npm run -s test:padwork          # Pad Work contract, wiring, gate (125)
npm run -s test:motion           # Night Shift contract, package integrity, offline pack (61; MOTION_ARCADE_SRC adds the source comparison)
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
- Night Shift speaks through the phone's speech engine and is off by default. The app's rule is recorded clips in both
  voices; its cues are not recorded yet.
- Night Shift counts squat, lunge and push-up only. Other exercises need a validated movement profile first and must
  stay unscored until then.
- The game menus scroll inside their frame (the app's screens do not scroll).
- Shadowboxing is not connected to the tracker.
