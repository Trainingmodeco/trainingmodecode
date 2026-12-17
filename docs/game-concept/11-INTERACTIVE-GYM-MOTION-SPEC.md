# THE GYM — Interactive Motion Training Spec (v0.1)
> Founder concept 2026-12-17 (from IG brainstorm w/ Jayway). Camera-based
> interactive training for the GAME and, later, the APP. Scheduled per
> master-plan rule 10: spec now, tech spike ~Q2 2027, build Q4 2027/2028.
> Does NOT touch the January–March beat 'em up milestones.

## Concept
"THE GYM" — an interactive mode reachable before or any time during the
game. Phone or TV play (phone camera = sensor; TV = display via
casting). Three sections:
1. PAD WORK — button version (rhythm taps, ships with core game) OR
   camera version: throw real punches at on-screen pad targets held by
   our pixel-art trainer; streaks, tempo, scoring (ref: "Boxer Perfect"
   style reels, done in TM house style).
2. SPARRING — interactive reaction sparring: opponent telegraphs, user
   slips/counters with real movement (or buttons). Full-body incl.
   kicks when camera distance allows (Dance Central/Kinect setup —
   phone ~2m back, full body in frame). Differentiator per Jayway.
3. CLASSES — follow-along workout classes led by THE INSTRUCTOR: bald
   parody trainer, furious that everyone says he looks like a certain
   one-punch hero, deeply insecure about the hair (knockoff-gag system,
   00-MASTER-CONCEPT). Natural crossover with the app's ONE HUNDRED
   concept drop. More follow-along accuracy = more points.

## Rest of game unchanged
Core remains the beat 'em up arcade with interactive sections — THE GYM
is a hub mode, not a pivot.

## Technology (all on-device)
- Pose estimation in browser/app: MediaPipe Pose / TensorFlow MoveNet
  (~30fps on modern phones, WebGL/WASM). 33 keypoints.
- Punch detection = wrist keypoint velocity + direction + target-zone
  crossing; kicks = ankle/hip keypoints (full-body framing required);
  rep counting + tempo matching for classes.
- No special platform access needed: standard OS camera permission +
  store privacy disclosures. (Corrects earlier assumption.)
- Already-proven sibling in app code: micStrikeDetector.js (bag hits by
  sound). Camera is the visual analog of the same verify-real-effort
  pattern.

## Privacy rules (non-negotiable, founder-set)
- 100% on-device processing. No video recorded, stored, or uploaded —
  frames analyzed and discarded in real time. This is architecture, not
  just policy; keeps store disclosures clean.
- Disclaimer at first launch + explicit ACCEPT modal before camera ever
  activates. Camera modes always optional; button versions are equal
  citizens. (Founder already held off on camera/sound in the app for
  privacy — this design answers that.)

## XP & ecosystem
- Tracked reps/accuracy earn points; the more you train, the more you
  earn — same law as the app.
- KEY: motion tracking IS anti-cheat. Camera-verified effort = validated
  XP → feeds fighterProfile → stronger game character. Strongest
  validation signal in the ecosystem; integrates with xp-rules
  (validation_failed = 0) when it reaches the app.
- Game-side: GYM points feed game XP/cosmetics (per load-minigame
  economy guardrail: fighter STATS stay app-training-driven).

## Phasing
- NOW: this spec. JAN–MAR: untouched core milestones.
- ~Q2 2027 TECH SPIKE (2–3 days): browser page, MediaPipe, count jabs +
  pad-target hits on founder's phone. Proves feasibility + perf.
- Q4 2027: prototype PAD WORK camera version inside the game.
- 2028: SPARRING + CLASSES + app-side verified-XP integration.

## Open questions
- TV flow: casting UX (phone camera + TV display) vs smart-TV app later.
- Instructor name (parody-safe) + class content reuse from app drops.
- Min device spec / fallback when pose fps too low (auto-offer buttons).

## Rough prototype estimates (founder-requested 2026-12-18; solo+Claude, part-time)
- PAD WORK: skeleton ~15-25h (1 focused week / 2-3 wks part-time);
  TM-style prototype ~40-60h (4-6 wks); app Practice-Mode integration
  +1-2 wks. APP GETS THIS ONE (founder decision) — Practice Mode is the
  natural home (teaches strike -> throw it for real -> verified XP).
- FITNESS/CLASSES: rep-counting skeleton ~25-40h (3-4 wks); usable class
  prototype ~6-8 wks (content is the long pole; app programs reusable).
  GAME-side.
- SPARRING/SHADOWBOX: boxing-only skeleton ~2-3 months; all four
  disciplines + reactive opponent 4-6+ months. Hard part = strike
  CLASSIFICATION, not the opponent AI (state machine). Boxing first,
  disciplines as content expansion. GAME-side, last.
Order: pads -> fitness -> sparring.
