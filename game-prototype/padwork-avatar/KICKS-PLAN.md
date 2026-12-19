# Kick Pads: kicks, knees and elbows on the pads (plan, 2026-12-19)

The owner wants the Pad Work round to cover kicks and elbows: the trainer HOLDS a pad, the player strikes it.
Today the page has punch pads (trainer holds mitts) and Kick Checks (the trainer KICKS at the player). This file is
the plan, plus what was built for free: the targets, behind a flag. Touch Test only. Camera scoring of kicks is not
part of this and nothing here says camera tracking is accurate (it has not been measured on real phones).

## A. What exists today (inventory)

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
Superman Punch, Spinning Backfist, Spinning Back Elbow, Question Mark Kick.

## B. Design: the Kick Pads touch round

1. **Where it plugs in.** A new drill `kickpads` (tab KICK PADS) on the same page. The app opens `/pad-work/kickboxing/` for
   Kickboxing and Muay Thai; KICK PADS sits first there, before KICK CHECKS. MMA opens the punch page today; with
   `?discipline=mma` the tab shows there too. Boxing never gets it. The app would add `&discipline=<slug>` to `padWorkSrc`.
2. **Pools follow the app's lists.** Kickboxing: lead/rear teep, low kick, body kick, high kick, switch kick, hook kick
   (10 cues, no knees or elbows: the app's Kickboxing list has none). Muay Thai: + lead/rear knee, lead/rear elbow, flying
   knee. MMA: + knee, elbow, superman punch, spinning backfist, spinning back elbow, question mark kick. Dealt as a
   shuffled deck, no repeat across a deck boundary. A later "mixed" option can add jab/cross between kicks.
3. **Where the trainer holds the pad** (in trainer heights h from the top of the cell; side offset from the body axis):
   low/calf kick: a tall kick pad at 0.70 h (lower thigh), 0.13 h out; body kick: a tall pad at the ribs, 0.45 h, 0.14 h out;
   high kick (hook kick, question mark kick): at head height on the side mitt (about 0.12-0.14 h); teep: a wide belly pad at
   0.50 h on the axis; knee: belly pad at 0.54 h; flying knee: chest pad at 0.27 h; elbows and spins: the hook mitt at head
   height; superman punch: the face mitt.
4. **Side logic, same rule as the punch pads.** Stance picks the limb: orthodox lead = left, southpaw lead = right. A
   right-side strike lands on the trainer's left, drawn on screen right (as `padFor` does for hooks). The hook kick and the
   two spins land on the far side (flipped). Teeps, knees and the superman punch use a centre pad; the hand line names the
   limb: "RIGHT LEG · REAR", "LEFT ELBOW · LEAD", "RIGHT KNEE · REAR".
5. **Cue text.** The big call is the strike name ("REAR BODY KICK!"); the line under it is the limb and lead/rear.
   No new spoken lines (the coach voice rule needs recorded clips in both voices first); a tone marks each call.
6. **Timing.** Kicks, knees and spins get 1.25x the punch window (2.1 s x pace, so 2.6 s at Normal, 4.6 s at Slowest) and
   1.4x the gap after; elbows keep the punch window. The pace slider scales all of it, as for punches.
7. **Scoring (the card only).** The same as a punch pad: a tap on the lit pad before it goes out scores 100 + the streak
   bonus; a miss breaks the streak. The round sends the same `padwork_result` (mode `pad_work`, which the app already
   accepts, plus the discipline); the app works out XP itself, so XP rules do not change. A separate `kick_pads` mode
   would need the app's validator (`MODES`) changed first.
8. **Drawing.** The pad is drawn by the page on the canvas: navy `#0B0F22` fill, gold `#F2BE45` edge, clipped corners,
   two strap lines and a tag (LOW, BODY, HIGH, TEEP, KNEE); a gold flash on a hit; the page's usual lit ring and shrinking
   countdown ring around it. No new raster art.
9. **Hit-testing.** The existing `#target` button is moved over the pad and sized to it (2 x r, r = 0.62 x the pad's
   longer side, at least 58 px), so a tap anywhere on the pad scores and a tap on the far side does not. The low pad sits
   high enough to stay clear of END ROUND on 360x740 and 390x844 (checked).
10. **Camera.** Hidden on KICK PADS. Camera kicks need knees and feet in frame and a kick detector; not in scope.

## C. Built now, free (`tools/kick_pads.py`, `verify-kicks.mjs`)

- `python3 -I tools/kick_pads.py` adds one `<script data-tm="kicks">` block to the six pages (idempotent; run it after
  `app_menu_style.py`, `app_award.py` and `app_embed.py`), plus two one-token edits in the page script that do nothing
  until a kick cue exists (TMSprites reads `active.hold` first; the result's discipline reads `TMKicks.discipline`).
- **OFF by default.** Only `?kicks=1` (or `<html data-kicks="1">`) turns it on; `?kicks=0` turns it off. Off, the block
  returns before it touches anything: no tab, no globals, the kick page still opens on KICK CHECKS. The packaged app copy
  stays off unless the app adds `?kicks=1` to the frame address.
- **The trainer's arms do not hold a kick pad yet.** The existing holder strips stand in: idle for low and body kicks
  (the pad is drawn beside the leg or the ribs), the raised side mitt for high kicks and elbows, the low mitt for teeps and
  knees, the chin mitt for the flying knee, the face mitt for the superman punch. Real kick-pad holder frames are part D.
- See it: serve `dist` (`python3 -m http.server 8000 --bind 127.0.0.1 --directory dist`) and open
  `/kickboxing/?kicks=1`, `/kickboxing/?kicks=1&discipline=muay-thai`, `/?kicks=1&discipline=mma`; add `&embed=app` for
  the app look and `&trainer=female` for the female trainer.
- `node verify-kicks.mjs [dist] [--shots <dir>]`: off by default on four addresses; on, pools per discipline, camera
  hidden and restored; every cue in both stances, both trainers, 360x740 and 390x844: right side, right height, the pad
  centre takes the tap and scores, the mirrored point does not, no overlap with END ROUND; a full round in the app's frame
  sends one result that the app's validator accepts, with the same fields and the same prototype XP rule.

## D. Cost plan for real holder art (nothing spent)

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

## What the owner approves before any generation

1. Which version (Minimal recommended), and the credit ceiling for it.
2. The prop: keep the red mitts (no new stills) or switch to Thai pads (new approved stills first).
3. Whether Kickboxing also gets knees and elbows (the app's Kickboxing list has none today).
4. Whether KICK PADS joins the packaged app copy (flag on) once the art is in; PAD_WORK stays an owner preview.
