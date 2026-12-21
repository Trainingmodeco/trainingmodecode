# Boxing art: red-mitt trainer clips and new holder stills (ledger)

The owner (2026-12-21, voice): Boxing still played the old still-based STARTER while the kick disciplines played the new
clips. "Let's do option 2" = **Boxing-specific clips made from the Boxing neutral still with the red mitts** (not a recolour
of the Thai-pad clips). "And let's add the avatar throwing hooks strike animation with the pads for the user to block or
duck under. We start with male and if all is well do female. Overhand hold and body hooks holds with the pads."

Male first; the owner accepted the male set and asked for the female one (2026-12-21: "yes make the female Boxing starter
and fail"), Part 1b. The hold and swing stills (Part 2) are still waiting for the owner's pick: no hold or swing clips.
Nothing here measures or claims camera accuracy: it has not been measured on real phones.

## Part 1: Boxing STARTER and FAIL clips (male), wired

**Start image** (our own art only): `assets/padwork-poses/male-neutral.webp` composited on flat #00FF00 at 720x1280,
scale 1.3, the same placement as the kick clips' start images (feet at y = 1011). Two mitts, no third. Media
`3636a145-1ff8-47a5-bea0-d7b9e6c6f371`.

**Motion reference**: the owner's trimmed phone videos, already uploaded on 2026-12-20 for the kick clips (the owner
allowed them as motion reference for these animations): male starter `7073b83f-4fc4-44c1-b7c2-c6006cdc0893`, fail
`6cab7aca-5bcb-4fd8-8b5b-427c26b649e6`. Nothing new of the real person was uploaded, and no frame of the person is in the
repository.

**Settings**: Seedance 2.5 (`seedance_2_5`), `omni_reference`, 720p, 9:16, 5 s, no audio. Prompt: the kick clips' prompt
with "boxing coach ... two red boxing focus mitts" (and "exactly two mitts, one on each hand, never a third" for the
STARTER). STARTER: first and last frame = the neutral still. FAIL: first frame = the neutral still.

| Clip | Job | Credits | Verdict |
|---|---|---|---|
| STARTER | `c637c1fe-6797-4d07-b557-6de23da9e9ed` | 35 | **good**: lowers both mitts to the sides, neck tilts both ways (1.0-1.75 s), a shoulder bounce, mitts back up into the guard by about 4 s and holds; two mitts throughout; ends on the neutral pose |
| FAIL | `88bce48e-89b2-4a82-a2ec-b431b3c2e03b` | 35 | **usable**: folds the arms and works a mitt off (0.5-1.7 s), winds up overhead, throws it up and out to screen left (2.25-2.5 s), waves, turns and walks out right (gone by 5.0 s). Flaw: the two mitts merge while he unstraps, and after the throw both hands are bare (the second mitt is never seen again). At sprite size it reads as "takes the mitts off and throws one" |

No retake was made. **Part 1: 70 credits.**

**Pipeline** (as the kick clips, INTRO-FAIL-ANIMATIONS.md section 7):
- `video_to_sprites.py --height 448 --every 3 --fps 8 --colors 32 --no-align` into
  `assets/higgsfield-intro/male/boxing-starter/red/` and `.../boxing-fail/red/` (sources in `assets/higgsfield-intro/src/`).
- `tools/intro_fail.py` (`CLIPS['male']['boxing-*']`) fits each to the neutral still (the Boxing round draws the trainer in
  the neutral still's box): IoU 0.864-0.865. Lower than the kick clips' 0.95 because the still's purple rim outline is
  not in the keyed clip; feet, head and mitts line up (`fit-check.png` in the scratch folder).
- **FAIL_CAMERA** is spliced from the FAIL clip like the female kick one: frames 18-20 (the mitt swung out and released to
  the left) are cut, and at frame 17 (mitt held overhead) the page's mitt sprite (`dist/moves/intro/male-mitt.webp`, the
  screen-right mitt cut from the neutral still) flies at the glass: crack, facets, sheen, gloss, flash, shake and thud as
  in the kick disciplines. Before, Boxing never broke the glass because cutting a mitt out of the still left a hole; with
  its own clip the hole never shows (only the cut-out mitt is used).
- Files in `dist/moves/intro/`: `male-boxing-starter.webp` (41 frames), `male-boxing-fail.webp` (41),
  `male-boxing-fail-camera.webp` (38), `male-mitt.webp`.

