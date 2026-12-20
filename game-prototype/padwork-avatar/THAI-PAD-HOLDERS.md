# Thai-pad holder art: plan, quote and progress (plan 2026-12-19; work started 2026-12-20)

The owner sent four photos of a coach holding Thai pads (curved kick pads) and wrote: "needs kicks and knees. Sorry forgot
knees", then confirmed knees for Kickboxing, Muay Thai and MMA. Today the trainer's arms do not hold a kick pad in those
three disciplines: the mitt holder strips stand in and the page draws a navy pad that floats (`DISCIPLINES.md`, part D).
This file says which holder states the trainers need, what each pose is, how to make them with the Higgsfield recipe
already used for the mitt strips (`assets/higgsfield/HIGGSFIELD-WORKFLOW.md`), and what it costs. The owner approved option 2
with a 520-credit ceiling on 2026-12-20 (see "Owner approval" and the credit ledger at the end).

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

## The pad itself (owner's choice, 2026-12-20: gold with black straps)

**Gold curved Thai pads with black forearm straps, a black handle and a thick black outline** (the owner: "thai pads
gold with black straps"; this replaces the plan's red). The prompt asks for a bright, saturated golden yellow body and
a thick black outline so the pad reads as one solid mass, clearly apart from the thin gold trim on the outfit. Size:
about forearm length and a bit more, roughly 0.33 of the trainer's height, curved toward the trainer. **Not black** (it
merges into the hoodie and the pants, the first round's keying failure) and **not green** (it is keyed out with the
#00FF00 background).

What gold changes in the pipeline (checked on the male stills, 2026-12-20):

- **Chroma key: no risk.** Gold (hue about 40-50 degrees) is far from the #00FF00 background; the green mask of every
  still is clean around the pads. Despill must not push the pad edges toward lime: check one keyed still by eye.
- **Pad finding: needs a change.** `moved_side`, the orientation QA and `measure_points.py` look for the red mass. A
  gold mask (hue 30-55, saturation and value above 0.6) catches the pads and not the skin, but it also catches the thin
  gold lines (pants stripes, shoe trim, drawstrings, the T logo). Keep only the large connected gold blobs (the stripes
  are a few pixels wide) before measuring; both tools need that switch before the clip step.
- **Palette: the shared palette needs the pad golds.** Build it from the approved Thai-pad stills (already the plan);
  watch the video's copper-for-gold shift on the pads too, not only on the stripes.

## Holder states (per trainer: male and female)

Front view, as the mitt strips. "Screen-left pad" is the pad that moves; the game mirrors the strip for the other side,
the same rule as `centerL`/`upperL` (one clip covers both sides).

| State | Pose (stance, arms, pads, head) | Photo | Sides | Clips |
|---|---|---|---|---|
| **READY** (idle loop) | Soft guard stance, feet shoulder width, knees soft. Both pads upright and together in front of the chest, tops at the chin, hands in the straps, elbows bent and tucked. Eyes over the pads. A small breathing bob. | 86dbec89 | Centre | 1 (start = end = READY still, seamless loop) |
| **LOW** (low / calf kick; lead and rear) | **v6, drawn by the owner over our own LOW-B-1 still (2026-12-20):** normal wide stance, no big lean. The kick-side (screen-left) arm reaches down and out with the forearm rotated fully outward (palm away from the leg); its pad sits right against the OUTSIDE of the thigh and knee, yellow face pointing OUTWARD toward the kick, tilted (top in toward the hip, bottom out by the knee). The other arm is bent up at the chest, its pad upright at chest/shoulder height on the same side, yellow face turned sideways toward the kick. Head turned toward the kick, looking at the low pad. The rear-leg kick is the mirror. (v1-v5 replaced; LOW-B-4, LOW-A-3 and LOW-21 kept as alternates.) | the owner's sketch | Mirrored | 1 |
| **BODY** (body kick, switch kick, body shot) | Wide stance, slight lean toward the screen-left. Both pads stacked upright on the screen-left side at rib height (top at the armpit, bottom at the hip), the inner arm braced behind them, elbow tight to the ribs. Chin tucked, head turned slightly away. | 6fba2014 | Mirrored | 1 |
| **HIGH** (high kick, hook kick, question mark kick) | As BODY but both pads raised to the side of the head: top above the head, bottom at the shoulder, both elbows up, head tucked behind the inner pad. | 6fba2014 | Mirrored | 1 |
| **TEEP** (lead and rear teep) | **Final: the approved TEEP-3** (owner: "use the old teep"). Both pads side by side, faces forward, held over the belly, elbows bent, one foot back to brace. (A stacked-shield v2 was made and not used.) | 99c97499 | Centre | 1 |
| **KNEE** (lead and rear knee; flying knee in Muay Thai) | One pad held flat and horizontal across the belly, face down and slightly forward, forearm on top of it; the other pad upright at the hip under it as a brace. Head down, eyes on the pad. | 99c97499 | Centre (one clip for lead and rear) | 1 |
| **JAB_CROSS** (jab, cross, lead and rear elbow, superman punch; added 2026-12-20) | Upright, relaxed stance. ONE pad upright and vertical close in front of the screen-left shoulder at face height, top at the eyebrows, face pointing straight at the attacker, forearm strapped behind it, elbow down. The other pad hangs upright at the other hip. | owner photo 12 | Mirrored (jab and cross) | 1 |
| **HOOK** (lead and rear hook, spinning backfist, spinning back elbow; added 2026-12-20) | ONE pad pressed against the side of the head over the ear and cheek, edge-on to us, its face turned out sideways toward the attacker's hook; forearm vertical along the side of the head, elbow down and tucked. The other pad low at the other hip. Not the HIGH kick hold: a single pad, elbow tucked, not a raised stack. | owner photos 13, 14 | Mirrored | 1 |
| **UPPERCUT** (lead and rear uppercut; added 2026-12-20, v2 after the owner's marked still) | ONE pad held HIGH: its upper end just under the nose, over the mouth and chin, sloping diagonally down to the screen-left shoulder, forearm strapped along it, elbow out; the uppercut rises into its lower edge and underside. The other pad upright at the other hip. Eyes over the pad. (v1, low and angled at the belly, was rejected by the owner.) | owner photo 14 + the owner's red line on UPPER-1 | Mirrored | 1 |

**Per trainer: 9 unique clips. Both trainers: 18 clips.** LOW, BODY, HIGH, JAB_CROSS, HOOK and UPPERCUT are one clip
each, mirrored for the other side; READY, TEEP and KNEE are centred and serve both sides as they are. (Mirroring flips the female trainer's ponytail to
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
| Jab, cross | JAB_CROSS (lead / rear by mirror) | Good: owner's photo 12 |
| Lead and rear elbow | JAB_CROSS (lead / rear by mirror) | Owner's rule: "elbow and rear elbow can be used as jab and cross holds" |
| Superman punch | JAB_CROSS | Good |
| Lead and rear hook | HOOK (mirrored) | Good: owner's photos 13 and 14 |
| Spinning backfist, spinning back elbow | HOOK (mirrored) | Good |
| Lead and rear uppercut | UPPERCUT (mirrored) | Good: owner's photo 14 |
| Body shot | BODY (mirrored) | Good |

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
  Replace the red focus mitts with a pair of Muay Thai kick pads (Thai pads): thick rectangular curved pads about as long as his forearm, the pad body bright saturated golden yellow, with two black forearm straps and a black handle on the back and a thick black outline around each pad, so the pads stand out clearly from the thin gold trim on his clothes.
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

- `generate_video`, model **`seedance_2_5`** (**pinned by the owner**, 2026-12-20: the mitt strips were made on Seedance 2.5;
  `auto` now resolves to Seedance 2.6 at the same price, so never pass `auto`), `mode: 'omni_reference'`,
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

## Owner approval (2026-12-20)

"approve option 2 with a 520 credit ceiling.. yes male. thai pads gold with black staps. pin Seedance 2.5". So:

1. **Option 2** (READY, LOW, BODY, HIGH, TEEP, KNEE for both trainers: 12 still sets, 12 clips), **hard ceiling 520
   credits** for the whole art job (stills, clips and retakes). Stop and ask before anything would pass it.
2. **Male stills first.** Pads **gold with black straps** (not red).
3. **Seedance 2.5 pinned** for every clip (`model: 'seedance_2_5'`, never `auto`).

## Progress

| Phase | What | Status |
|---|---|---|
| 1 | Male stills, 6 kick states | **Approved** (owner, 2026-12-20): READY-3, BODY-2, HIGH-3, TEEP-3 (final, owner: "use the old teep"), KNEE-6; **Approved and keyed (2026-12-20):** READY-3, LOW6-1 (retouched), BODY-2, HIGH-3, TEEP-3, KNEE-6 |
| 1b | Male keyed stills | **Done** for the 5 approved: `assets/padwork-poses/male-thai-{ready,body,high,teep,knee}.webp` |
| 1c | Male stills, 3 punch states (JAB_CROSS, HOOK, UPPERCUT) | **Approved and keyed:** JAB-3, HOOK-5, UPPER-6 |
| 1d | PADS_DOWN (start/fail key pose), both trainers | Made and keyed (M-DOWN-2, F-DOWN-2), waiting for the owner's look |
| 2 | Female stills | **All 9 holds + PADS_DOWN keyed (2026-12-20):** READY-2, BODY-2, HIGH-2, TEEP-3, KNEE-2 (the owner did not object), LOW-3, JAB-1, HOOK-2, UPPER-2 (Claude's picks, owner to confirm) |
| 3 | One male BODY test clip (Seedance 2.5) | **Done**, verdict below: good enough to continue |
| 3b | Clip style | **Owner: braced hold loop** (start = end = the pose still, like the BODY test), not start-in-READY. **Owner: stills first; video only if the stills do not work.** |
| 4 | The other clips (17 more, 18 in all) | Not started: needs a new ceiling (see the new quote) |
| 5 | Pipeline (gold pad finding done), Aseprite, wiring, checks | Gold pad finding done (`tools/pad_color.py`, `build_trainer_set.py --pad gold`); the rest not started |

### Phase 1: male stills (2026-12-20)

`nano_banana_3`, 2k (1530x2720), 9:16, 4 variants a call, reference = the male neutral pose on flat #00FF00 (media
`b1b5bc23-2a8f-4d51-a9ec-6934f9fbc0c0`, the same upload as round 3), `use_case: illustration`. Prompt = the edit
sentence above + the state's pose sentence from the holder table + "Full body, front view, centred, head to feet
visible, feet on the same baseline as the original. Flat pure bright green (#00FF00) background, no shadow, no floor,
no text, no extra characters, no other objects." 3 credits a call, as quoted.

Round 1 was good for READY, BODY, HIGH and TEEP. LOW came back with both pads hanging at the hips and the knee barely
turned; KNEE had the brace pad flat too. Round 2 for those two only: LOW asks for the knee LIFTED and turned out with the
pad pressed flat on the outside of the thigh (a shin-check shape, the knee comes up higher than in the photo); KNEE asks
for the flat pad "like a tabletop at belly height" and the brace pad "UPRIGHT and VERTICAL" at the hip. Both fixed it.

| State | Variants (job ids) | Claude's pick, alt |
|---|---|---|
| READY | 1 `daf4b520`, 2 `1542628c`, 3 `cfdde841`, 4 `9b64038d` | 3, 2 |
| LOW (round 1) | 1 `3d51d134`, 2 `e15b57de`, 3 `a905645c`, 4 `6ae06f38` | alt 1 |
| LOW (round 2) | 5 `a58ea5e3`, 6 `8c6d318d`, 7 `6007ded1`, 8 `e15aad03` | pick 7 |
| BODY | 1 `a4f389fd`, 2 `eb7fadc4`, 3 `0ba5fef3`, 4 `008010a6` | 2, 3 |
| HIGH | 1 `967e7c40`, 2 `cdcc17fd`, 3 `89daf535`, 4 `ef01c873` | 3, 2 |
| TEEP | 1 `69abcd5b`, 2 `5dcc2ce6`, 3 `4d75f432`, 4 `54f6d368` | 3, 2 |
| KNEE (round 1) | 1 `0658b883`, 2 `ddbde5fa`, 3 `03ed0973`, 4 `22155c26` | none |
| KNEE (round 2) | 5 `4d71d700`, 6 `9eb3899a`, 7 `5f8e783f`, 8 `86dff020` | 6, 5 |

(First 8 hex of each job id; the full ids are in the session's `jobs.tsv`.) The stills are not in the repo until the
owner picks; the chosen ones are then keyed to 380x560 WebP as `assets/padwork-poses/male-thai-<state>.webp`.

Notes for the owner's eye: TEEP holds the two pads side by side, faces forward at the belly (not stacked); it reads as a
lower READY. LOW-7 lifts the knee high (a check), LOW-1 is the subtle version (knee barely out, pads at the hips).

### Phase 1, continued (2026-12-20): LOW v2, female set, keyed stills, punch holds

**LOW v2** (the owner's better photo: horizontal pad across the thigh and hip, no knee lift). One call, 4 variants:
9 `99f60df4`, 10 `9406cb7f`, 11 `8a4b0f0c`, 12 `643b9d15`. Pick **LOW-9**, alt LOW-11. All four hold the pose; the pad
sits at hip and upper-thigh height, as in the photo.

**Female stills** (READY, BODY, HIGH, TEEP, KNEE; the same prompts with she/her, reference = the female neutral pose on
#00FF00, media `71a50a74-f803-4209-9c58-6b68fc15774d`). One call each, all usable in round 1:

| State | Variants (job ids) | Claude's pick, alt |
|---|---|---|
| READY | 1 `14b779f8`, 2 `0ac14a92`, 3 `c6c86613`, 4 `03b7644f` | 2, 3 |
| BODY | 1 `7d7ee05e`, 2 `c5904c22`, 3 `0eac1e12`, 4 `67c811a1` | 2, 1 |
| HIGH | 1 `8e786b68`, 2 `7944ce3a`, 3 `f2d312a8`, 4 `42763451` | 2, 3 |
| TEEP | 1 `e3bb559b`, 2 `6e1669e4`, 3 `8676d639`, 4 `63dc685f` | 3, 2 |
| KNEE | 1 `01d91794`, 2 `cbfcc48d`, 3 `4de8eaac`, 4 `b4fea436` | 2, 3 |

**Male punch holds** (JAB_CROSS, HOOK, UPPERCUT; owner photos 12-14 described in words, never uploaded). HOOK round 1
looked the same as JAB_CROSS (pad face to the viewer beside the head); round 2 asks for the pad edge-on, face turned
sideways, and fixed it.

| State | Variants (job ids) | Claude's pick, alt |
|---|---|---|
| JAB_CROSS | 1 `f806e459`, 2 `32ed609e`, 3 `1f87e838`, 4 `7b55a827` | 3, 1 |
| HOOK (round 1) | 1 `036d9ed0`, 2 `3926d3b7`, 3 `05d07700`, 4 `d74a3da7` | none (reads as a jab hold) |
| HOOK (round 2) | 5 `100ee11f`, 6 `0aae8433`, 7 `c379a20a`, 8 `bcc81c96` | 5, 6 |
| UPPERCUT v1 | 1 `924613a8`, 2 `88e315c8`, 3 `667966b9`, 4 `2df56f83` | rejected by the owner (pad too low) |
| UPPERCUT v2 | 5 `721342b3`, 6 `2bcc7038`, 7 `eb75b1b2`, 8 `1595510e` | **6, approved by the owner (final)** |
| TEEP v2 | 5 `83ba2436`, 6 `c627dae2`, 7 `0fb8b92b`, 8 `2db58b7a` | not used: the owner kept the old TEEP-3 |
| LOW v3 round 1 | 13 `e8bb0ee0`, 14 `cdacc74a`, 15 `f90beba7`, 16 `a87c5b65` | the lean is too small |
| LOW v3 round 2 | 17 `968d32ac`, 18 `d55ca9dc`, 19 `78197e5b`, 20 `914bd69c` | rejected by the owner (lean far too strong) |
| LOW v4 | 21 `40fb64a5`, 22 `87812e63`, 23 `d59d1fc1`, 24 `e8695cde` | 21, 23 |
| LOW v5 family A | A-1 `d31bff7a`, A-2 `c54489ca`, A-3 `9ac45d68`, A-4 `d5313cc2` | A-3, A-1 |
| LOW v5 family B | B-1 `3161f086`, B-2 `cc833dba`, B-3 `8a5f788c`, B-4 `47aff9bf` | B-4, B-1 (alternate) |
| LOW v6 (owner's sketch) | 6-1 `1b8e7e14`, 6-2 `4d9e6cc1`, 6-3 `4e3e9d7e`, 6-4 `2a79fcee` | 6-1, 6-3 |

**TEEP is final as TEEP-3** (owner: "use the old teep"); the keyed `male-thai-teep.webp` stays, and no v2 file is made.
**UPPERCUT is final as UPPER-6** (owner: "upper 6 is good").

**LOW v4** (the owner's second demonstration: "wrists are turned outward, pads outside, very small lean back, upper
pads close to the face"; v3's strong lean was rejected). One round, all four near-upright. Pick **LOW-21**: the low
pad hangs beside and outside the thigh with its black back and straps toward us, so its face points sideways at the
kick; the top pad rests against the cheek and ear; a barely visible lean. Alt **LOW-23**: the same hold, the low pad
a little more edge-on. LOW-22 and LOW-24 show more of the low pad's gold face toward us (less turned out). Honest
gaps: none of the four shows the slight forward bend of the kick-side knee, and a "tiny lean back" is hard to read
from the front (LOW-21 has the most). Not keyed until the owner approves.

**LOW v5** (the owner's third demonstration, two photos: "both pads are facing the outside; the hands are turned out,
away from the thigh"). One call per family:

- **Family A** (photo A: near-upright staggered stance, the kick-side pad on the outside of the thigh with the wrist
  turned out, the other pad held in front of the chest). All four keep the low pad outside the thigh with its back and
  straps toward us (face turned out) and the second pad at the chest, face forward; all stand upright, and none shows
  the forward weight. Pick **A-3** (the low pad most clearly turned out, the chest pad square), alt A-1.
- **Family B** (photo B: bent a little forward, head down toward the kick, BOTH pads low together on the kick side,
  wrists turned out). B-1 and B-4 hold both pads upright side by side at the kick-side thigh with a slight forward bend
  and the head turned down; their faces point forward and out at an angle, not fully sideways, and they sit in front
  of and beside the thigh rather than only outside it. B-2 holds them flat, faces down (wrong). B-3 has one pad out,
  one angled. Pick **B-4**, alt B-1.

Front view matters here: a pad that faces fully sideways is seen edge-on by the player, so it reads as a thin black
strip, not a target. B-4 shows the biggest gold target exactly where a low kick lands and reads at once as "kick
here"; A-3 and LOW-21 are closer to a real single-pad hold but their low target is small and edge-on. The rear kick
is the mirror of whichever is chosen.

**LOW v6** (the owner drew the hold over our own LOW-B-1 still: no real person, so the sketch was uploaded as a pose
guide, media `6187df49-c954-45b0-9cdb-212c956ff3c5`, together with the male identity reference; the prompt told the
model to copy the pose only, never the scribble lines). One call, all four follow the sketch: the low pad against the
outside of the thigh and knee, yellow face turned out toward the kick and tilted; the upper pad upright at the chest
on the same side, face turned to the side; the head turned toward the kick. Pick **LOW6-1** (the low pad lowest,
closest to the knee and most tilted, as drawn), alt **LOW6-3** (yellow face most visible). LOW6-2 holds the low pad a
little higher and more edge-on; LOW6-4 is like 6-3 with the pad nearer the hip. Note for keying: the model took the
sketch's closer framing (the figure fills the frame), so the pick must be keyed at its own head-to-feet scale, not
READY's (`key_still.py --ref` with the LOW6 still itself).

### Approved set, keyed (2026-12-20)

The owner approved LOW6-1 ("new low kick is fine, but has some glitches in the bottom"), JAB_CROSS-3, HOOK-5 and
UPPER-6, raised the ceiling to **810 credits**, chose the braced hold loop for clips, and asked for stills first.

- **LOW6-1 retouch (no credits):** the owner marked a thin stray gold-and-black sliver between the low pad's
  forearm and the thigh. `tools/retouch_low6.py` repaints every gold or bright pixel inside that marked strip with the
  dark cloth colour (dark and green pixels kept, so the texture stays): the stray line is gone and the strip reads as
  the shadow behind the arm. Checked at full size and at sprite size.
- **Keyed files** (`tools/key_still.py`, gold pad finder; `key_still.py` now adds to `<trainer>-thai-pads.json` per run
  and records each state's scale and reference): `assets/padwork-poses/{male,female}-thai-{ready,low,body,high,teep,
  knee,jab-cross,hook,uppercut,pads-down}.webp`, 380x560. The LOW stills (male and female) and the female UPPERCUT were
  generated at a closer framing, so they are scaled by their own head-to-feet height; the rest use READY's scale.
- **Female LOW and punch holds:** the female reference plus the approved male still as a pose-only reference (our own
  art, no real person). Picks LOW-3 (alt 2), JAB-1 (alt 3), HOOK-2 (alt 1), UPPER-2 (alt 4). F-LOW-1 put the upper pad
  on the wrong side. Job ids: LOW `8fc2d2ef` `438dace2` `faa0cbe3` `f057ff43`; JAB `0039db46` `55801eea` `f3069bf9`
  `b9d57864`; HOOK `2b98470d` `3d6dc41d` `0b8df44f` `bd277951`; UPPER `9c38d6f9` `b9fca004` `fd05b1a6` `3aa4b72e`.
- **PADS_DOWN** (start / fail key pose, words only): both arms hanging, pads lowered beside the thighs, relaxed. Male
  pick 2 (alt 3), jobs `a2bf9d96` `f62ee6e6` `d1326d1d` `f4a4e174`; female pick 2 (alt 3), jobs `71e36bc7` `cb95cb93`
  `91d5e7af` `21b21e4d`.

**Keyed male stills.** `tools/key_still.py` keys each approved still with the clip pipeline's green key and despill,
scales it so READY's head-to-feet height equals the neutral pose's, puts the feet on the neutral pose's baseline and the
body axis on its axis, and box-downscales for soft edges like the approved poses (380x560, lossless WebP, about 90-100
KB). The gold pads are found by `tools/pad_color.py` (large gold blobs only; the stripes, shoe trim, drawstrings and logo
drop out) and their boxes go to `male-thai-pads.json` for the hit points. Checked by eye on the page's void (#080012),
panel purple (#130624) and a navy: no green fringe, no halo, no clipped pad. At 168 px sprite height the gold finder
still separates the pads from the trim (it loses the inner pad of HIGH, which hides behind the outer one).

### Phase 3: the male BODY test clip (2026-12-20)

Job `0f7fc32b-beb6-41ce-9221-5b394d20b179`, `seedance_2_5` pinned, `omni_reference`, 4 s, 720p, 9:16, no audio, start
image = end image = the approved BODY-2 still (job `eb7fadc4-3a60-447e-b80a-3418e134eb0f`), 28 credits. Prompt: the
workflow's style line + "a calm holding loop: braced stance, a small breathing sway, the pads held steady; near the end
the pads give a small, gentle absorbing push toward his body as if a body kick lands, then settle straight back to the
starting pose". Run through `video_to_sprites.py --every 3 --fps 8` (33 frames, 95x168 cell).

Measured on the 97 frames: the feet never move (baseline fixed to the pixel); the pad centre holds within 2 px of its
place for 2.8 s, the absorb moves it 27 px (at 720 px wide) toward the body at 2.83-3.1 s, and it is back by 3.3 s. The
identity, the gold of the pads, the straps and the hands hold in every frame; nothing morphs. Weak points: the breathing
sway is almost invisible (the hold looks still), the impact frames are a little soft (video blur, gone after the
downscale), and the last frame sits about 8 px (720p) from the first, about 1 px at sprite size: an acceptable loop seam.

Loop structure for the rest: the plan's clips go READY -> pose (start READY still, end pose still; the game plays the
strip backwards to lower). This test was a hold loop on one still (start = end = BODY). Both structures work with the
model; a hold loop is only needed if the game must hold a pose for longer than the strike's frames.

### Discipline colours (owner, 2026-12-20, no credits)

The owner: "turn the pads to the color of the discipline tabs but make the color noticeable"; for MMA "a shiny black or
another color that stands out". Muay Thai keeps the gold; Boxing keeps its red mitts. `tools/recolor_pads.py` recolours
the gold pads of a still, a sprite strip (frame by frame, `--cell`) or a green-screen clip (`--video`): only the pad
pixels (saturated gold, hue 29-55, in thick blobs, plus the stitched rim next to them; skin, trim, straps untouched),
each keeping its light and shade on the theme's ramp.

| Discipline | Pad colour (median) | vs clothes | vs page bg #130624 | Note |
|---|---|---|---|---|
| Muay Thai | gold #D28907 | 6.3:1 | 6.8:1 | unchanged |
| Kickboxing | royal blue #2C61DC (tab #2458E0) | 3.3:1 | 3.6:1 | light highlights kept |
| MMA | black #37383D + white piping #ECEEF6 | 1.5:1 (body), 15.6:1 (piping) | 1.7:1 / 16.8:1 | the white ring just inside the black outline carries it; a silver variant (#C4C7D0, 10.7:1) is in the tool as `mma-silver` |

Variants made for all 10 keyed stills of both trainers: `assets/padwork-poses/<trainer>-thai-<pose>-kickboxing.webp`
and `-mma.webp` (40 files). Clips: the same tool recolours a green-screen clip frame by frame (tested on the BODY test
clip: 97 frames in about 25 s; the pad faces turn cleanly in every frame, including the impact; a few stitched-rim
pixels on the inner pad stay gold in some frames, small enough for the Aseprite pass). So the hold-loop clips need to be
generated once, in gold, and recoloured for Kickboxing and MMA.

### Phase 4: the braced hold-loop clips, 9 states x 2 trainers (2026-12-20)

The owner approved the pad colours (Kickboxing blue, Muay Thai gold, MMA black with white piping) and said go ahead. Each
state got one braced hold loop: generated once in gold (`seedance_2_5` pinned, `omni_reference`, 4 s, 720p, 9:16, no
audio, start image = end image = the state's approved still), keyed, and recoloured for Kickboxing and MMA frame by frame.
Prompts are in words only (no owner photo or video went to the generator). The male BODY test clip (Phase 3) is the male BODY clip.

**Files** (`assets/higgsfield-thai/`): `src/<trainer>-<state>.mp4` is the gold green-screen source (720x1280, 24 fps, 97
frames); `<trainer>/<state>/{gold,kickboxing,mma}/strip.png` + `frames.json` are the keyed strips (`video_to_sprites.py
--height 448 --every 3 --fps 8 --colors 32`: 33 frames, cell height 448, as the mitt strips in `assets/higgsfield/`).
Each clip crops to its own box, so cell widths differ (171-267 px) and the LOW states and the female UPPERCUT come from
stills framed closer: normalise the scale per state when the strips are wired, as `key_still.py` does for the stills.

**Prompt** (male; she/her for the female): the workflow's style line + "Muay Thai pad holder holding two gold Thai kick
pads: <the state's pose sentence>. A calm holding loop: he stays braced in exactly this pose, with a small breathing sway
of the shoulders and chest, the pads held steady in place. Near the end the <pad> gives a small, gentle absorbing push
from an unseen strike, then settles straight back to exactly the starting pose for the last frames. ... The striker is
never shown: no glove, no fist, no arm, no foot, no leg and no other person ever enters the frame, and no impact lines or
sparks." The first male takes said "as if a <strike> lands on it": that drew a boxing glove and arm into the frame in
JAB_CROSS and HOOK, so every later take uses the wording above.

All 18 clips are in.

**Checks, every clip** (`holdclips/review.py`, `extras.py` in the scratch folder; numbers in the PR): loop seam (mean
difference of first and last frame over the figure, 0.014-0.030 of full scale), pad centroid drift (p90 under 2.2% of the
figure height except HOOK, where the thin raised pad makes the centroid jump, checked by eye), pad area ratio, figure
touching the frame edge, extra foreground blobs (an object apart from the figure), pad hue first vs last frame, mirror
check against the approved still, and a 4-frame sheet by eye. Seedance treats the start image as a reference, not a
fixed first frame: male JAB_CROSS, male UPPERCUT and the final female LOW came back mirrored and were flipped back
(`ffmpeg hflip`) before keying. Recolours: `tools/recolor_clip.py` (new; needs `recolor_pads.py` from PR #128) keeps the
pad region steady across frames, because the per-frame finder lost edge-on pads (the KNEE pads flickered gold). By the pad
finder's gold test (hue 29-55, sat >= 0.6, value >= 0.45), every Kickboxing and MMA strip has 0 gold pixels.

| Clip | Takes | Verdict |
|---|---|---|
| male READY, BODY, HIGH, TEEP, KNEE | 1 | good |
| male JAB_CROSS | 2 (take 1: a glove flew in) | good, flipped to match the still |
| male HOOK | 2 (take 1: a glove flew in, and it came out mirrored) | good |
| male UPPERCUT | 1 | good, flipped to match the still |
| male LOW | 2 (take 1: a third pad at the right thigh; take 2, approved by the owner, from our keyed LOW6-1 still on green, media `cc42d662`) | good: exactly two pads, the low pad against the outside of the thigh. The upper pad is held at shoulder height rather than across the chest as in the still. Flipped to match the still |
| female READY, BODY, HIGH, TEEP, KNEE, JAB_CROSS, HOOK | 1 | good |
| female UPPERCUT | 1 | usable: in the absorb the pad swings up to an upright hold beside the head for about 0.5 s, then returns |
| female LOW | 4 (take 1: the low pad changed shape; take 2: a third pad; take 3: a gold edge piece behind the low pad, pad too upright; take 4, the owner's extra try, from our keyed LOW-3 still on green, media `e0d42ff3`) | good: two pads, the low pad angled against the thigh as in the still (the closest match to its still of all four takes). Flipped to match the still. The pad's own back edge shows as a second outline in MMA |

Female BODY and HIGH: a thin brown shade on the far pad's side is not recoloured (it is the pads' shadow, hue below the gold test), visible on close look.

Job ids (AI-use log), all `seedance_2_5`, 28 credits each:

| Clip | Used job | Rejected takes |
|---|---|---|
| male READY | `615c3b52-0d5b-416b-8225-e4e9b0fef3c1` | |
| male LOW | `c527dcbe-e187-46cc-88ef-012030b19bad` (flipped) | `615c5a29-64bd-4b46-80a3-b3df80ff1b1f` (third pad) |
| male BODY | `0f7fc32b-beb6-41ce-9221-5b394d20b179` (Phase 3) | |
| male HIGH | `2ed3b8ec-2433-4066-b624-5704e354238a` | |
| male TEEP | `1aed821b-bf32-43b4-beae-536eb2fdc546` | |
| male KNEE | `d3402caa-023e-46b6-9664-b5b1b3cc199d` | |
| male JAB_CROSS | `c7807941-9552-45b5-8c3b-cc368e606dfa` (flipped) | `75dc45a0-19bf-4fa0-9bca-6ff557446778` (glove) |
| male HOOK | `d6548071-786f-4ad0-9078-cb7c9cdd8b93` | `d0b8e177-56ce-4774-993a-802484790f2d` (glove) |
| male UPPERCUT | `45fc8832-87a0-49c9-a991-6b7bef803c3c` (flipped) | |
| female READY | `695c3dc8-f9b9-47ff-be72-31fb7648656d` | |
| female LOW | `4035b4b0-73da-4ee8-932f-590d587ebfd8` (flipped) | `9bf9a76b-ef9b-4d12-accb-1a1bdd87bbc2` (pad morph), `f4f40743-6028-4cff-99e9-28e15ca4c79e` (third pad), `dd973fd3-292d-496d-899b-98cf7e820194` (gold behind the pad) |
| female BODY | `8a4564ce-b118-4fbd-97ff-1e71de41caff` | |
| female HIGH | `dfaccec0-21a0-48c5-898d-4ebe910594dc` | |
| female TEEP | `94a582cf-1ab3-4807-9327-4d2334c3b8f5` | |
| female KNEE | `5029a9a8-7b2e-4819-9899-2c75febd510d` | |
| female JAB_CROSS | `be70e05c-6605-4a53-abaf-9a600cd278c8` | |
| female HOOK | `28490eee-a918-4180-a472-ba22694dc853` | |
| female UPPERCUT | `23375495-27a6-45c7-b087-7f2ec522bb0b` | |

### Phase 5: wired into the Pad Work page (2026-12-20, no credits)

The owner: "yes wire the clips into the Pad Work page". `tools/thai_clips.py` (run by `tools/discipline.py`) does three things:
- It fits each clip's first frame to the state's approved still: the head-to-feet height, the foot baseline and the feet
  centre. The fit's silhouette overlap with the still is 0.92-0.97. Male LOW is the exception at 0.61: the approved retake holds the low
  pad nearer the middle and the upper pad at shoulder height, so the still and the clip differ in pose, not in scale.
- It re-draws every frame into that 380x560 frame (strip cells of 304x448, about 1:1 with the keyed strips, 32 colours
  kept, lossless WebP). It drops a last frame that repeats the first.
- It measures the struck pad on the fitted gold frame. The page draws the strips in the still's box, flipped about the
  still's body axis for the screen-right side of the mirrored holds.

Cue to hold: the table above ("Every strike of the kick disciplines"). The JAB_CROSS hold takes the superman punch
in front of the punching (rear) hand, so that pad sits on the side, not in the middle as the old face mitt did.

Switching: a cue starts its loop at frame 0, which is fitted to the still. A 140 ms cross-fade covers the change of
pose (READY to a hold and back). The scale and the foot line do not change between clips. Sizes: 54 strips, 16 MB in
`dist/moves/thai/` (2.3-3.2 MB per trainer and colour, the only set a round loads), plus 48 small stills (1.0 MB) in
`dist/moves/poses/`.

**Female BODY and HIGH side face (owner, 2026-12-20: "fix the female thin brown shade first").** The far pad's thickness
shows as a gold band beside its face, cut into short pieces by black stitches, so the finder dropped it and it stayed
tan to brown in Kickboxing and MMA. `tools/recolor_clip.py --side-faces` adds every gold-to-tan piece (hue 27-62; skin
is 13-22) lying mostly within 30 px (at 560) of a pad face; the Kickboxing and MMA strips of female BODY and HIGH were
re-keyed with it (gold unchanged). Only those two clips use the option: next to the head (HOOK) the earrings would
qualify too. Left: a few gold rivets on the HIGH wrist strap turn blue (MMA: white), and MMA draws piping around the
stitch pieces of the side band.

### Open items

- **Male LOW hold clip** (owner, 2026-12-20: "the female low kick is better than the male low kick but can fix that
  later just remind me"): the approved retake holds the upper pad at shoulder height, not across the chest as in the
  LOW still; the female LOW matches its still. Remind the owner; a retake is 28 credits.

## Credit ledger (ceiling 520, raised to 810 on 2026-12-20)

| Date | What | Credits | Balance after |
|---|---|---|---|
| 2026-12-19 | Quote only | 0 | 3,126.38 |
| 2026-12-20 | Male stills round 1: 6 calls x 4 variants (`nano_banana_3`, 2k) | 18 | 3,108.38 |
| 2026-12-20 | Male stills round 2: LOW and KNEE, 2 calls x 4 variants | 6 | 3,102.38 |
| 2026-12-20 | Male LOW v2: 1 call x 4 | 3 | |
| 2026-12-20 | Female stills READY, BODY, HIGH, TEEP, KNEE: 5 calls x 4 | 15 | |
| 2026-12-20 | Male BODY test clip (`seedance_2_5`, 4 s, 720p) | 28 | |
| 2026-12-20 | Male punch holds JAB_CROSS, HOOK, UPPERCUT: 3 calls x 4 | 9 | |
| 2026-12-20 | Male HOOK round 2: 1 call x 4 | 3 | 3,044.38 |
| 2026-12-20 | Male UPPERCUT v2 (pad high under the chin): 1 call x 4 | 3 | |
| 2026-12-20 | Male TEEP v2 (pads stacked as a shield; not used): 1 call x 4 | 3 | 3,038.38 |
| 2026-12-20 | Male LOW v3, 2 rounds x 4 (owner's demonstration; rejected) | 6 | 3,032.38 |
| 2026-12-20 | Male LOW v4, 1 call x 4 (owner's second demonstration) | 3 | 3,029.38 |
| 2026-12-20 | Male LOW v5, families A and B, 2 calls x 4 | 6 | 3,023.38 |
| 2026-12-20 | Male LOW v6 from the owner's sketch, 1 call x 4 | 3 | 3,020.38 |
| 2026-12-20 | Female LOW + 3 punch holds, 4 calls x 4 | 12 | |
| 2026-12-20 | PADS_DOWN male + female, 2 calls x 4 | 6 | 3,002.38 |
| 2026-12-20 | Hold clips, male, 8 (BODY = the test clip) | 224 | 2,778.38 |
| 2026-12-20 | Hold clips: male JAB_CROSS + HOOK retakes, female 9 | 308 | |
| 2026-12-20 | Hold clips: female LOW retakes 1 and 2 | 56 | |
| 2026-12-20 | Hold clips: male LOW retake + female LOW 4th take (owner approved, past the stop) | 56 | 2,262.38 (own spend; the account read 2,062.38 after 200 more credits of Genjutsu jobs at 04:28 UTC, not this job) |
| | **Total spent on this job (ceiling 810)** | **768** | |

Not this job: 96 credits of "Genjutsu Lite - Motion Transfer" (5 jobs at 03:47 UTC, 2026-12-20) came off the same
account while the clips were running, so the account balance after the last clip is 2,318.38, not 2,414.38. Counting
those, 808 was gone since the 3,126.38 start, so the male LOW retake waited; the owner then approved it and a last
female LOW take (56), saying the Genjutsu jobs do not count against this job.

## New quote: 9 states x 2 trainers (2026-12-20)

Prices are the same as quoted (estimate tools, today): a 4-variant still call is 3 credits, a 4 s Seedance 2.5 clip is
28. Spent so far: **124** (stills 96, the BODY test clip 28); balance **3,002.38**. All stills are now made.

| Item | Count | Credits |
|---|---|---|
| Stills still to make: female LOW, JAB_CROSS, HOOK, UPPERCUT (1 round) | 4 calls | 12 |
| Spare still rounds (one per female punch state, as the male HOOK needed) | 4 calls | 12 |
| Clips, 1 take: 9 states x 2 trainers (the hold-loop test is not counted as a state clip) | 18 x 28 | 504 |
| Clip retakes, about 30% | 6 x 28 | 168 |

- **Clips still to make:** 18 hold loops (9 states x 2 trainers) x 28 = 504; with about 30% retakes, 6 more = 168.
- **1 take:** 124 + 504 = **628** of the approved **810**.
- **With retakes:** 124 + 504 + 168 = **796**, inside 810 with 14 to spare. PADS_DOWN / start / fail clips are not in this sum; each would be 28 more (two would pass the ceiling with full retakes).
- The BODY test clip already is a braced hold loop: if it is kept as the male BODY clip, one clip less (600 / 768).
