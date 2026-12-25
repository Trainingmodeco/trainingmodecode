# Motion Arcade V17 (source of the app's camera games)

The V17 hand-off (`Training_Mode_Motion_Arcade_V17_Claude_Handoff.zip`, ChatGPT-site commit `cd1b02a7`), kept here so
the app's `public/pad-work/` can always be rebuilt. Trimmed to what the app uses:

- `dist/`: the files of the two camera games (the arcade's own offline list, plus `sw.js`, `index.html`, `manifest.json`).
  The Lab, the sample clips, the older prototypes and the unused art are left out; they are in the ZIP.
- `motion-engine/`: the V3 tracker source, its models and its 87 tests (`node --test "motion-engine/test/*.test.mjs"`).
- `HANDOFF-*.md`: the hand-off's own notes.

Do not edit `dist/` to change the app. The app's changes are made by `scripts/package-motion-arcade.mjs` on the app
branch:

```
node scripts/package-motion-arcade.mjs --src <this folder>/dist
```
