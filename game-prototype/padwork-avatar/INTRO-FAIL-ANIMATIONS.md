# Pad Work: trainer intro (STARTER) and fail (FAIL, FAIL_CAMERA) animations

Plan and quote only (2026-12-20). **Nothing has been generated and no credits were spent.** Every price below is from
Higgsfield's quote tools today; balance **3,023.38 credits** (Ultra).

Source: the owner's three phone videos acting out the beats (stored 1280x720 with a rotation flag; they play portrait,
720x1280, 30 fps, about 7.5 s). They are **motion and acting reference only**. The real person must not go into a generator
unless the owner says so (see "Likeness" below). Key-frame contact sheets are in `ref/intro-fail/` (the videos are not
committed). The sheets cut with a start offset are timed from that offset: add it, which is in the file name.

The owner's words: "Here are 2 starter animations. One, the male where he cracks his neck and then holds the pads up, and
then the female where she jumps around and slaps the pads. And then both have a rejection or a failed state. One where they
take off one of the pads and throw them away and walk away from the screen. It would also be cooler if they get frustrated
and they throw the pad at the camera and the camera cracks and they walk away."

## 1. Beat by beat

Screen left and right are as the viewer sees the video.

### Male starter (`684ff46b-1000070563.mp4`, 7.4 s; sheets `starter-male-4fps.png`, `starter-male-neck-10fps-0.8-2.0s.png`)

| Time | Beat |
|---|---|
| 0.0-0.6 s | Walks back from the camera after starting it (cut). |
| 0.6-1.1 s | Stands relaxed, square to the camera, one pad hanging at his side in the screen-left hand, other arm loose. |
| 1.1-1.5 s | Neck crack one way: head tips to screen right, held for a beat. |
| 1.5-2.0 s | Head back through centre and tips to screen left (second crack), then back up. |
| 2.0-3.3 s | Shakes out: rolls the shoulders, the pad arm swings across the hips, a little bounce on the feet. |
| 3.4-3.7 s | Raises the pad to the face in one move; the free hand comes up open beside the other side of the face. |
| 3.7-4.9 s | **READY hold**: pad at the face, other hand up, small settle. |
| 5.0-7.4 s | Drops the hands and walks to the camera to stop it (cut). |

Usable: **0.6-4.9 s (about 4.3 s of acting)**.

**Trainer, STARTER_MALE:** starts relaxed with both gold Thai pads hanging at the sides (he holds two pads; the owner
held one), two slow neck cracks (screen right, then screen left), a shoulder roll, then brings both pads up together into
the approved **male READY-3** hold and stays on it. The last frame must be READY-3 so the game cuts straight to the READY
loop.

### Female starter (`147056ea-1000070562.mp4`, 7.7 s; sheets `starter-female-4fps.png`, `starter-female-slap-10fps-2.6-4.2s.png`)

| Time | Beat |
|---|---|
| 0.0-0.8 s | Walks back from the camera (cut). |
| 0.8-2.6 s | Light bouncing on the balls of the feet, small hops, the pad arm swinging loose; one bigger hop around 1.0-1.3 s. |
| 2.6-2.9 s | Swings the pad up across the body as the free hand comes in. |
| 2.9-3.9 s | Slaps the pad against the other hand at the chest, about three quick slaps (claps). |
| 3.9-4.1 s | Raises the pad to the face, free hand up open by the other side of the face. |
| 4.1-5.3 s | **READY hold.** |
| 5.5-7.7 s | Drops the hands, walks to the camera (cut). |

Usable: **0.8-5.3 s (about 4.5 s)**.

**Trainer, STARTER_FEMALE:** bounces on her toes with two or three small hops (the ponytail swings), slaps the two
gold pads together three times in front of the chest, then raises them into the approved **female READY-2** hold and stays
on it.

### Fail / rejection (`8a9ec8e0-1000070561.mp4`, 7.6 s; sheets `fail-throw-walkoff-4fps.png`, `fail-throw-10fps-0.6-2.9s.png`)

