# ANIMATION SPEC — sprites & frames
## Canvas & scale (v2 target)
Internal res moves 480x270 → 960x540 when real sprites land. Character
target height ~120–140 px (SF Alpha/SoR4 class). Export: transparent PNG
horizontal strips, 1 row per action, constant cell size, feet-center
pivot identical in every cell. Name: tm-male_<action>_<frames>f.png.

## Frame budget per action (male first; female reuses counts)
idle 6 · walk 8 · run 6 · turn 2 · dodge-step 4 · block 2 (in/hold) ·
jab 4 · cross 5 · lead-hook 5 · rear-hook 5 · uppercut 6 · body 4 ·
roundhouse 7 · teep 5 · low-kick 5 · knee 5 · hit-light 2 · hit-heavy 4 ·
knockdown 5 · getup 4 · KO 6 · victory 8 · gassed-idle 4.
January needs ONLY: idle, walk, jab, cross, hit-light, block (~27 cells).

## Rules
AI (PixelLab/GPT) output = first pass only; every shipped frame is
hand-cleaned in Aseprite to the locked palette (see 05-ART-PROMPTS.md
PixelLab section + chibi-drift fixes). Impact frames get 1–2 smear/
stretch cells. Anticipation ≥ 2 frames on heavy attacks (telegraph rule).