**Page** (TM-INTRO module in `tools/intro_fail.py`): `clipName()` picks `<an>` in the kick disciplines and `boxing-<an>`
in Boxing. Both Boxing trainers play the STARTER, FAIL and FAIL_CAMERA clips; the STARTER preloads with the page in Boxing too.
The still versions stay as the fallback (a clip not loaded yet, reduced motion), and the still
fallback in Boxing never throws a mitt (its still keeps both mitts), so a Boxing FAIL_CAMERA whose clip has not loaded
plays the plain still FAIL. Triggers, the result message, skip and reduced motion are unchanged.

**Checks**: `node verify-intro.mjs` (for both trainers in Boxing: the STARTER clip, FAIL_CAMERA with the crack and thud,
the plain FAIL clip after it, the glass in front of the trainer; Boxing reduced motion) and `node verify-kicks.mjs`: both
PASS.

**Palette pass (2026-12-21)**: the clips came out a little darker and less saturated than the round's idle strip they hand
over to. `match_idle()` in `tools/intro_fail.py` now matches each Boxing clip's first frame (the neutral pose) to the
idle strip's first frame, channel by channel (histogram match), and applies those three curves to every frame. The
hand-over to the idle strip no longer pops in colour (`palette-and-frames-check.png` in the scratch folder). The purple
rim outline of the approved still is still missing from the clips (the idle strip has it only faintly).

## Part 1b: female Boxing STARTER and FAIL (2026-12-21), wired

Same recipe: her neutral still on flat #00FF00 (scale 1.3, feet at y = 1011, media `04f38d91-4082-48dc-baec-b65a8892c15a`),
the owner's female-starter video (`0e426c23-2189-4487-b497-c27f84f2653c`, uploaded 2026-12-20) for the STARTER and the
fail video (`6cab7aca-…`) for the FAIL. The FAIL prompt asked, after the male's merged mitts, for two separate mitts that
both stay visible, one thrown, the other kept on her hand through the walk-off.

| Clip | Job | Credits | Verdict |
|---|---|---|---|
| STARTER | `200bdaa7-f461-4773-8aeb-381402a0e3e5` | 35 | **good**: small hops with the ponytail swinging (0-1.2 s), mitts out and slapped together in front of the chest about four times (1.4-3.2 s), back into the guard and holds; two mitts throughout. She keeps the mitts up while hopping (does not lower them) |
| FAIL | `3682230b-a433-45f7-8c4b-3eb32aa938ea` | 35 | **good**: works the right mitt off (the mitts touch for about 0.4 s but come apart again), raises it overhead and throws it up and out to the left (about 2.0 s), waves, turns and walks out right **still wearing the other mitt**. The thrown mitt falls back into the frame at 2.4-2.6 s (frames 19-20); the page clears it there (`solo`) |

No retake. **Part 1b: 70 credits.**

- Keyed like the male (`--crop 0,0,720,1000` for the FAIL: one frame had a stray blob at the bottom edge that would have
  stretched the keying box to the full frame and halved the sprite resolution).
- Fit to her neutral still: IoU 0.836-0.837 (the purple rim again); palette pass as above.
- **FAIL_CAMERA**: her whole FAIL clip, with the mitt cleared from frames 16-20 (it flies up and falls back there); the
  page's red mitt (`female-mitt.webp`, the screen-right mitt of her neutral still) launches from where the mitt is held
  overhead in frame 15 (2.0 s) and hits the glass. Her raised arm carries on into the wave, so there is no cut in the
  motion.
- Files: `dist/moves/intro/female-boxing-starter.webp`, `female-boxing-fail.webp`, `female-boxing-fail-camera.webp` (41
  frames each), `female-mitt.webp`; sources `assets/higgsfield-intro/src/female-boxing-*.mp4`, keyed strips in
  `assets/higgsfield-intro/female/boxing-*/red/`.

## Part 2: new holder stills (male), not wired, waiting for the owner

`nano_banana_3`, 2k, 9:16, 4 variants a call (0.75 credit a variant), reference image = the green neutral start image
(style and pose only). Pose words are our own description of how a holder holds focus mitts; the owner's two reference
screenshots (third-party photos) were looked at but **not uploaded** anywhere.