| Time | Beat |
|---|---|
| 0.0-0.6 s | Walks back from the camera holding the pad flat against the chest (cut). |
| 0.6-1.4 s | Stands square, both hands at the chest: works the hand out of the pad's strap with the other hand (unstraps it). |
| 1.5-1.7 s | Pad free in the screen-left hand; winds it up over the shoulder. |
| 1.7-1.8 s | **Throws**: overhand, up and out of frame to screen left (not at the camera). |
| 1.9-2.4 s | Follow-through, turns the shoulders away, the arm drops. |
| 2.4-2.7 s | Dismissive wave of the free hand ("forget it"). |
| 2.6-3.1 s | Turns and walks off **screen right**, out of frame by about 3.1 s. |
| 3.25-5.6 s | **Empty room**, about 2.3 s. |
| 5.7-7.6 s | Walks back in to stop the camera (cut). |

Usable: **0.6-5.6 s (about 3 s of acting + up to 2.3 s of empty room)**. Note: the brief said he walks off to the left;
in the video he throws to screen left and walks out screen right.

**Trainer, FAIL (one per trainer):** from the READY hold, drops the guard and shakes the head (frustrated), pulls the
hand out of one pad's strap, throws that pad, waves the round off, turns and walks out of frame; the empty arena stays
for a moment.

**Trainer, FAIL_CAMERA (the owner's "cooler" variant):** the same acting, but the pad is thrown **at the viewer**: it
flies at the screen, hits the glass, the screen **cracks**, and the trainer walks off behind the cracked glass.

**One clip serves both fail variants** (the plan below): the generated FAIL clip has a forward overhand throw and the pad
leaves the hand and the frame at release. The page draws the pad's flight: in FAIL it sails past the camera and off a
corner; in FAIL_CAMERA it grows to the centre and hits the glass. So FAIL_CAMERA needs no frames of its own.

## 2. What the page draws for free (no credits)

All of it lives inside the page's `.arena` (already `overflow:hidden`), in absolutely positioned layers at `inset:0`,
moved with `transform` and `opacity` only: nothing changes layout, nothing can make the page scroll, no layer is larger
than the arena. Decorative layers are `aria-hidden="true"` and `pointer-events:none`, except one transparent skip layer.
**No new spoken lines** and no new audio files.

### The thrown pad (both fail variants)

- **Sprite:** one gold pad with its black strap, cut from the approved READY still with the boxes already found by
  `tools/pad_color.py` (`assets/padwork-poses/male-thai-pads.json`; the female one once her READY-2 is keyed). About 60x80
  px WebP, a few KB. Drawn with `image-rendering: pixelated`.
- **Start:** at the clip's release frame (stored per clip as `release` in the strip's manifest, measured from the clip by
  `tools/measure_points.py`), from the throwing hand's point in that frame.
- **FAIL (miss):** quadratic curve up and past the camera, off the top corner on the throwing side; scale 0.5 -> 2.6,
  rotation 0 -> 420 deg, 420 ms ease-in. No sound.
- **FAIL_CAMERA (hit):** curve to a point just above the arena's centre; scale 0.5 -> 4.0, rotation 0 -> 540 deg,
  380 ms ease-in. Then the impact below.

### The camera crack (FAIL_CAMERA only)

