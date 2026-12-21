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

## Part 2: new holder stills (male); the owner approved OVERHAND-3, BODY-R3 and SWING-R2 (Part 3)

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
all the stills share the reference image's scale, head-to-feet 1,426-1,510 px). **Part 2: 12.75 credits** (5 calls, 17
variants charged, 3 refunded). The three approved ones are in `assets/padwork-poses/` as `male-box-overhand.webp`,
`male-box-body.webp` and `male-box-swing.webp`.

## Prices quoted before Part 3

| Item | Clip | Credits (male) |
|---|---|---|
| OVERHAND HOLD loop (neutral -> hold, 4 s, Seedance, start = neutral, end = the picked still) | 1 | 28 |
| BODY HOOK HOLD loop, 4 s | 1 | 28 |
| HOOK SWING clip (neutral -> swing apex -> back to neutral, 5 s, start and end = neutral) | 1 | 35 |
| **Male total, one take** | | **91** (182 with one retake each) |
| Female: 3 still calls (9, up to 18 with retries) + the same 3 clips (91) | | about 100-110 |

## Part 3: the holds and the swing (male), wired (2026-12-21)

The owner: "make the overhand, body hook and swing clips" (picks approved; male first, female after the male is OK).
Seedance 2.5 `omni_reference`, 720p, 9:16, no audio; prompts in words only, the striker never shown.

| Clip | Start / end image | Job | Credits | Verdict |
|---|---|---|---|---|
| OVERHAND hold loop, 4 s | OVERHAND-3 keyed, on green (`1aad7905`) both ends | `4ed76eb2-dda7-4574-84a1-c68062df5792` | 28 | **good**: braced, two mitts, raised mitt at ear height; seam 0.017, mitt drift p90 0.6% of the figure height, no edge contact, one blob, not mirrored |
| BODY HOOK hold loop, 4 s | BODY-R3 keyed, on green (`12cccb4b`) both ends | `be0d8c8e-361d-48f2-a325-602126e0e769` | 28 | **good**: knees bent, low mitt at the belt, other mitt by the cheek; seam 0.020, drift 0.5%, no edge contact, not mirrored. The absorbing push the prompt asked for is barely visible (the hold looks still) |
| HOOK SWING, 5 s | neutral (`3636a145`) both ends, SWING-R2 (`09492027`) as image reference | `0131ce38-35a3-4cd7-bed0-993708a3455e` | 35 | **usable; replaced by the arc take in Part 4**: guard, the arm swings out wide to screen left (1.3-2.2 s), then the mitt is in front of the camera, big, face-on with its strap showing (2.3-3.8 s), back to the guard by 4.3 s. Weak: the mitt arrives in one frame (a snap rather than a visible arc into the camera) and then stays frozen for 1.5 s; at the apex it hides his head and chest |
| HOOK SWING retake | neutral both ends, words only | `c59edbd8-58af-4653-8624-8e4771ff5be5` | 35 | **rejected**: a smoother, shorter apex (0.6 s), but the thing at the camera is a **boxing glove** (thumb and cuff), much larger than the frame, and he turns side-on |

**Part 3: 126 credits** (3 clips + 1 retake). Checks on every clip as for the Thai hold loops (`holds/tools/review.py` in
the scratch folder: seam, mitt drift, mitt area, edge contact, extra blobs, mirror against the start still, 4-frame sheet).

**Pipeline** (`tools/boxing_holds.py`, run by `tools/discipline.py` after `tools/intro_fail.py`):
- Keyed with `video_to_sprites.py --height 448 --every 3 --fps 8 --colors 32` (the swing with `--no-align`) into
  `assets/higgsfield-box/male/<state>/red/` (sources in `assets/higgsfield-box/src/`).
- Fitted with the Thai clips' fit to the approved still (holds, IoU 0.956 / 0.952) or to the neutral still (swing,
  0.864), so they share the Boxing scale and foot line; colours matched to the idle strip (`match_idle`).
