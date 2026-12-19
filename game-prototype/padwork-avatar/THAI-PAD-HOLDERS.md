# Thai-pad holder art: plan and quote (2026-12-19, nothing generated)

The owner sent four photos of a coach holding Thai pads (curved kick pads) and wrote: "needs kicks and knees. Sorry forgot
knees", then confirmed knees for Kickboxing, Muay Thai and MMA. Today the trainer's arms do not hold a kick pad in those
three disciplines: the mitt holder strips stand in and the page draws a navy pad that floats (`DISCIPLINES.md`, part D).
This file says which holder states the trainers need, what each pose is, how to make them with the Higgsfield recipe
already used for the mitt strips (`assets/higgsfield/HIGGSFIELD-WORKFLOW.md`), and what it costs. **No credits are spent
until the owner approves a version and a ceiling.**

The photos are pose and pad-handling reference only. The trainers stay the app's own pixel-art pad holders (male and
female, black and gold outfit, `assets/padwork-poses/`). The photos are never uploaded to a generator: they show real
people, and the prompts below describe the pose in words instead.

## The reference photos

| Photo (owner upload) | What it shows | Used for |
|---|---|---|
| `86dbec89-image.jpg` | Coach in a soft guard stance, both black Thai pads held together upright in front of the chest, tops at the chin, hands in the straps, elbows bent and close | READY |
| `6bd5345b-image.jpg` | Low-kick hold: the holder turns the near knee out and lifts it a little, one pad held upright along the outside of that thigh (top at the hip, bottom at the knee), the other pad held low at the far side | LOW |
| `99c97499-image.jpg` | Knee hold: one pad held flat and horizontal across the belly with the forearm on top, pad face down and forward; the other pad upright at the hip as a brace; the attacker's knee rises into the flat pad | KNEE |
| `6fba2014-image.jpg` | Body/high kick hold: a big curved pad held upright at the ribs and up to the head on the kicked side, the other arm tight behind it, chin tucked, leaning into the kick | BODY and HIGH |

## The pad itself

