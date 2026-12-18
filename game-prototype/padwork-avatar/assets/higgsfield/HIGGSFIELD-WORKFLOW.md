# Higgsfield trainer animation — workflow, findings, AI-use log (18 Dec 2026)

## What this is
AI-generated **in-between motion** for the two pad-holder trainers, converted back into **limited-palette pixel-sprite strips**.
Your approved poses (`assets/padwork-poses/`) define both ends of every move; the AI only fills the motion between them.
Output is a FIRST PASS: hand-clean in Aseprite before shipping (see `../../ART_BIBLE.md`, `../../ANIMATION_SPEC.md`).

## Result
| | Male | Female |
|---|---|---|
| States | idle (33f loop), left, right, low (17f raise only; the game plays it backwards to lower) | same |
| Cell | 142x168 px, feet on a common baseline, body axis centred | 108x168 px |
| Palette | 24 colours, shared by all states, built from the APPROVED poses | 23 colours |
| Strips (4 states, indexed PNG) | 150 KB | 110 KB |
Files per trainer: `<state>/strip.png`, `manifest.json`, `sequence.gif` (idle>left>idle>right>idle>low), `sheet.png`, `endpose-check.png`.
Rebuilt with `--every 6 --idle-every 3 --forward-only` (strikes keep 17 frames; the old ping-pong 64-frame cut is in git history). Indexed PNG is lossless and about 4x smaller than RGBA for this art.

## How it was made
1. Approved pose (380x560, transparent) -> composited on **flat #00FF00** at 1080x1920 -> uploaded to Higgsfield.
2. `generate_video`: model auto (Seedance 2.5), `omni_reference`, **start_image = neutral pose, end_image = target pose**, 4 s, 720p, 9:16, no audio.
   `idle` uses neutral as BOTH start and end (seamless loop: first-vs-last frame differed by <1/255).
3. `tools/build_trainer_set.py` (calls `tools/video_to_sprites.py`): chroma-key + despill -> one shared crop box -> BOX-downscale to 168 px ->
   orientation QA (auto-mirror) -> re-centre on body axis -> ONE palette from the approved art, no dithering.
