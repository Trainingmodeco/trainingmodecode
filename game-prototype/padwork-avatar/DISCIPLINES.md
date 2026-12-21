# Pad Work by discipline (2026-12-19)

The owner (verbatim): "Don't separate between pad work. Just separate between boxing, kickboxing, Muay Thai, and MMA.
I haven't added MMA yet, but you can separate it that way. So anything that's kickboxing, Muay Thai has the kicks. Anything
that's boxing just has the pad work and the head movement. And the counter punches. They all have the counter punches. Only
boxing has head movement. So there's no need to separate between the kick pads and normal pads. Just base it off the
discipline."

How this page reads it: ONE Pad Work round per discipline. No PADS / DEFENSE / COMBO / KICKS tabs, no separate KICK PADS
or KICK CHECKS drill, no `?kicks=1` flag. The discipline decides what the round holds. Built by `tools/discipline.py`
(replaces `tools/kick_pads.py`), checked by `node verify-kicks.mjs`. Nothing here says camera tracking is accurate: it has
not been measured on real phones.

## What each discipline holds

| Discipline | On the pads | When the trainer attacks | Then | Camera |
|---|---|---|---|---|
| Boxing | Jab, cross, lead and rear hook, lead and rear uppercut, body shot (the ten Boxing Combo sequences); both trainers also overhand and lead body hook (four more sequences, 2026-12-21) | Head movement: slip left/right, duck under the hook, shell against the jab-cross, cover left/right (the trainer's hook swing is the art of the duck and the covers) | Counter punch on the open mitt | Camera round and touch (as before) |
| Kickboxing | Punches + lead/rear teep, lead/rear low (calf) kick, lead/rear body kick, lead/rear high kick, switch kick, hook kick, lead/rear knee (14 sequences) | Shell block against the jab-cross, bent-knee check against the lead or rear roundhouse. No head movement | Counter punch (jab after the block, cross after a check) | Touch only |
| Muay Thai | Kickboxing's list (knees included) + lead/rear elbow, flying knee (13 sequences) | Same as Kickboxing | Counter punch | Touch only |
| MMA (content **not decided by the owner**) | Kickboxing's list (knees included) + lead/rear elbow, superman punch, spinning backfist, spinning back elbow, question mark kick (15 sequences) | Same as Kickboxing for now | Counter punch | Touch only |

- **Boxing is the Boxing Combo round, unchanged**: same sequences, defence deck, timing, scoring, counters and camera path.
  **Both trainers, 2026-12-21 (owner: "make the overhand, body hook and swing clips", then "make female version"):** two new pad cues, OVERHAND
  (rear hand, the mitt raised beside his head) and LEAD BODY HOOK (lead hand, the mitt low at the belt; the `low` pad),
  in four extra sequences (Jab → Overhand, Jab → Cross → Overhand, Lead body hook → Cross, Jab → Lead body hook → Lead
  hook) added at START in a Boxing round. Each plays its own hold loop; a tap on the lit mitt in time scores as
  any pad cue (100 + the streak bonus). In a camera round they use the same reach-to-mitt rule as the other pads, which
  nobody has measured for an overhand or a body hook. The trainer's hook swing is the art of the existing `duck` and `cover`
  entries (same timing, DEF_POINTS 100 each, counters LEAD UPPERCUT and HOOK).
  `tools/boxing_holds.py`, `node verify-boxholds.mjs`, `BOXING-ART.md`. The Boxing STARTER / FAIL of both
  trainers are now red-mitt clips (`INTRO-FAIL-ANIMATIONS.md` section 10).
- **The mix in the kick disciplines.** Each sequence is one to three strikes, punches between kicks, so a deck of
  sequences is about 60% kicks/knees/elbows and 40% punches on the pads (Kickboxing 60%, Muay Thai 61%, MMA 59%; the
  superman punch and the spinning backfist count as punches). Every strike of the app's list for the discipline appears
  in its deck (`components/training-mode/data/customCombos.js`, `DISCIPLINE_STRIKES`), and Kickboxing also has the lead and
  rear knee: the owner (2026-12-19) wants knees in Kickboxing, Muay Thai and MMA, though the app's Kickboxing list has
  none. Elbows stay Muay Thai and MMA only; the flying knee stays Muay Thai only. Counter punches come on top, after
  each defensive exchange.
- **Pacing is today's.** One 60-second round, the same Round Pace slider, the same rhythm: one to three pad sequences
  (one to two at Slowest), then a defensive exchange, then its counter. Kicks, knees and spins get 1.25x the punch window
  and 1.4x the gap after it; elbows keep the punch window.
- **Defence in the kick disciplines** uses only what the page already demonstrates: the shell block (jab-cross) and the
  two bent-knee checks against the trainer's roundhouse (the Kick Checks animation, both trainers). Slips, the duck and
  the covers are head movement, so they are Boxing only.
- **Camera.** The camera does not score kicks, knees or elbows, and a kick round is mostly kicks, so the camera button
  (and the camera warm-up option) is hidden in Kickboxing, Muay Thai and MMA; START TOUCH ROUND becomes the gold button.
  Offering the camera for the punches only would score part of the round and miss the rest, so it is not offered.
- **Result.** One `padwork_result` per round, mode `pad_work` (a mode the app already accepts) and `discipline` =
  `Boxing`, `Kickboxing`, `Muay Thai` or `MMA`. Same fields as before; the app works out XP itself, so the XP rule does
  not change. The page's own prototype XP is still hits x 5 + best streak x 2. The result card says
  "PAD WORK · KICKBOXING / TOUCH TEST" and, for the kick disciplines, BLOCKS / CHECKS instead of slips, ducks and covers.
- **No spoken lines are added.** Cues show as text and a tone (the coach voice rule needs recorded clips first).

## Which discipline, and the routes

- `?discipline=boxing|kickboxing|muay-thai|mma` (also `Muay Thai`, `muay_thai`, `MMA`). The app passes the profile's.
- Without it: kickboxing on the `/kickboxing/` route, boxing anywhere else.
- **Embed mode (inside the app):** no drill tabs, no picker: always the discipline round. `?drill=` is ignored.
- **Standalone prototype:** the drill tabs are replaced by a small discipline picker (BOXING / KICKBOXING / MUAY THAI /
  MMA, slanted tabs in each discipline's colours, as the app's DisciplineTabs). The old single drills stay reachable for
  demos only by address: `?drill=pads`, `?drill=defense` (or the `/defense/` route), `?drill=kickcheck`. The other routes
  (`/boxing/`, `/combo/`, `/kickboxing/`, `/technique/`) open the discipline round as above.
- `?kicks=` does nothing any more.

See it: serve `dist` (`python3 -m http.server 8000 --bind 127.0.0.1 --directory dist`) and open `/`, or
`/?discipline=muay-thai&embed=app&trainer=female` for the app look.

## The kick-side pads (how they are placed and scored)

1. **Where the trainer holds the pad** (in trainer heights h from the top of the cell; side offset from the body axis):
   low/calf kick: a tall kick pad at 0.70 h (lower thigh), 0.13 h out; body kick: a tall pad at the ribs, 0.45 h, 0.14 h out;
   high kick (hook kick, question mark kick): at head height on the side mitt (about 0.12-0.14 h); teep: a wide belly pad at
   0.50 h on the axis; knee: belly pad at 0.54 h; flying knee: chest pad at 0.27 h; elbows and spins: the hook mitt at head
   height; superman punch: the face mitt.
2. **Side logic, same rule as the punch pads.** Stance picks the limb: orthodox lead = left, southpaw lead = right. A
   right-side strike lands on the trainer's left, drawn on screen right. The hook kick and the two spins land on the far
   side. Teeps, knees and the superman punch use a centre pad; the hand line names the limb: "RIGHT LEG · REAR".
3. **Cue text.** The big call is the strike name ("REAR BODY KICK!"); the line under it is the limb, lead/rear and the
   sequence ("RIGHT LEG · REAR · Jab → Cross → Rear low"). The phase label says "ATTACK · STRIKE 2 OF 3" in the kick
   disciplines ("PUNCH" in boxing, as before).
4. **Scoring.** As a punch pad: a tap on the lit pad before it goes out scores 100 + the streak bonus; a miss breaks the
   streak. The `#target` button is moved over the pad and sized to it (at least 58 px), so a tap anywhere on the pad scores
   and a tap on the far side does not.
5. **Drawing.** Navy `#0B0F22` fill, gold `#F2BE45` edge, clipped corners, two strap lines and a tag (LOW, BODY, HIGH,
   TEEP, KNEE); a gold flash on a hit. No new raster art.
6. **Done 2026-12-20: the trainer holds Thai pads** in Kickboxing, Muay Thai and MMA, in the tab's colour (the 18 hold loops, `tools/thai_clips.py`, README "Thai pads in the kick disciplines"). Before that, the old note read: the trainer's arms did not hold a kick pad. The existing holder strips stood in: idle for low and body kicks (the
   pad is drawn beside the leg or the ribs, so it floats), the raised side mitt for high kicks and elbows, the low mitt for
   teeps and knees, the chin mitt for the flying knee, the face mitt for the superman punch. Real kick-pad holder frames
   are part D (paid, not approved).
7. **Neutral stance: Thai pads in the discipline's colour (owner, 2026-12-20).** In Kickboxing, Muay Thai and MMA the
   trainer's neutral stance (count-in, between cues, idle) is the approved Thai-pad READY still, its pads in the colour of
   the discipline's tab: **Kickboxing royal blue** (`<trainer>-thai-ready-kickboxing.webp`), **Muay Thai gold**
   (`<trainer>-thai-ready.webp`), **MMA black with white piping** (`<trainer>-thai-ready-mma.webp`), all in
   `moves/poses/`, from `assets/padwork-poses/` (`tools/recolor_pads.py` makes the blue and black variants of every Thai
   still). Boxing keeps the red boxing mitts. It is a held frame: a Thai idle clip does not exist yet. During a strike the
   red mitt strip still plays until the Thai hold-loop clips are made, so the pads change colour for the length of a cue.

## Checks

`node verify-kicks.mjs [dist] [--shots <dir>]`: per-discipline pools (no kicks in boxing, no head movement in the kick
disciplines, counters in all four, every strike of the app's list, the 55-65% mix), no tab strip or picker in embed mode,
the standalone picker and demo routes, camera only for boxing; every kick-side pad in both stances, both trainers, 360x740
and 390x844 (side, height, 44 px or more, the pad takes the tap, the far side does not, clear of END ROUND); a full touch
round per discipline in the app's frame at both sizes (one result, mode `pad_work`, the right discipline, the app's
validator accepts it, the same prototype XP rule, menu and round fit with no scroll, tap targets 44 px or more).

## A. Inventory (what art exists)

ATTACK clip = the trainer throws the strike (Move Library, Kick Checks, Defense). HOLDER pose = the trainer holds a pad
for the player (Pad Work). Touch cue = a scored target in Touch Test. "Both" = male and female trainers.

| Strike | Trainer ATTACK clip | HOLDER pose (pad for the player) | Touch cue today |
|---|---|---|---|
| Jab, cross | Both (Move Library; incoming punches in Defense/Combo) | Both: `centerL` strip, mitt in front of the face, mirrored for the other hand | Pad Work, Boxing Combo |
| Lead / rear hook | Both | Both: `left` / `right` strips, mitt raised at the side of the head | Pad Work, Boxing Combo |
| Lead / rear uppercut | Both | Both: `upperL` strip, mitt flat under the chin, mirrored | Pad Work, Boxing Combo |
| Overhand | None | None (would reuse the hook mitt) | None |
| Body shots | None as a separate clip | Both: `low` strip, mitt at the belly | Pad Work: one "rear body shot" cue |
| Teep (push kick) | Both: lead and rear teep (Move Library only) | None | None |
| Roundhouse | Both: lead and rear roundhouse (Move Library; Kick Checks attacks the player) | None | Kick Checks (player checks, does not kick) |
| Low / calf kick | None (no separate low-kick clip) | None | None |
| Body kick | Same roundhouse clip | None | None |
| High kick | None | None | None |
| Switch kick | Both (Move Library only) | None | None |
| Hook kick | None | None | None |
| Knee | Both: lead and rear knee (Move Library only) | None | None |
| Elbow | Both: lead and rear hook elbow (Move Library only) | None (the hook mitt fits) | None |
| Flying knee | None | None | None |
| Superman punch | None | None (the face mitt fits) | None |
| Spinning backfist | None | None (the hook mitt fits) | None |
| Spinning back elbow | None | None (the hook mitt fits) | None |
| Question mark kick | None | None | None |

Also in the Move Library: Fast Hands, Flurry, check blocks, temple blocks, slips, duck, shell (27 clips each trainer).
The attack clips are drawn 256x448 cells (`dist/moves/*.webp`, `kick.json`, `atlas.json`, `trainer-parity.json`). The holder
strips are a different art set (`dist/moves/anim/<trainer>-<state>.png`, Higgsfield-assisted, 17 frames, 376x448 male,
290x448 female). An attack clip cannot stand in for a holder pose: the trainer faces the other way in the action.

The app's strike lists (`components/training-mode/data/customCombos.js`, `DISCIPLINE_STRIKES` on `app`):
Boxing = Jab, Cross, Hook, Uppercut, Overhand, Body Jab/Cross/Hook. Kickboxing = Boxing + Roundhouse, Low Kick, Body Kick,
High Kick, Teep, Switch Kick, Hook Kick. Muay Thai = Kickboxing + Knee, Elbow, Flying Knee. MMA = Kickboxing + Knee, Elbow,
Superman Punch, Spinning Backfist, Spinning Back Elbow, Question Mark Kick. The page adds Knee to Kickboxing (the
owner, 2026-12-19).

## D. Cost plan for real holder art (nothing spent)

**Superseded 2026-12-19 by `THAI-PAD-HOLDERS.md`:** the owner sent Thai-pad photos (kicks and knees), so the plan is
now six Thai-pad holder states per trainer with real quotes. The table below is the earlier mitt-based estimate.

Price from `assets/higgsfield/HIGGSFIELD-WORKFLOW.md`: Seedance 2.5 via Higgsfield, 4 s, 720p, 9:16, no audio,
**28 credits a clip** (rounds 1-3: 280 credits for eight clips including two discarded, then 112 for four). Last balance
in that doc: 3,258.28 (check before spending). Each state is one clip per trainer, start image = the trainer's neutral
pose on flat #00FF00, prompt "quickly brings ONE pad to ... and holds still"; the tool mirrors it for the other side
(`moved_side`), so one clip covers left and right. Allow up to 2 takes per state (round 3 needed 1 take for 4 of 4).

Pipeline per clip, no credits: `tools/build_trainer_set.py` (chroma key + despill, shared crop, 168/448 px cell, auto-mirror,
re-centre, one palette from the approved art, `--every 6 --forward-only` for 17 frames), `tools/check_endposes.py`,
`tools/measure_points.py` (pad centre for the hit point), add the state to `TMSprites` `SET.n` / `pts`, point the KICKS
`hold` at it, extend `verify-sprites.mjs`, then a human pass in Aseprite (copper-for-gold stripes, wobble frames).
About 35-40 KB of indexed PNG per state per trainer.

| Version | States per trainer (each one clip, mirrored for sides) | Clips (2 trainers) | Credits at 1 take | At 2 takes |
|---|---|---|---|---|
| Minimal | body kick (pad at the ribs), low/calf kick (pad at the thigh): the two that float today | 4 | 112 | 224 |
| Three heights (the owner's example) | + high kick (both mitts stacked at the head side) | 6 | 168 | 336 |
| Full, mitts kept | + teep belly pad, knee (pad flat at the belly), elbow (mitt angled), flying knee (chest) | 14 | 392 | 784 |
| Full Thai-pad set | new neutral still holding Thai pads (2 image generations, price not in the doc: quote first) + Thai-pad idle loop + calf, thigh, body, high, belly, knee, elbow | 16 clips + 2 stills | 448 + stills | 896 + stills |

Recommended: Minimal first, one male test clip (body kick) checked before the other three, as in round 3. Expected spend
about 140-170 credits. Then the high kick if the stacked-mitt look is wanted. The Thai-pad set only if the owner wants a
different prop in the trainer's hands; it replaces the idle loop, so it is a bigger change and needs approved stills.

What re-uses existing frames today, no credits:

| Strike | Stand-in | How it looks |
|---|---|---|
| Elbows, spinning backfist, spinning back elbow | hook mitt at head height | Good: trainers do catch elbows on mitts there |
| Superman punch | face mitt (`centerL`, mirrored) | Good |
| High kick, hook kick, question mark kick | raised side mitt + drawn pad over it | Fair: reads as a pad held up by the mitt |
| Teep, knees | low mitt at the belly + drawn belly pad | Fair |
| Flying knee | chin mitt + drawn chest pad | Fair |
| Body kick, low/calf kick | idle trainer + drawn pad beside the ribs / thigh | Weak: the pad floats, the arms do not hold it |

## What the owner decides

1. MMA content: it is wired like Kickboxing with the app's MMA list for now.
2. ~~Whether Kickboxing also gets knees and elbows~~ Decided 2026-12-19: knees yes (lead and rear knee, in the page now),
   elbows no. The app's `DISCIPLINE_STRIKES.kickboxing` still lists no knee: the app side adds it if the builder should offer it.
3. Kick-pad holder art (part D): which version and the credit ceiling. Nothing is spent until then.
4. Camera for the kick disciplines: hidden today. A punch-only camera round inside a kick discipline is possible later,
   but it would not score most of the round.

## Camera rounds (2026-12-21)
The kick disciplines are no longer touch only: `tools/discipline.py` sets `camera:true` for Kickboxing, Muay Thai and MMA and
their blurbs say "Camera or touch.". The scoring is in `tools/camera_track.py` / `tools/camera_track.js`; see
`CAMERA-TRACKING.md` for what each cue accepts and what was (and was not) measured.