Red curved Thai pads with black forearm straps and a thin gold trim: the same red as the mitts. Red keeps three things
working that the mitt pipeline relies on: the tool finds the pad by its red mass (`moved_side`, orientation QA), the
shared palette already holds the reds, and red reads against the black outfit. **Not black** (it merges into the hoodie
and the pants, the first round's keying failure) and **not green** (it is keyed out with the #00FF00 background). Size:
about forearm length and a bit more, roughly 0.33 of the trainer's height, curved toward the trainer.

## Holder states (per trainer: male and female)

Front view, as the mitt strips. "Screen-left pad" is the pad that moves; the game mirrors the strip for the other side,
the same rule as `centerL`/`upperL` (one clip covers both sides).

| State | Pose (stance, arms, pads, head) | Photo | Sides | Clips |
|---|---|---|---|---|
| **READY** (idle loop) | Soft guard stance, feet shoulder width, knees soft. Both pads upright and together in front of the chest, tops at the chin, hands in the straps, elbows bent and tucked. Eyes over the pads. A small breathing bob. | 86dbec89 | Centre | 1 (start = end = READY still, seamless loop) |
| **LOW** (low / calf kick) | Screen-left knee turns out and lifts a little, heel off the floor, weight on the other leg. The screen-left pad held upright along the outside of that thigh, top at the hip, bottom at the knee, forearm behind it. The other pad held low at the far hip. Head turned down toward the pad, chin tucked. | 6bd5345b | Mirrored | 1 |
| **BODY** (body kick, switch kick, body shot) | Wide stance, slight lean toward the screen-left. Both pads stacked upright on the screen-left side at rib height (top at the armpit, bottom at the hip), the inner arm braced behind them, elbow tight to the ribs. Chin tucked, head turned slightly away. | 6fba2014 | Mirrored | 1 |
| **HIGH** (high kick, hook kick, question mark kick) | As BODY but both pads raised to the side of the head: top above the head, bottom at the shoulder, both elbows up, head tucked behind the inner pad. | 6fba2014 | Mirrored | 1 |
| **TEEP** (lead and rear teep) | One foot steps back to brace. Both pads stacked flat together, faces forward, held over the belly by the straps, elbows bent, slight forward lean. | 99c97499 (body-height hold) | Centre | 1 |
| **KNEE** (lead and rear knee; flying knee in Muay Thai) | One pad held flat and horizontal across the belly, face down and slightly forward, forearm on top of it; the other pad upright at the hip under it as a brace. Head down, eyes on the pad. | 99c97499 | Centre (one clip for lead and rear) | 1 |

**Per trainer: 6 unique clips. Both trainers: 12 clips.** LOW, BODY and HIGH are one clip each, mirrored for the other
leg; READY, TEEP and KNEE are centred and serve both sides as they are. (Mirroring flips the female trainer's ponytail to
the other shoulder; the mitt strips already live with that.)

### Every strike of the kick disciplines, mapped to a Thai-pad state

In Kickboxing, Muay Thai and MMA the trainer holds Thai pads for the whole round; Boxing keeps the mitt set unchanged.

| Strike | State | How it looks |
|---|---|---|
| Low / calf kick | LOW (mirrored per side) | Good: the photo's hold |
| Body kick, switch kick | BODY (mirrored) | Good |
| High kick, hook kick, question mark kick | HIGH (mirrored; far side for the hook and question mark kick, as today) | Good |
| Teep | TEEP | Good |
| Knee | KNEE | Good: the photo's hold |
| Flying knee (Muay Thai) | KNEE | Fair: the pad sits at belly height, the strike lands a little higher (option 3 adds a chest-high hold) |
| Jab, cross, superman punch | READY (the pair of pads in front of the chest is the target) | Good: Thai-pad holders take straight punches on the paired pads |
| Hooks, lead and rear elbow, spinning backfist, spinning back elbow | HIGH (mirrored) | Good: elbows are caught on a Thai pad at the side of the head |
| Body shot | BODY (mirrored) | Good |
| Uppercuts | KNEE | Fair: a flat pad, but at belly height, not under the chin (option 3 adds a chin-height hold) |

**Can elbows, spins and the superman punch keep the existing mitt poses?** Not once the Thai-pad READY exists: the
trainer would hold Thai pads, switch to red mitts for one cue and back, a hard prop swap at 8 fps that looks like a
glitch. The table above covers them with Thai-pad states instead, and the elbows look right on HIGH. Until any Thai-pad
art is approved, the current mitt stand-ins stay as they are (elbows and spins on the hook mitt: good; superman on the
face mitt: good).

## Production recipe (the round-1 to round-3 workflow, adapted to Thai pads)

**Step 1, stills first (new approved poses are needed).** The approved poses in `assets/padwork-poses/` all hold mitts,
and the clip model must start and end on approved art, so each Thai-pad state needs an approved still per trainer
before any clip. Make them cheaply as image edits of the approved neutral pose:

- Model `nano_banana_3` (what `auto` picks for pixel-art illustration), 2k, 9:16, **4 variants per call** (one call per
  pose and trainer), `medias: [{ value: <uploaded <trainer>-neutral.webp>, role: 'image_references' }]`. The upload is free.
- Prompt: "Edit this exact pixel-art character: keep the same face, hair, outfit, colours, proportions and pixel size.
  Replace the red focus mitts with a pair of red curved Thai kick pads with black forearm straps and a thin gold trim.
  <pose sentence from the table above>. Full body, front view, centred, feet on the same baseline as the original. Flat
  pure bright green (#00FF00) background, no shadow, no floor, no text, no extra characters."
- Key each chosen variant to a 380x560 transparent WebP like the approved poses (`tools/video_to_sprites.py` chroma key
  + despill on one frame), save as `assets/padwork-poses/<trainer>-thai-<state>.webp`.
- **Owner approval, cheap:** one contact sheet per trainer (6 poses x 4 variants) published as a private page; the owner
  picks one per pose or asks for another round of variants (3 credits per pose). Nothing moves to clips before the picks.

**Step 2, one test clip.** Male BODY: start image = approved male READY still on flat #00FF00 at 1080x1920, end image =
approved male BODY still. Check it with `tools/check_endposes.py` before anything else is submitted (round 3 did the
same).

**Step 3, the rest.** Same settings for every clip:

- `generate_video`, model **`seedance_2_5`** (pin it: the mitt strips were made on Seedance 2.5; `auto` now resolves to
  Seedance 2.6 at the same price, so use 2.6 only after a side-by-side test), `mode: 'omni_reference'`,
  `duration: 4`, `resolution: '720p'`, `aspect_ratio: '9:16'`, `generate_audio: false`,
  `medias: [{ value: <READY still>, role: 'start_image' }, { value: <target still>, role: 'end_image' }]`; READY loop uses the READY still as both.
- Prompt: the workflow's style line ("Pixel art video game character sprite on a flat pure bright green (#00FF00)
  background, full body, front view, Thai pad holder. <motion>. Natural quick arm motion ... LOCKED camera: no zoom, no
  pan, no shake. Keep the crisp hard-edged pixel-art look with flat shading, same outfit, same colors and same
  proportions throughout. The background stays perfectly flat pure green ... No motion blur, no glow, no text, no extra
  characters.") with the motion sentence "quickly brings the Thai pads from the ready guard to <pose> and holds
  completely still until the end; he reaches the final pose within the first two seconds". "The body stays planted and
  the feet do not move" stays in every prompt except LOW, where it becomes "the screen-left knee turns out and lifts a
  little; the other foot stays planted".
- `tools/build_trainer_set.py --every 6 --idle-every 3 --forward-only`: chroma key + despill, one shared crop box,
  168/448 px cell, `moved_side` auto-mirror (the moving pad ends on screen left), re-centre on the body axis, ONE
  palette built from the approved Thai-pad stills, no dithering. Thai pads stick out further than mitts: check that
  HIGH and LOW are not sliced by the shared box (`shared_box_px`), widen the cell if they are.
- `tools/check_endposes.py` (approved still vs the clip's last frame), `tools/measure_points.py` (pad centre for the
  hit point, then update `PADS` dx/dy in `tools/discipline.py`).
- Aseprite pass: fix the copper-for-gold palette entry once (shared palette), clean wobble frames, keep both pads the
  same size in every frame.
- Wire: add the states to `TMSprites` `SET.n` / `pts`, point the kick disciplines' `hold` at them (READY replaces the
  mitt idle only in Kickboxing, Muay Thai and MMA), stop drawing the floating navy pad over a held Thai pad (keep the
  gold hit flash), extend `verify-sprites.mjs` and `verify-kicks.mjs`. About 35-40 KB of indexed PNG per state per trainer.
- Log every job id in the workflow doc's AI-use table (Steam disclosure).

## Quote (real numbers from the estimate tools, 2026-12-19; nothing generated)

Balance: **3,126.38 credits** (Ultra plan). Prices quoted:

- Clip: `seedance_2_5`, omni_reference, 4 s, 720p, 9:16, no audio = **28 credits** (4 clips quoted together = 112).
  `auto` (Seedance 2.6) quoted the same 28.
- Still: `nano_banana_3`, 2k, 9:16, **4 variants = 3 credits** (one variant at 1k = 0.5). Seedream 5.5 (the `auto` pick
  for "characters") = 1 credit an image.

| Option | Stills (calls x 4 variants) | Clips | Credits, 1 take | Credits, 2 takes |
|---|---|---|---|---|
| 1. Minimal test: all 6 male stills + male READY loop + male BODY hold | 6 x 3 = 18 | 2 x 28 = 56 | 74 | 130 |
| 2. Kicks + knee, both trainers: READY, LOW, BODY, HIGH, TEEP, KNEE | 12 x 3 = 36 | 12 x 28 = 336 | 372 | 708 |
| 3. Everything: option 2 + Thai-pad uppercut (pad flat under the chin), elbow (pad angled at the temple), flying knee (pad at the chest), both trainers | 18 x 3 = 54 | 18 x 28 = 504 | 558 | 1,062 |

A second round of still variants costs 3 credits per pose. Option 1 is the first step of option 2, not extra money.

**Recommended: option 2, done in the order of option 1.** Rounds 1-3 needed about 1.1 takes a clip once the background
was right, so expect about 400 credits; **ceiling 520 credits** (option 2 at one take, a second variant round for every
still, and 30% clip retakes: 36 + 36 + 336 + 112). Balance after the ceiling: about 2,600.

Order of work: (1) 6 male stills, contact sheet, owner picks; (2) female stills the same way; (3) one male BODY test
clip, checked; (4) the other 11 clips; (5) pipeline, Aseprite, wiring, checks; (6) only then decide option 3's extras.

## What the owner approves before anything is generated

1. The version (recommended: option 2) and the credit ceiling (recommended: 520).
2. Start with the stills (about 18 credits for the male set), and the red Thai pads with black straps and gold trim.
3. Pinning Seedance 2.5 (matches the mitt strips) rather than the new default 2.6.
