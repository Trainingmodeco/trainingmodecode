# Pad Work -> app: merge readiness & optimization (18 Dec 2026)
Measured on the founder's 17 Dec build (`dist/`). "Est." = not measured here (audit/agent estimate).

## What was measured
| Finding | Number |
|---|---|
| HTML entry file | 1.31 MB, of which 8 inline pad-holder images = 0.90 MB decoded (92% of the file) |
| Sprite sheets fetched on page load (male set, every route, even touch Pad Work) | 9 sheets = 6.5 MB |
| Cold load for a touch round | ~7.8 MB (HTML + eager sheets) |
| Camera mode extra download (MediaPipe wasm + Full model) | ~20 MB (est., audit) |
| Colors per sprite sheet | 230,000 - 534,000 distinct (this is smooth illustration, not limited-palette pixel art) |
| Lossless re-encode of sheets | ~0% saving (already lossless) |
| Quantize to 128 colors, no dither | 42-55% smaller, but 3-7% of pixels visibly change (>12/255) |
| Quantize to 64 colors | 53-62% smaller, 7-13% of pixels change |
| CSS | 128 selectors; 21 are global element selectors (`html`, `body`, `button`, `header`, `dialog`, `canvas`...) |
| DOM ids / top-level script names | 74 ids / 149 top-level names |
| Code outside inline images | ~110 KB, zero network calls except the two CDNs |

## Why it matters for the merge
- **A straight inline paste into the React app would restyle the whole app** (21 global selectors) and risk id/name
  collisions (74 ids, 149 globals). That makes an inline port a rewrite, not a copy.
- Sprites are hard-wired to `/moves/...` (absolute). Fine at a site root, broken under any sub-path.
- Page CSP is `default-src 'none'`; the app sets no CSP, but any future CSP must allow the two CDNs and `camera=(self)`.
- The app has no camera/consent code (agent read of `origin/app`); Practice Mode is WATCH -> DRILL -> LEARNED, so "step 3" is taken.
- This newer build does not emit a result event (the earlier v0.3 session layer did, but only for the older build).

## Recommended path
1. **Beta (days): same-origin iframe** at a static route (e.g. `/pad-work/`) with `allow="camera"`, an `origin`-checked
   `postMessage` for the result, avatar from the existing onboarding profile (`data-profile-avatar`). Zero CSS/id risk.
2. **Later: scoped React port** (CSS modules or Shadow DOM, split into loader / tracker / scoring / renderer) once scoring is
   tuned on real phones, so the camera logic is not rewritten twice.
3. In both: XP is recomputed in the app from `activeSeconds`/difficulty/outcome (never trusted from the page); Pad Work adds
   practice minutes only, lessons still come from the existing drill.

## Optimization backlog (ordered by payoff / effort)
| # | Change | Payoff | Effort |
|---|---|---|---|
| 1 | Move the 8 inline poses to files (`assets/padwork-poses/` already has them) | -1.2 MB HTML, cacheable | ~1 h |
| 2 | Lazy-load sheets per drill (touch Pad Work needs none of the 9) | up to -6.5 MB first load | 2-3 h (needs a per-drill sheet map) |
| 3 | Self-host MediaPipe wasm + model, pin a stable version (not `-rc`), add SRI, cache via service worker | no 3rd-party IP exposure, offline, CSP-clean | 3-4 h |
| 4 | Convert new animation to a true limited palette (see `tools/video_to_sprites.py`) | ~40-80 KB per clip | per clip |
| 5 | Quantize existing sheets ONLY after a visual diff pass | -3 MB | 2 h + review |
| 6 | Camera robustness: hold last pose ~400 ms, enter .5 / exit .35 visibility, GPU->CPU retry | fewer false pauses | needs real-phone data |
| 7 | Result event + app-side XP/integrity (`padwork_result`, counts only) | required for the merge | ~1 day with the app owner |
| 8 | `<link rel="icon" href="data:,">` | removes the only console error | 1 min |

Do NOT do #5 or #6 blind: both change how the art/scoring looks and behaves and need before/after review on real hardware.