| t (ms from impact) | What |
|---|---|
| 0 | **Flash:** a white layer at opacity 0.85 -> 0 in 120 ms. **Pad squash:** scaleX 1.15 / scaleY 0.85 for 60 ms. |
| 0 | **Sound** (only with the page's SOUND ON): the page's existing `tone()` oscillator helper, which already makes every beep on the page, as a short thud, `tone(70,.18,0,'triangle')` plus a crack tick `tone(1800,.04,0,'square')`. No sample file. **Owner decided yes (2026-12-20): add the glass crack thud.** |
| 0-240 | **Shake:** the arena's inner wrapper (not the arena) moves 8, -7, 5, -4, 2, 0 px in x (and half that in y), six steps of 40 ms. |
| 0-180 | **Crack:** an inline SVG over the whole arena: 12 jagged lines out from the impact point (3-4 segments each, random angle jitter from a fixed seed, so it is the same every time) and 2 broken rings at about 40 px and 90 px. Stroke white 2 px with a 1 px dark under-stroke, so it reads on the dark arena and on the gold. Lines draw in with `stroke-dashoffset` over 180 ms. A faint white tint (opacity 0.06) in the small centre polygon. |
| 60-560 | The pad slides down the glass and drops out of the bottom of the arena (gravity ease-in, 500 ms, a little spin). |
| 560 on | The crack stays on top while the trainer's clip carries on: wave, turn, walk out behind the cracked glass. |

### Empty room and the hand-off to the result card

- After the clip's last frame (trainer gone), the arena shows only its existing ring background for **900 ms** (the
  owner's empty-room beat, shortened from 2.3 s).
- Then the crack layer fades out (300 ms) as the result card fades in (250 ms, the card's existing look). The trainer
  is back in READY behind the card for the next round.

### Skip, timing and reduced motion

- **Tap anywhere on the arena** skips: STARTER jumps to the READY hold and the round flow carries on; FAIL jumps straight to
  the result card. A small "Tap to skip" caption (12 px, the page's soft text colour) sits at the bottom of the arena for
  the length of the animation.
- Lengths: STARTER about 5 s on screen; FAIL about 5 s + 0.9 s empty room; FAIL_CAMERA the same, the effect inside it.
- **Reduced motion** (`reduced`, already read by the page from `prefers-reduced-motion`): no STARTER at all (straight to
  READY); FAIL shows three still frames of the strip for 600 ms each (pad raised, turned away, empty arena); FAIL_CAMERA
  shows the crack drawn at once, with no flash, no shake, no pad flight, no slide; then the result card. Sound unchanged.

## 3. When each plays (trigger rules)

The page already builds the result it posts to the app (`padwork_result`, v 1) in `finish()`: `activeSeconds`,
`endedEarly`, `strikesCalled`, `strikesLanded`, `accuracy`. The rules read those same fields, after the message is
sent.

- **STARTER:** when the user taps START on the menu, before the countdown (touch) or before the camera framing guide
  (camera), **once per session** (key `tm-pad-starter-seen` in `sessionStorage`, every read and write in `try/catch`; if
  storage fails it plays once per page load). Not on a discipline switch or a replay in the same session. Never under
  reduced motion. Tap to skip.
- **FAIL:** when a round ends and one of these holds:
  - stopped early after a real try: `endedEarly && activeSeconds >= 5 && activeSeconds < 30` (30 = the app's
    `MIN_SECONDS`, the rule under which a round earns no XP; under 5 s the user just backed out and gets no tantrum), or
  - a full or long round played badly: `strikesCalled >= 6 && accuracy < 0.40` (the page's own "clean round" is 0.80
    or better; 0.40 is under half).
  - Constants in the page: `FAIL_MIN_SEC = 5`, `FAIL_SHORT_SEC = 30` (keep it equal to `MIN_SECONDS` in the app's
    `components/training-mode/data/padworkResult.js`), `FAIL_MIN_CALLED = 6`, `FAIL_ACCURACY = 0.40`.
- **FAIL_CAMERA:** a FAIL that is the **3rd fail in a row** in the session, or otherwise **1 in 5** fails at random; **at
  most once per session** (counter and flag in `sessionStorage`), so it stays special.
- **Nothing else changes.** The page sends the same `padwork_result` at the same moment it does now, before the
  animation starts, and sends nothing new. The app keeps working out XP itself in `computeAward` (30 s minimum, the
  per-minute share, the daily cap of 3) and still shows its own line under the screen. The animation is cosmetic: it never
  decides, delays or changes an award. `<html data-phase>` stays `result` through the fail animation, so the app's
  discipline tabs behave as now (they are only blocked mid-round).

## 4. Production recipe and quotes

### Routes looked at (`models_explore`, today)

| Route | What it takes | Ends on the approved READY still? | Price (quoted) | Verdict |
|---|---|---|---|---|
| **Seedance 2.5** (`seedance_2_5`, pinned by the owner), `omni_reference` | start image, end image, image references, text; also accepts reference video (not used) | **Yes** (`end_image`) | 7 credits a second at 720p, no audio: 4 s = 28, 5 s = 35, 6 s = 42, 8 s = 56; 480p draft 6 s = 18 | **Recommended.** Same pipeline and look as every strip so far; 4-30 s in one clip, so no chaining. |
| Kling 3.0 Motion Control (`kling3_0_motion_control`) | one character image + one reference video (the motion) | No end image: the last frame is wherever the motion ends | std 4 s = 8, 8 s = 14; pro 4 s = 12, 6 s = 17, 8 s = 22 | Cheaper, but needs the owner's video as input (likeness) and cannot pin the READY end pose. |
| Genjutsu (`hf_mult_motion_control`) / Genjutsu Lite (`..._flash`, up to 15 s) | 1-49 subject images + one reference video | No | 28 / 8 for a 4 s reference at 720p | Same likeness issue; no end pose. |

The motion-control quotes were made with an existing 4 s pixel-art clip of ours as a stand-in reference (the male BODY
test clip), **not** the owner's video: nothing of the owner was uploaded. Their price follows the reference's length, so
a trimmed 5 s reference would cost a little more than the 4 s figures.

### Recommended: Seedance 2.5, words + the approved stills only

Settings as in `THAI-PAD-HOLDERS.md` step 3: `generate_video`, `model: 'seedance_2_5'` (never `auto`), `mode:
'omni_reference'`, `resolution: '720p'`, `aspect_ratio: '9:16'`, `generate_audio: false`, the workflow's style line
(flat #00FF00, locked camera, crisp pixel art, same outfit and colours, no motion blur, no extra characters).

**One new still per trainer, PADS_DOWN** (`nano_banana_3`, 2k, 9:16, 4 variants = **3 credits** a call): the trainer
standing relaxed, both gold pads hanging at the sides, hands in the straps; reference = the approved READY still, so the
outfit and pads match. It is the starters' first frame. Without it the model invents the opening pose and the two
trainers' starters will not match.

| Clip | Start image | End image | Length | Motion sentence (inside the style line) |
|---|---|---|---|---|
| STARTER_MALE | male PADS_DOWN | male READY-3 | 6 s | "stands relaxed with both Thai pads hanging at his sides, slowly tilts his head to screen right then to screen left as if cracking his neck, rolls his shoulders once, then brings both pads up together into the guard and holds completely still for the last second and a half. The feet stay planted." |
| STARTER_FEMALE | female PADS_DOWN | female READY-2 | 6 s | "bounces lightly on her toes with two small hops, her ponytail swinging, slaps the two Thai pads together three times in front of her chest, then raises them into the guard and holds completely still for the last second and a half." |
| FAIL male | male READY-3 | none (text: the frame ends empty) | 6 s | "drops his guard and shakes his head, frustrated; pulls his hand out of the screen-left pad's strap, winds up and throws that pad overhand straight toward the viewer so it leaves the frame at once; waves the other hand dismissively, turns and walks out of the frame to screen right. The last second shows only the empty flat green background." |
| FAIL female | female READY-2 | none | 6 s | the same with she/her. |

How the clips chain: no chaining inside an animation (each is one 6 s clip). In the game: STARTER -> READY loop (the
starter ends on the READY still the loop starts on); READY -> FAIL (the fail starts on the READY still). Strips cut with
`tools/build_trainer_set.py` at `--every 3` (8 fps, about 48 frames for 6 s), key + despill, the shared palette, the same
cell as the Thai-pad states; about 100 KB of indexed PNG per strip, loaded lazily and only for the user's trainer (about
200 KB a user).

Fallback if a FAIL take will not walk out of frame (the most likely failure): keep the frames up to the turn, and the page
slides the last frame out to the side with a 2 px walking bob (400 ms). It looks cheaper than a real walk, but costs
nothing.

### Quote, this job only

| Item | Count | 1 take | 2 takes |
|---|---|---|---|
| PADS_DOWN stills (4 variants a call) | 2 calls x 3 | 6 | 12 (a second round each) |
| STARTER_MALE, STARTER_FEMALE, 6 s | 2 x 42 | 84 | 168 |
| FAIL male, FAIL female, 6 s (serve FAIL and FAIL_CAMERA) | 2 x 42 | 84 | 168 |
| Crack, flash, shake, pad flight, empty room, skip | page code | 0 | 0 |
| **Total** | | **174** | **348** |

Options:

- **Separate FAIL_CAMERA clips** (if the owner wants a sideways throw in plain FAIL, as in the video, and a forward throw
  only in FAIL_CAMERA): + 2 x 42 = **+84** a take (total 258 at one take, 516 at two).
- **Test the walk-off cheaply first:** a 480p draft of FAIL male at 6 s is **18 credits**; if it walks out cleanly, make
  the 720p clip (42). Adds 18-36 but can save a wasted 42.
- **Motion control instead** (only with the owner's yes to using the videos): Kling 3.0 Motion Control pro, about 17 per
  6 s clip: 4 clips = about 68 a take, plus the stills. Cheaper, but see the risks.

**Recommended ceiling for this job: 350 credits**, separate from the Thai-pad hold art (that budget is its own: the
earlier 520 ceiling, 103 spent of it, and the proposed raise to about 810 in `THAI-PAD-HOLDERS.md`). 350 covers two takes
of all four clips and a second still round. Expected spend about 220 (one take, a retake on each FAIL, the walk-off draft).
Balance after the ceiling: at least about 2,670 before the Thai-pad clips.

### Risks, honestly

- **Likeness (the big one).** The reference videos show a real person's face and body. Any motion-control model (Kling
  Motion Control, Genjutsu, Seedance with `video_references`) needs the video uploaded to Higgsfield, where it is stored,
  and these models can carry the person's proportions, clothes or face into the output, more so when the character image
  is stylised and the video is realistic. Recommendation: **describe the motion in words and use only the approved
  pixel-art stills as visual input** (the route above). Use a video as model input only if the owner says yes, only a
  model that maps motion onto the supplied character image (Kling 3.0 Motion Control with `background_source:
  input_image`), and only a clip trimmed locally to the acting part (no walk up to the camera).
- **Identity drift over 6 s:** longer clips drift more than the 4 s strikes (outfit details, pad colour, the female
  ponytail). The end image pins the starters; the FAIL clips have no end image, so check the first 3 s hardest.
- **Walking off frame:** video models with a locked camera often keep the character in frame or turn them to the camera.
  Fallback above.
- **The pad leaving the hand:** models often keep objects stuck to the hand or duplicate them; the prompt makes it leave the
  frame at once and the page draws the flight, so only the release frame must be clean. A pad left in the hand after the
  release means a retake.
- **Pad physics on chroma green:** a fast gold pad has motion blur that keys badly (a smeared edge); keeping it out of the
  clip avoids it. Gold is far from green, so the key itself is safe.
- **Neck crack reads small:** at sprite size (about 168 px tall) a head tilt is only a few pixels; the prompt asks for
  slow, deep tilts, and the Aseprite pass can push the two key frames.
- **Two hands vs one pad:** the owner held one pad in the starters; the trainers hold two. The male's neck crack works with
  both hanging; the female's slap becomes pad against pad.
- **Camera accuracy is not affected and not claimed:** these animations play outside the round; nothing here touches
  tracking or scoring.

## 5. Order of work and the owner's decisions

1. **Owner approves:** the route (Seedance 2.5, words + stills, no videos as input), the **350-credit ceiling** for this
   job, the fail variants (one shared FAIL clip per trainer serving both FAIL and FAIL_CAMERA, or separate FAIL_CAMERA
   clips at +84 a take), the trigger rules and thresholds (5 s / 30 s / 6 calls / 0.40 accuracy; FAIL_CAMERA on the 3rd
   fail in a row or 1 in 5, once a session; STARTER once a session), and whether the crack makes a thud.
2. Female READY-2 keyed (it waits on the owner's female pick in the Thai-pad plan; the female starter and fail need it).
3. PADS_DOWN stills, both trainers (6 credits); owner picks.
4. FAIL male 480p draft (18) to test the walk-off and the release; then the 720p clip.
5. The other three clips; `check_endposes.py` on the starters (last frame vs READY); cut, key, palette, Aseprite pass.
6. Page code: the effects, skip layer, triggers, reduced-motion path; extend `verify-result.mjs` (the `padwork_result`
   message must be identical with and without the animation) and add a check that a fail animation never scrolls the page
   at 360x640.
7. Credit ledger kept in this file, like `THAI-PAD-HOLDERS.md`.
