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
