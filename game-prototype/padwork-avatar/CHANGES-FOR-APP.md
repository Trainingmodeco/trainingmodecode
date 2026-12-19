# Pad Work page: changes for the app (2026-12-19)

Branch `claude/padwork-page-fixes`. Page side only: the app (`claude/pad-work-embed`, PR #113) is not touched.
Gameplay, timing, scoring, the camera path and the trainer animation are unchanged.

## What changed in the page (embed mode, `tools/app_embed.py`)
- One header: inside the app's frame the page has no title row, no PAD WORK / KICK CHECKS heading (kept for screen
  readers only), and no TIME/HITS/STREAK/SCORE row before play. While a round runs there is one compact HUD (52 px) with
  the sound button in it. In the menu, sound is its own row.
- Loading: an app-styled spinner and LOADING from the first paint until the page script has run. The trainer picker is
  hidden by CSS from the first paint (also standalone when `?trainer=` is given), so it no longer flashes.
- App look: gold clipped-corner primary button, purple-outline secondary, blue-outline back, navy `#0B0F22` cards,
  radii 12 / 10 / 7, Barlow + Chakra Petch, Orbitron for the big call, the HUD numbers and the XP line (Orbitron 900 copied
  into `dist/moves/fonts`, OFL). Every tap target 44 px or more. Visible focus rings. No default checkbox, slider, select
  or disclosure triangles.
- Drill tabs: gone (2026-12-19, `tools/discipline.py`). One round per discipline, picked by `?discipline=` (see `DISCIPLINES.md`).
  Stance stays. MORE OPTIONS stays (warm-up, pace, MOVE LIBRARY), restyled.
- Arena: app card with a purple edge, the ring backdrop with a soft purple rim light behind the trainer and a ground
  shadow under the feet; the lit-pad ring is app gold. The sprites and their animation are the same.
- Status line: in the menu it shows only when it says something new (a camera message), as a gold notice above the menu.
- Result card: ring, ROUND DONE (ROUND ENDED when stopped early), "Pad Work · touch round", the app's XP in gold
  (`… XP` while waiting, `– XP` if the app does not answer), a stat table (no TIME), the note without the camera
  line on a touch round, then TAKE IT TO COMBO COACH (gold), GO AGAIN, BACK TO PRACTICE stacked full width.
- Camera consent: "Video is processed on this phone. Nothing is recorded or uploaded. The tracking files load from this
  app." (no "prototype"), app modal look, kept above the tab bar.

## Parameters and variable
- `?embed=app` on, `?embed=off` off; on by itself in a same-origin frame; `package_for_app.py --embed` bakes it in.
- `--padwork-bottom` (default `88px`) + `env(safe-area-inset-bottom)` under the page. `?bottom=<px>` or, from the app,
  `frame.contentDocument.documentElement.style.setProperty('--padwork-bottom', '<n>px')`.

## New message: `padwork_next`
`{ v: 1, type: 'padwork_next', to: 'combo' | 'back' }` (`'shadowbox'` reserved), posted to `window.parent` with
`location.origin`, and fired as the window event `tm-padwork-next`. Details: `app-integration/README.md`.

## What the app side must do (not done here)
1. Tab bar: `PracticePadWork.jsx` lets the app's tab bar (and the BETA pill) sit over the bottom of the frame. The page now
   keeps 88 px free at the bottom, so nothing is lost, but the app should end the frame above the tab bar (then send
   `?bottom=16` or set `--padwork-bottom`).
2. Wire the hand-offs: listen for `padwork_next` (same origin, `event.source === frame.contentWindow`) and open Combo
   Coach for `to: 'combo'`, go back to Practice for `to: 'back'`.
3. Wrong line: `PracticePadWork.jsx` shows "Tap the mitt, or use the camera and throw the punch." above KICK CHECKS too.
   For Kickboxing / Muay Thai it should talk about checking kicks.
4. Back prompt (from the 2026-12-19 audit): the app's back arrow leaves mid-round with no prompt; the app decides whether to ask first.
5. `scripts/pad-work-live-check.mjs` still passes (the drill heading and the SESSION XP row are kept for screen readers);
   it could read the new `#tmXp` line instead.

## Packaging (exact command, from `game-prototype/padwork-avatar`)
```
python3 -I tools/app_embed.py <app>/public/fonts      # only needed if dist/moves/fonts lacks orbitron-latin-900
python3 -I tools/discipline.py                        # after app_embed.py (already applied to dist/)
python3 -I tools/package_for_app.py --base /pad-work --no-compare --no-sw --no-trainer-picker --embed --out <app>/public/pad-work
node scripts/lock-assets.mjs --write                  # in the app
```
Checks: `node verify-embed.mjs` (prototype), `node verify-embed.mjs <site-root> /pad-work` (packaged copy); in the app
`npm run -s build:web && npm run -s test:padwork && CHROME_PATH=... node scripts/pad-work-live-check.mjs`.
