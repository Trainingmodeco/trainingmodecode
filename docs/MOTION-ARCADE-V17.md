# Motion Arcade V17 in the app (staging, held)

Branch `claude/motion-arcade-v17`. Not merged, not released. Developer note only.

Both camera games of the Motion Arcade V17 hand-off are packaged into `public/pad-work/`:

| Game | App screen | Page | Switch |
|---|---|---|---|
| Pad Work (Boxing, Kickboxing, Muay Thai, MMA) | Practice Mode, PAD WORK tab (`PracticePadWork.jsx`) | `/pad-work/padwork/index.html` | `PAD_WORK` in `PracticeMode.jsx` |
| Night Shift (six games; squat, lunge, push-up) | Fit Mode hub, NIGHT SHIFT chip (`FitNightShift.jsx`) | `/pad-work/night/index.html` | `NIGHT_SHIFT` in `FitNightShift.jsx` |

Both switches are `false`: only the owner preview sees the entries, and Netlify's edge answers 404 for `/pad-work/`
without the owner cookie (`docs/pad-work/README.md`).

## Google Play (owner decision needed before any merge)

Pad Work was taken out of `app` on 2026-12-21 because the January review bars hidden or dormant features. This branch
brings the camera games back **held**, which is exactly that state. Do not merge it held before the review. Either:

1. merge after the review, or
2. ship it switched on in one update: both constants `true`, delete `netlify/edge-functions/pad-work-gate.mjs` and its
   test block, cache headers back to `public`, and update `public/privacy.html`, the Play data safety form
   (`docs/store/DATA-SAFETY.md`) and the TWA camera permission before submitting.

Rollback: nothing on `app` changed. The tag `rollback/pre-motion-arcade-v17` marks `app` as it was (`30071c93`).

## Repackaging

The package is generated; do not edit `public/pad-work/` by hand.

```
node scripts/package-motion-arcade.mjs --src <V17 hand-off>/dist            # write public/pad-work
node scripts/package-motion-arcade.mjs --src <V17 hand-off>/dist --check    # compare without writing
node scripts/lock-assets.mjs --write
```

What the packager does (each patch is asserted; it stops if the source no longer matches):

- copies only the files of the arcade's offline pack (the two games, the tracker, both pose models, the art), 107 files,
  64 MB. Left out: the arcade hub, its web manifest and install prompt, the Lab and its sample clips, the comparison
  and technique pages and the older prototypes (`combat-arcade`, `fitness`, `fitness-rush`, `arcade`, `boxing`,
  `combo`, `defense`, `kickboxing`), and the unused `moves/thai`, `moves/intro`, `moves/anim`, `moves/box`;
- moves every root address under `/pad-work/` (MediaPipe and the two strike models stay byte for byte);
- re-scopes the arcade's offline worker to `/pad-work/` so it never touches the app's worker;
- removes the links to the comparison page from Pad Work;
- adds the app bridge to Night Shift (`scripts/motion-arcade/night-host.mjs`, two one-line hooks in `night.js`);
- writes `PACKAGE.json` (sha256 of every file).

## Results and XP (the app decides, never the page)

- Pad Work: unchanged contract (`padwork_result` v1, `padwork_award` v1, `padwork_next`), `data/padworkResult.js`.
- Night Shift: `nightshift_result` v1 from the page, `nightshift_award` v1 back, `data/nightShiftResult.js`.
  Camera rounds only (a preview sends nothing). Checked: origin, sending window, shape, id, repeats, game, move,
  level, whole numbers, rep limits per game, at most a rep a second, at most 20 minutes, a fresh timestamp.
  **Proposed rule, not yet approved by the owner:** 15 XP (one Fit Mode exercise) for a round with 5 or more counted
  reps, at most 3 paid rounds a day (`tm_nightshift_awards`). The page's points, rank and streak never reach the XP.
  One `Fit Mode` row per round (`from: 'nightShift'`), so history, streaks and missions count it once.

## Checks

```
npm run -s test:padwork          # Pad Work contract, wiring, gate (125)
npm run -s test:motion           # Night Shift contract, package integrity, offline pack (47; MOTION_ARCADE_SRC adds the source comparison)
npm run -s build:web && node scripts/motion-arcade-live-check.mjs    # both games through the real app
node scripts/audit-no-scroll.mjs --only "practice_padwork|fit_night_shift"
```

The arcade's own 87 tests (`motion-engine/test`) pass on the untouched hand-off. Against the app copy 86 pass as they
are; the 87th is written for a site root, and its case is repeated on the app's addresses in `test:motion`.

## Not done, not verified

- No camera round has been played on a real phone from this branch. Recognition accuracy, heat, battery and memory on
  phones are unmeasured. The hand-off's own notes say its recorded validation used one southpaw athlete.
- Night Shift speaks through the phone's speech engine and is off by default. The app's rule is recorded clips in both
  voices; its cues are not recorded yet.
- Night Shift counts squat, lunge and push-up only. Other exercises need a validated movement profile first and must
  stay unscored until then.
- The game menus scroll inside their frame (the app's screens do not scroll).
- The offline pack (64 MB) downloads by itself when a game is opened.
- Shadowboxing is not connected to the tracker.
