# Training Mode: Practice Mode Pad Work
Latest private prototype (December 17, 2026), not integrated into the live app.

## Run
From this extracted folder run:
`python3 -m http.server 8000 --bind 127.0.0.1 --directory dist`

Open http://localhost:8000/ for Pad Work or /boxing/, /combo/, /defense/, /kickboxing/, /technique/, and /compare/. Serve dist at the web root so /moves/ paths resolve. Use Touch Test without a camera. Real-phone testing requires HTTPS staging (localhost refers to the device opening it). Camera model and WASM load at runtime; the prototype doesn't record or upload footage.

Run `node verify.mjs` and `node verify-compare.mjs` for the regression suites. They don't establish real-phone scoring accuracy.

## Files
- dist/index.html: main code, body tracking, scoring, and inline pad-holder images. Five route copies are identical.
- dist/moves/: original atlases and clip data including shared foot anchor and per-frame timing.
- dist/compare/: side-by-side player for both trainers and all 27 moves.
- Training-Mode-Claude-Project-Prompt.txt: paste into Claude.
- README.md: development history; newer sections supersede older behavior.
- The separate All Images ZIP exposes the inline poses and supplies a plain JSON clip manifest.

For app integration, use an opt-in beta and the existing onboarding avatar. Temple blocks are visual previews. Kick Checks camera mode only scores outward knee checks, not kicks. The live app has not been changed. No recordings, account data, or deployment tooling ship in this archive.