## Update 18 Dec (later): optimizations applied and sprites wired
Measured in real Chromium, touch Pad Work first load (`/`), same machine, no cache:
| | Before | After |
|---|---|---|
| HTML entry page | 1.31 MB | 0.11 MB (poses are now cacheable files in `dist/moves/poses/`) |
| First-load transfer | ~7.8 MB | **1.94 MB** (8 poses 0.9 MB + male animation strips 1.0 MB + page) |
| Move sheets (6.5 MB) | always fetched | fetched only when a non-pad drill, the technique preview, or a route that starts there opens |
| `/favicon.ico` 404 | 1 console error on first load | gone (`<link rel="icon" href="data:,">`) |
Done with idempotent scripts, so they can be re-run on a fresh copy of the founder's build: `tools/externalize_poses.py`,
`tools/lazy_sheets.py`, `tools/wire_sprites.py`. Tests: `verify.mjs`, `verify-compare.mjs`, `e2e-routes.mjs` (7/7 clean, now also
checks the new files) and new `verify-sprites.mjs` (both trainers, both phone sizes: each mitt target sits on a red mitt).
Backlog items 1, 2, 8 done; 4 done for the pad holder. Still open: 3 (self-host MediaPipe), 5, 6, 7.
Next safe savings: load only the chosen trainer's 4 poses (-0.45 MB), fetch the left/right/low strips only after idle (-0.75 MB on first paint),
re-cut the strips at `--every 6` (about half the bytes) once the motion is approved.

### What the sprites change (and do not)
- Pad Work rounds (touch and camera): the trainer now idles and raises the left, right or low mitt (240 ms), holds it, then lowers it.
  Hit targets were re-measured per clip so the ring sits on the animated mitt. The still pose is the fallback until strips load.
- Not changed: Defense, Combo defense, Kick Checks and the technique preview still use the founder's sheets/poses.
- Sprite files live in `dist/moves/anim/<trainer>-<state>.png`; base path can be overridden with `<meta name="tm-sprite-base">`.
- Note: `dist/` was git-ignored by the repo's root `.gitignore`, so earlier pushes did not contain the playable build. Fixed in this commit.

## Update 18 Dec (latest): backlog items 3, 4 and 7
- **3 Self-hosted MediaPipe (done).** `dist/vendor/mediapipe/0.10.22-rc.20250304/` (bundle + wasm) and `dist/models/pose_landmarker_{full,lite}.task`, sha256 in
  `INTEGRITY.json`, strict CSP (`script-src 'self'`, `connect-src 'self'`, no CDN hosts), `sw.js` caches them cache-first so a second camera round loads from cache.
  `verify-selfhost.mjs` (fake camera): model created from our files, zero third-party requests, second visit served by the service worker.
  Version: I pinned the EXACT build you tested. It is the only 0.10.22 release and is tagged rc; the newest stable (0.10.35) changes tracking, so move to it only after an
  Android run. Runtime SRI was not added: the files are same-origin and hash-checked by the test, and `import()` cannot take an integrity attribute.
  Cost: +34 MB in the repo/hosting (cached after first camera round, not loaded for touch play).
- **4 Slimmer animation (done).** Strikes keep 17 forward frames (no ping-pong; the game reverses), strips are lossless indexed PNG: animation 1.64 MB -> 0.27 MB
  (first load 1.94 MB -> 1.11 MB measured).
- **7 Result event (prototype side done, app side drop-in).** `tools/result_event.py` adds `padwork_result` (counts only). `app-integration/` has the validator, the award
  recompute and the hookup steps. Not wired into the app; XP numbers are a proposal for the app owner.

## Update 18 Dec (last): colors cut on the founder's sheets
`tools/reduce_colors.py` (one 128-colour k-means palette per trainer, no dithering, alpha haze snapped to hard edges, lossless WebP). 9 sheets + 8 poses:
9.7 MB -> 4.1 MB (58% smaller); 6-9% of opaque pixels shift by more than 12/255 (mean error ~4.5), visually near-identical in before/after crops.
Originals are in `assets/original-art/` (with `REDUCTION-REPORT.json`) because the cut is lossy. Touch Pad Work first load is now 0.48 MB.
Block, check and female box/kick sheets shrink least (~25%): they are mostly solid colour already.

