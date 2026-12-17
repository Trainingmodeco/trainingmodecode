# PROJECT BRIEF — "TRAINING MODE: PAD WORK" INTERACTIVE PROTOTYPE
> Self-contained handoff brief for an external engineer (no repo access
> assumed). Issued 2026-12-18 for a parallel build-off against the
> in-house v0.2 prototype. Judge by the acceptance criteria in §5.

Fitness brand: Training Mode (training app + upcoming beat-'em-up
game). This prototype = "Practice Mode Stage 2": Stage 1 the user
watches a technique video; Stage 2 they throw the strikes for real at a
virtual pad holder, tracked by the phone camera.

## 1. Deliverable
Single-file HTML prototype (vanilla JS preferred, no build step),
Chrome on Android + desktop. A pixel-art trainer stands centered
(~80% of screen height) holding focus mitts, calls strikes ("JAB!",
"CROSS!", "HOOK!", "BODY!"); the user's REAL punches, seen through the
front camera, hit glowing targets anchored to the trainer's pads.
60-second round, then results.

## 2. Tracking tech (required)
- Google MediaPipe Pose (Apache-2.0) or TensorFlow MoveNet via CDN;
  track both wrists (MediaPipe landmarks 15/16).
- ALL processing on-device. No video recorded, stored, or uploaded,
  ever; frames analyzed and discarded in real time.
- Consent-first: an ACCEPT modal explaining the above appears BEFORE
  the camera activates. A no-camera TOUCH TEST mode (tap the pads) runs
  the identical game loop as an equal option.
- Known gotchas (solve them): (a) camera feed is object-fit:cover and
  mirrored — landmarks are in VIDEO space, so apply crop-aware
  scale/offset + mirror before comparing to screen-space targets, or
  detection silently misses; (b) do not gate hits on raw speed alone —
  reliable rule: wrist ENTERS the zone with real motion, OR moves fast
  while inside it; hovering never counts; (c) show a
  "TRACKING / SEARCHING" indicator (phone propped, 1-2m back, hands in
  frame).

## 3. Game loop
Consent -> mode select -> 3-2-1 -> 60s round: random calls every
~1.5-2.5s; each call raises the matching pad (left/right; BODY drops it
low) and spawns a shrinking timing ring on that pad (~1.6s window).
Hit = score (base + speed bonus + streak bonus) + impact flash +
trainer catch reaction + grunt ("CRISP!", "AGAIN!"); miss = streak
reset + bark ("TOO SLOW.", "HANDS UP."). End: bell -> results (hits,
accuracy %, best streak, XP) framed as a VERIFIED training session.

## 4. The two avatars (art spec — build both)
- MALE TRAINER: athletic Black man, brown skin, short black curly fade,
  subtly glowing violet eyes, black sleeveless hoodie with small gold
  "T" emblem, black joggers with gold side stripe, red focus mitts.
- FEMALE TRAINER: athletic Black woman, brown skin, long black ponytail
  with gold tie, subtly glowing violet eyes, confident smirk, black
  cropped sleeveless top with gold "T" emblem, black joggers with gold
  stripe, visible abs, red focus mitts.
- STYLE: crisp pixel art, anime/shonen anatomy ~7-head proportions
  (NOT chibi). Rendering target: Vampire Hunter D: Bloodlust elegance x
  Attack on Titan intensity x Berserk weight — delivered as chunky
  16/32-bit pixels (Scott Pilgrim / TMNT Shredder's Revenge
  readability). Thick single-color black outlines, flat fills with two
  shade steps, hard neon-violet rim light. STRICT PALETTE: bg #080012,
  gold #FDE047, violet #A855F7, red #EF4444 (pads only), deep brown
  skin tones, black fabric. No other hues.
- ANIMATION: deliberately limited, Speed Racer energy — choppy is the
  style: blink (2fr), idle sway (2-4fr), raise pad L/R/low (1-2fr
  each), catch flash (1-2fr), grunt (mouth opens 1fr — minimal anime
  mouth, no western lip-sync), optional reach-grab tease (2fr).
  ~12-16 drawings per character.

## 5. Acceptance criteria ("done")
1. Real Android phone: jabs/crosses register reliably at 1-2m; casual
   movement does NOT false-trigger.
2. Touch mode plays the full identical round.
3. Consent modal precedes any camera use; zero network calls carrying
   camera data (verifiable in DevTools).
4. Trainer centered, ~80% screen height; pads are the target anchors.
5. Both avatars present (selectable or swappable).
6. ~30fps on a mid-range phone; single HTML file; palette respected.