4. `tools/check_endposes.py`: shows [approved target | clip's actual final frame] so you can SEE whether it landed.
Prompt template (state-specific sentence swapped in): "Pixel art video game character sprite on a flat pure bright green (#00FF00) background, full body,
front view, boxing pad holder. <motion>. Natural quick arm motion; the body stays planted and the feet do not move. LOCKED camera: no zoom, no pan,
no shake. Keep the crisp hard-edged pixel-art look with flat shading, same outfit, same colors and same proportions throughout. The background stays
perfectly flat pure green ... No motion blur, no glow, no text, no extra characters."

## What went wrong (and the fixes) — read before reusing
1. **Dark clothing on a near-black background cannot be keyed.** First round used the brand-void background: the black hoodie/pants matched it, so a
   threshold deleted them and a border flood-fill only kept 35% of the torso. Fix: regenerate on chroma green. (56 credits wasted; clips discarded.)
2. **Pillow 13's `ImageDraw.floodfill` silently did nothing**; the tool now has its own border flood-fill (only used for `--key auto`).
3. **The AI did not honour the end frame's left/right: 5 of 6 clips came out MIRRORED** (male left/right/low, female right/low). I first mis-judged the
   male-left clip as correct by eye. Fix: detect which side the red mass extends beyond its neutral band and mirror clips that contradict their name.
   (Detecting "highest red pixel" failed: quantizing merged hair highlights into the mitt red.) Always look at `endpose-check.png`.
4. After mirroring, a raised mitt was **sliced by the cell edge** (body axis not at cell centre). Fix: re-pad so the axis is the cell centre.
5. Video re-renders the gold stripes as **copper** and mutes colour. Palette is now built from the approved art, but stripes still map to the nearest
   orange. Because the palette is shared, **one palette-entry edit in Aseprite fixes every frame**.

## Not done / needs a human
- No grunt-mouth or blink check on the idle loops beyond the contact sheet (idle motion is subtle; review `idle/` in `sequence.gif`).
- No mid-motion quality review frame-by-frame; transitions can wobble. Hand-clean key frames.
- Not wired into `dist/` (the prototype still uses its own sprites). Integrating needs the renderer to read `manifest.json`.
- `idle` is front view only; the game's 27 strikes/kicks/checks are NOT covered.

## AI-use log (Steam requires AI-content disclosure; keep this)
Model: Seedance 2.5 via Higgsfield, 720p, 4 s clips. 280 credits total (3,721.38 -> 3,441.38).
| Clip | Job id | Notes |
|---|---|---|
| male idle (void bg) | 538e45ed-3fe6-4738-92f8-51872501f2c0 | DISCARDED (unkeyable) |
| female idle (void bg) | 155fdd0a-da56-4b1b-b94f-2478a466b2ab | DISCARDED |
| male left | a96aca3d-d13a-4893-9562-049528f211d8 | used (mirrored by tool) |
| male right | dccd0af2-35a3-4c49-a19b-4147d17a837b | used (mirrored) |
| male low | be89e584-0dad-4a40-97a0-d0969b23da56 | used (mirrored) |
| male idle | d8c1b9cd-a3c4-4c33-b926-6827e8251c80 | used |
| female left | dec75573-378a-43b6-9c14-6c865fdfd956 | used |
| female right | 736e2d3e-b392-437a-aa74-19b2b5883650 | used (mirrored) |
| female low | fd3ce96a-ccd4-4a91-9e38-e2642174b81a | used (mirrored) |
| female idle | 6ebeed0d-ff61-422d-a85a-1a23d0bdb706 | used |
Source clips: `src/*.mp4`. Inputs: the founder's own approved pose art only; no third-party art or faces.

## Round 3 (2026-12-18): face-height and under-chin pad positions

Why: the set had hooks and a body shot but nothing for straights or uppercuts. The founder asked for a mitt in front of the trainer's
face for the jab and cross, and a mitt flat under the chin for uppercuts, for both hands and both trainers.

| State | Trainer | Job ID | Start image (media id) | Result |
|---|---|---|---|---|
| `centerL` (face) | male | `14c1583e-15e4-48b1-89b1-77e4ef58d54f` | `b1b5bc23-2a8f-4d51-a9ec-6934f9fbc0c0` | correct mitt, used as is |
| `upperL` (chin) | male | `751e8d45-7425-4f7e-bd7c-3d3299e05df7` | same | other mitt moved, auto-mirrored by the tool |
| `centerL` (face) | female | `c64a0bb4-ad58-4459-9d42-0fc78a2b31cb` | `71a50a74-f803-4209-9c58-6b68fc15774d` | correct mitt, used as is |
| `upperL` (chin) | female | `7b8014fa-fb93-4b55-b95e-8421d099531f` | same | correct mitt, used as is |

Settings as before: Seedance 2.5 (`model: auto`), `omni_reference`, 4 s, 720p, 9:16, no audio, start image = the trainer's neutral pose
on flat #00FF00. 28 credits per clip, 112 for the round (balance 3,438.58 -> 3,326.58). One male test clip was generated first and
checked before the other three were submitted.

Prompts (he/she swapped per trainer):
- Face: "...quickly lifts ONE focus mitt up to directly in front of his own face and holds it there: the flat red padded surface faces
  the camera and covers his nose and mouth, like a coach catching a straight jab at face height. The other mitt stays where it is at
  chest height. He reaches the final pose within the first two seconds and then holds completely still until the end."
- Chin: "...quickly lifts ONE focus mitt up to just under his own chin and holds it there: the mitt lies flat and horizontal directly
  below his chin at collarbone height, padded red surface facing DOWN toward the floor, the mitt turned sideways across his body, like
  a coach catching an uppercut. His face stays fully visible above the mitt. The other mitt stays..."
- Both start with the shared style line (pixel-art sprite, flat #00FF00 background, full body, locked camera, no shadows/text/effects).

Findings:
- "ONE mitt" without naming a side is more reliable than asking for left or right: the model still picks a side at random, so the
  tool decides. `build_trainer_set.py` now detects WHICH mitt left its neutral spot (`moved_side`) and mirrors the clip so the
  screen-left mitt is always the one that moves. The game draws the same strip mirrored for the other hand (`centerR`, `upperR`),
  so one clip covers both hands: 4 clips instead of 8.
- There is no approved still for these two poses. They follow the founder's spoken description and need the founder's eye, not an
  end-pose comparison.
- Hit points: `measure_points.py` takes the HIGHER red blob on the last frame as the target for both new states.

## Camera test clip (2026-12-18) — not game art

- Job `d815fdc7-5a21-4ac8-93cd-6de585e23344`: 8 s clip of a generic person shadowboxing, full body, used only as fake camera
  input for `verify-camera-live.mjs`. It is not shipped, not in the repo, and not a likeness of anyone.
- Cost: 68.3 credits. Balance after: 3,258.28.