## Update 18 Dec (very last): ring background and sharper sprites
- **Ring:** the app's own fight-ring backdrop (`public/static/fight-ring-bg.webp`, copied to `dist/moves/ring/`) now sits behind the trainer in touch rounds and the camera "trainer" view
  (`tools/ring_background.py`). Same dark scrim as the app's `FightRingBackdrop`, plus a centre dim that hides the boxer silhouette painted into that image.
  (I tried removing the silhouette by inpainting; it smeared, so it is dimmed instead.)
- **Sharper:** strips rebuilt at 448 px tall (was 168), up to 128 colours shared per trainer (89 male, 95 female in practice), drawn with smoothing instead of nearest-neighbour.
  Mitt hit points re-measured automatically (`tools/measure_points.py`). Cost: animation 0.27 MB -> 2.2 MB on disk; only the chosen trainer loads (male 1.25 MB). Touch first load 1.58 MB.
  The video source is only about 485 px tall, so 448 is the real detail limit; going higher would only blur.

## Update 2026-12-18 (later): face and chin pads, T-logo ring, app-ready package

- **New pad positions.** Jab and cross now bring one mitt up in front of the trainer's face; uppercuts bring one mitt flat under the
  chin. Sprite module is `TM-SPRITES v2`: states `centerL` and `upperL` per trainer, drawn mirrored for the other hand. The cue decides
  the state (`JAB`/`CROSS` -> center, `*UPPERCUT` -> upper, with the cue's hand), hooks and body shots are unchanged. Idle loads first,
  the strike strips load after it.
- **Background.** The arena shows the app's T-logo ring (`public/static/app-bg.webp`, copied to `dist/moves/ring/tm-ring-bg.webp`),
  drawn 115% wide so the T frames the trainer's head, under a light dark scrim. The earlier boxer-silhouette backdrop is removed.
- **Sub-path packaging (this closes the "absolute /moves/ paths" risk above).** `tools/package_for_app.py --base /pad-work --out <dir>
  --zip <file>` copies `dist/` and prefixes every root-absolute path (assets, MediaPipe, models, service worker, the drill routes) with
  the base. `dist/` itself stays root-based. `verify-subpath.mjs <site-root> /pad-work` loads all 7 routes under the sub-path and fails
  on any 404 or any request outside it. Result: PASS, 187 paths rebased, 42.6 MB unpacked, 26.5 MB zipped (34 MB of that is the
  camera runtime; `--no-camera` leaves it out for a touch-only drop).
- **Tests after these changes.** verify, verify-compare, e2e-routes (7 routes), verify-sprites (7 cue kinds x 2 trainers x 2 phone
  sizes), verify-selfhost, verify-result, padwork-result.test, verify-subpath: all pass in headless Chromium.
- **Still open.** Camera accuracy is untested on a real phone. The default stance is Southpaw (jab = right hand); the founder described
  jab = left hand, which is the Orthodox button. Flipping the default is a one-line change that has NOT been made. First load of touch
  Pad Work is 1.9 MB with all strips of one trainer. Gold stripes still render copper. The app host must serve `.wasm` as
  `application/wasm` for the camera round.

## Update 2026-12-18 (last): Orthodox default, kickboxing needs knees and feet, camera run on footage

- **Default stance is Orthodox** (left lead, right rear). A saved Southpaw choice is still restored.
- **Tracking rule by discipline** (`tools/tracking_requirements.py`, applied to all six pages):
  - Boxing (pads, defense, combo): head, both arms (shoulder, elbow, wrist, fist) and torso are required. Knees and feet are optional.
  - Kickboxing (kick checks): head to feet. Both knees and both feet (ankle plus heel or toe) must be in frame, or the
    round does not start and the guide says "Show both knees" / "Show your feet".
  - All 33 body points are tracked and drawn in both, fists highlighted.
- **Camera flow run end to end on video** (`verify-camera-live.mjs`, headless Chromium fed a clip as the camera, real MediaPipe model):

  | Run | Body found | Head / arms / torso | Knees / feet | Outcome |
  |---|---|---|---|---|
  | Boxing, full body | 100% of samples | 100% | 100% | Round started, a jab was scored |
  | Kickboxing, full body | 100% | 100% | 100% | Round started |
  | Kickboxing, feet cropped out | 100% | 100% | feet 0% | Held at framing: "Show your feet" |
  | Boxing, feet cropped out | 100% | 100% | feet 0% | Round started (feet optional) |

  The clip is AI-generated footage of one person in good light (Higgsfield job `d815fdc7-5a21-4ac8-93cd-6de585e23344`,
  kept out of the repo). This shows the pipeline runs and the gates work. **It is not a device accuracy result.**
  Real Android phones, real rooms and real people are still untested.
- **App embed** lives on the app-based branch `claude/pad-work-embed` (not merged): Practice Mode gets a held
  `PAD WORK` entry (owner preview only) that frames `/pad-work/`. `package_for_app.py` gained `--no-compare` and `--no-sw`
  for that copy (no comparison preview, no second service worker).

## Update 2026-12-18 (menu): app look and a shorter setup menu

`tools/app_menu_style.py` (run it LAST, after every other patch tool; idempotent):
- Fonts: Chakra Petch (headings, buttons, numbers) and Barlow (body), the app's two fonts, copied to `dist/moves/fonts`
  (OFL). The page policy gained `font-src 'self'` for them.
- Colours: navy cards, thin blue lines, the app's gold gradient button.
- Setup menu: three switch rows (drill, trainer, stance, Orthodox first), one gold START CAMERA ROUND button, one outline
  TOUCH TEST button. Warm-up, round pace, move library and the previews moved into a closed MORE OPTIONS section.
- Inside the app's frame the page's own TRAINING MODE title is hidden (the app shows its own header).
- Privacy text corrected: the tracking files load from this site, not a CDN.
- All ids and data attributes are unchanged, so the page script and the result contract are untouched.

Checks after the change: verify, e2e-routes (7 routes clean, which caught the fonts being blocked by the page policy
before the fix), verify-sprites, verify-selfhost, verify-result, the result unit test, verify-subpath under `/pad-work/`.

## Update 2026-12-19: screen stays on, and no trainer picker in the app copy

- `tools/keep_awake.py`: each page holds a screen wake lock while it is open (asked on open, on any touch, and each time the
  page becomes visible again; released on leaving). Reported by the founder: the phone slept during a camera round because
  nobody touches the screen. `verify-awake.mjs` checks the lock is held on open, through a hands-off round, and is taken
  back after a release. It runs in desktop Chromium; **the fix has not been confirmed on a phone yet.** Battery saver can refuse the lock.
- `package_for_app.py --no-trainer-picker`: the app copy shows no MALE / FEMALE picker (setup menu and move library) and no
  trainer wording. It uses the page's existing `data-profile-avatar` hook: male unless opened with `?trainer=female`.
  The prototype pages keep the picker.

## Update 2026-12-19 (later): the trainer follows the profile in the app

- Founder's rule: a profile that says female gets the female trainer; every other profile gets the male trainer. No picker.
- App side (`claude/pad-work-embed`, draft PR #113): `padWorkSrc(discipline, sex)` adds `?trainer=female` to the frame address;
  the app copy (packaged with `--no-trainer-picker`) reads it. Unit tests and the in-app check cover both profiles.
- The app-drop zip now mirrors the app's root folder: `public/pad-work/`, the new app files, a patch for the five edited
  files and a readme. Applied to a clean copy of the app branch it reproduces the pull request exactly.

## Update 2026-12-19 (result card): the card shows the XP the app awarded

- `tools/app_award.py` (run after the other patch tools): inside the app the page's SESSION XP cell shows "…" while the app works
  the XP out, then the app's number, with a note ("+21 XP added to Practice Mode.", "Today's Pad Work XP is used up.",
  "Rounds of 30 seconds or more earn XP."). No reply in 2.5 s: a dash and "No XP was added for this round."
  Opened on its own, the prototype card is unchanged.
- The app screen replies with one `padwork_award` message (`{v:1, type, id, xp, reason}`) to its own origin; the page accepts it
  only from its parent frame, same origin, for the round it just sent.
- `verify-result.mjs` covers: waiting state, app award shown, capped, too short, reply for another round ignored, no reply.
  The app's `pad-work-live-check.mjs` checks the card's XP equals the app's line and the Practice row.