- The swing's cells are 72 cell px wider on each side and 72 px taller on top (the arm and the mitt leave the still's
  box), and keep frames 4-36 (0.5-4.5 s; a 41-frame row of the wider cells is over WebP's 16,383 px limit).
- Measured: the overhand mitt at (0.688, 0.132) of the still box, the body hook mitt at (0.407, 0.481); the swing's
  apex is the first frame with the mitt at 80% or more of its largest size (frame 14 of the kept frames, 1.75 s),
  arriving from screen left.
- `dist/moves/box/male-overhand.webp`, `male-body.webp` (33 frames each), `male-swing.webp` (33 frames, wide cells).

**Page** (the TM-BOXHOLD module; Boxing round, male trainer only, no line of the page edited):
- **OVERHAND** (rear hand; pad `right`/`left` as the hooks) and **LEAD BODY HOOK** (lead hand; pad `low`) are new pad
  cues, called only from four extra Boxing Combo sequences that are added at START for the male trainer and removed for
  the female one (Jab → Overhand, Jab → Cross → Overhand, Lead body hook → Cross, Jab → Lead body hook → Lead hook). The
  ten existing sequences, `calls` (the plain pad drill) and the female deck are unchanged.
- While the cue is up (and the hit flash after it) the hold loop plays (a 140 ms fade from the idle strip), mirrored about
  the body axis when the punch lands on the other side (southpaw). The touch target sits on the hold's mitt.
- **Scoring:** a tap on the lit mitt in time = 100 + the streak bonus, as every pad cue. Camera rounds use the same
  reach-to-mitt rule as the other pads, aimed at the hold's mitt; **not measured** for an overhand or a body hook.
- **The swing** is the art of the existing `duck` and `cover` entries: its apex lands on the entry's contact time, from
  screen left for `duck` and `cover` left, mirrored for `cover` right. DEF timing, `DEF_POINTS` (duck 100, cover 100),
  counters (LEAD UPPERCUT, HOOK), the touch buttons, the camera checks and the result fields are unchanged. The slips
  and the jab-cross block keep their old art.
- Fallbacks: a strip not loaded yet draws the old red-mitt strips / defence art; reduced motion holds the first frame of a
  hold and does not play the swing. The three strips (about 1 MB) are requested only in a male Boxing round.
- `node verify-boxholds.mjs`: the deck per trainer and discipline, both cues in both stances (hold, side, mirror, the
  target on the mitt, a tap scores), the swing on duck / cover left / cover right (apex on the contact, +100, counters),
  reduced motion, one valid `padwork_result`.

**Weak, for the owner's eye:** the swing's snap into the camera and its frozen apex (only about 0.45 s of the apex is shown
before the next cue, then the trainer cuts back to the idle strip); the body hold barely moves.

**Female set (not started):** the 3 stills (one call each, 3 credits, up to 6 with a retry: about 9-18) and the 3 clips
(28 + 28 + 35 = 91 for one take, up to 182 with one retake each): about **100-110 credits** for one take.

**Credits for this ledger: 278.75** (Part 1 male clips 70, Part 1b female clips 70, Part 2 stills 12.75, Part 3 clips 126).

## Part 4: the female holds and swing, and the male "real arc" swing (2026-12-21), wired

The owner, on the male set: "Keep it for now, make female version", then "one more try for a real arc at 35 credits? Do
it." Same pipeline as Part 3.

**Female stills** (`nano_banana_3`, one 4-variant call each, her green neutral still `04f38d91` as the reference, 9
credits, no retry; sheet `boxing-female-stills-sheet.png` in the scratch folder):

| Pose | Calls (4 variants) | Pick / alternate |
|---|---|---|
| OVERHAND HOLD | `32014643`, `85a4da28`, `a90d0e72`, `47aeb336` | **OVERHAND-3** (raised mitt at the ear on screen right, low mitt at the waist, both clearly mitts) / OVERHAND-1 |
| BODY HOOK HOLD | `1aba50ca`, `2070d804`, `ffd69bba`, `a51f9393` | **BODY-3** (knees bent, low mitt at the waistband on screen left, other mitt by the cheek) / BODY-1. Her low mitt sits a little higher than the male's (waistband rather than belt buckle) |
| HOOK SWING | `420054d1`, `4a875958`, `eaf699d9`, `9e32fb44` | **SWING-3** (mitt big and face-on at head height on screen left, as the male) / SWING-2 |

Keyed with `key_still.py --trainer female --ref OVERHAND-3=...`; in `assets/padwork-poses/female-box-*.webp`.

**Clips** (Seedance 2.5, 720p):

| Clip | Job | Credits | Verdict |
|---|---|---|---|
| female OVERHAND hold, 4 s | `011c237f-b59b-4eea-b046-78088edba15c` | 28 | **good**, with one fix: around 3.5 s a red shape flies in at the top right for one keyed frame; frame 28 is replaced by frame 27 (`hold`) and the keying box is fixed (`--crop 190,290,530,1000`) so the shape does not shrink the sprite. Seam 0.022, drift 0.5% |
| female BODY HOOK hold, 4 s | `8e0f91d2-5d73-427e-9a5c-e295b6e5b377` | 28 | **rejected**: drifts out of the pose (the low mitt drops to the hip, seam 0.100, drift 5.9%) |
| female BODY HOOK hold, retake | `adfe5560-c679-48b5-ad52-a39b98e84319` | 28 | **good**: still, seam 0.021, drift 0.2% |
| female HOOK SWING, 5 s | `4c1e7826-7d01-448e-9b1f-ec98fbb6e847` | 35 | **usable, used** (no retake: no glove, no third mitt, she stays facing the athlete): a real arc, the mitt goes out wide to screen left and sweeps across in front of her face at head height (2.1-2.3 s), back to the guard, then a **second** swing (2.9-3.9 s) before the guard. The page plays the first swing; the second one only shows if no cue follows. It never comes big at the camera |
| male HOOK SWING, "real arc", 4 s | `1166160a-3bfc-444b-9c81-bbf2683edd52` | 28 | **better than take 1, swapped in**: one smooth arc over about 1.5 s, the mitt visible on every frame (strap showing), out to screen left at head height, across in front of his face (apex 2.25 s), back into the guard by about 3.3 s; no freeze, no glove, two mitts, facing the athlete. It sweeps across rather than at the camera, so the mitt stays its normal size |

**Credits: female 128** (stills 9, clips 119 with the body retake), **male arc try 28** (approved at 35; a 4 s clip
costs 28). Balance after: 245.03.

**Page changes:**
- `tools/boxing_holds.py` builds and wires both trainers. The four extra sequences and the swing art now apply to the female
  trainer too; a trainer's strips are requested only in a Boxing round with that trainer on screen.
- The swing's apex is now found as the frame where the mitt, after swinging out wide, crosses the body axis at head
  height (male frame 18 = 2.25 s; female 14 of the kept frames = 1.75 s, 2.25 s in the clip). `back` is the first frame
  after the apex with the mitts in the guard again (male 27, female 29).
- After a duck or cover the swing now plays on toward the guard instead of cutting to the idle strip, until the next cue
  takes over. In a round the counter cue usually starts within about half a second, so most of the return is not seen.
- `verify-boxholds.mjs` checks both trainers (deck, holds in both stances, target, scoring, the swing on duck / cover
  left / cover right, the hand-over to the counter, reduced motion, the result message); `verify-kicks.mjs` allows the
  two extra punches in the Boxing round for either trainer.

**Credits for this ledger: 434.75** (Parts 1-3: 278.75; Part 4: female 128, male arc 28).

## How the new cues fit the page (the proposal Part 3 followed)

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
