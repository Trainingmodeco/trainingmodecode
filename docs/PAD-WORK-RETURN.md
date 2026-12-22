# Putting Pad Work back

Removed on 2026-12-21 (owner): Google Play review is in January and the policy bars hidden or dormant features. It
returns in a later update. Developer note only: nothing about it goes into release notes, the listing or the website
until it ships.

## What to revert

The one commit that added this file (the last commit that still had Pad Work is `296e6f0e`):

```
git log --diff-filter=A --format=%H -- docs/PAD-WORK-RETURN.md
git revert <that commit>
```

It brings back `public/pad-work/`, the screen (`PracticePadWork.jsx`, `data/padworkResult.js`) and its wiring in
Practice Mode, the App and the screen guides, the owner cookie and the Netlify gate, the `sw.js` bypass, the
`netlify.toml` headers, the `test:padwork` script and its CI step, the no-scroll audit states and the two camera lines
in `docs/store/DATA-SAFETY.md`. If Practice files have changed since, resolve those conflicts by hand.

## Regenerate the page

The reverted `public/pad-work/` is the copy packaged from prototype commit `4e16d4a5`. The source is on
`claude/training-game-design-concept-h7loec` (`game-prototype/padwork-avatar`). To package a newer one, run there:

```
python3 tools/package_for_app.py --base /pad-work --no-compare --no-sw --no-trainer-picker --embed --out <app>/public/pad-work
```

Then in the app:

```
node scripts/lock-assets.mjs --write
npm run -s test:padwork
npm run -s build:web && node scripts/pad-work-live-check.mjs && node scripts/audit-no-scroll.mjs
```

## To ship it (not just bring it back)

- A revert restores it held (owner preview only). Do not release it held: ship it switched on, in the same update
  (`PAD_WORK = true`, delete `netlify/edge-functions/pad-work-gate.mjs` and its test block, cache headers back to
  `public`; `docs/pad-work/README.md`, "Ship day").
- Camera: update `public/privacy.html`, the data safety form and the TWA camera permission before submitting.
- The live check was already out of date for the tabbed layout; camera accuracy on real phones was not measured.