| Pose | Call(s) | Result | Pick / alternate |
|---|---|---|---|
| OVERHAND HOLD: slightly side-on, one mitt raised beside the head at ear height, face tilted in and down; other mitt low | `523cb77a`, `75a16165`, `df668689`, `5de616ef` | 4 good | **OVERHAND-3** (both clearly mitts, the raised mitt's face angled in) / OVERHAND-1 (its low mitt looks a little like a glove) |
| BODY HOOK HOLD: one mitt low and forward at belt height, turned about 45 degrees, other hand by the face | call 1: `525926e6`, `49d642a6`, `45513151` (1 blocked by the safety filter, refunded); retry: `9fa9cb1f`, `3667187e`, `204f4dbc`, `4284aaeb` | call 1 held the mitt at the belly (too high); the retry has it at the belt | **BODY-R3** (knees bent, mitt at the belt buckle, face angled toward the body shot) / BODY-R1 |
| HOOK SWING (the trainer attacks): apex of a mitt swung in a hook at head height toward the viewer | call 1: `c5a8a831`, `8e6b0579` (2 blocked or failed, refunded); retry (worded as a defence drill): `349d0e72`, `09492027`, `0153e440`, `5b21fe35` | SWING-1 has a glove on the other hand; R3/R4 swing out to screen right, R4 is cut by the frame | **SWING-R2** (torso turned, the mitt big and face-on at head height) / SWING-R1 |

Side check for an orthodox athlete: the overhand right lands on the trainer's left = screen right (OVERHAND-3 has the mitt
there); the lead (left) hook to the body lands on the trainer's right = screen left (BODY-R3). The page mirrors a strip for
the other side, as it does for `centerR` / `upperR`.

Keyed with `tools/key_still.py --trainer male --ref OVERHAND-1=...` (OVERHAND-1 stands upright with nothing above the head;
all the stills share the reference image's scale, head-to-feet 1,426-1,510 px), into the scratch folder only. **Part 2:
12.75 credits** (5 calls, 17 variants charged, 3 refunded).

## Next steps and prices (not started: the owner approves the stills first)

| Item | Clip | Credits (male) |
|---|---|---|
| OVERHAND HOLD loop (neutral -> hold, 4 s, Seedance, start = neutral, end = the picked still) | 1 | 28 |
| BODY HOOK HOLD loop, 4 s | 1 | 28 |
| HOOK SWING clip (neutral -> swing apex -> back to neutral, 5 s, start and end = neutral) | 1 | 35 |
| **Male total, one take** | | **91** (182 with one retake each) |
| Female: 3 still calls (9, up to 18 with retries) + the same 3 clips (91) | | about 100-110 |

**Credits so far for this ledger: 152.75** (Part 1 male clips 70, Part 1b female clips 70, Part 2 stills 12.75).

## How the new cues would fit the page (proposal, no code yet)

- **Overhand (pad cue)**: the app's Boxing list already has Overhand, but the page has no pose or cue for it, so it is never
  called (DISCIPLINES.md). With the OVERHAND HOLD strip: a new pad cue "OVERHAND" (rear hand; screen right for orthodox,
  mirrored for southpaw), hit point = the raised mitt measured by `measure_points.py`, scored like the hook cues (a tap on
  the lit mitt in time = 100 + streak; in camera rounds the same reach-to-mitt rule as the hooks). Added to a few of the ten
  Boxing Combo sequences (e.g. Jab -> Overhand, Jab -> Cross -> Overhand) and to the Boxing cue list in DISCIPLINES.md.
- **Body hook (pad cue)**: today there is one "rear body shot" cue on the `low` strip (mitt at the belly). The BODY HOOK
  HOLD strip gives a "LEAD BODY HOOK" (and, mirrored, a rear one) at belt height, scored on the low mitt's point. Camera:
  a body hook ends below the shoulders, near the hip line; whether the camera can tell it from a missed straight is
  **not measured**, so start it as touch-scored (and camera-scored only through the existing "low" reach rule, flagged
  untested).
- **Hook swing (the trainer attacks)**: the page already has the two answers in its Boxing defence deck: `duck` ("DUCK THE
  HOOK", 100 points, counter LEAD UPPERCUT) and `cover` left/right ("COVER LEFT/RIGHT" = shell up on that side, 100 points,
  counter HOOK). Today those cues play the trainer's existing attack art. The HOOK SWING clip would replace that art for
  `duck` and `cover` only: same `DEF` entries, same contact times (re-timed to the clip's apex, about 1.17-1.21 s), same
  `DEF_POINTS`, same counters, the same result fields (DUCKS / BLOCKS, COVERS). Touch: the DUCK and COVER buttons as now.
  Camera: the existing head-drop (duck) and guard-up (cover) checks, unchanged; no new camera claim. The owner's "block"
  maps to `cover` (the shell against a hook); the page's `block` entry stays the jab-cross shell.
- No new spoken lines (a tone and the text cue, as all Pad Work calls; the coach voice rule needs recorded clips first).
