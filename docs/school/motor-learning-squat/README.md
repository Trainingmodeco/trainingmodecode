# Motor Behavior final presentation: Learning the Bodyweight Squat

Sean's class presentation (8 to 10 minutes, 25-point rubric), in the Training Mode colors (trainingmode.co:
#080012 base, #0E0B18 cards, #9D6CFF violet, #F2BE45 gold), with a squat demo built from Sean's live clip and the app's exercise loop.

| File | What |
| --- | --- |
| `Motor_Learning_Bodyweight_Squat_Presentation.pptx` | 13 slides. Slide 3 is one split-screen video (starts on its own, loops) plus a legend of the 5 cues. Speaker notes hold the script. |
| `Script.docx` | The narration, slide by slide, about 1,280 words (around 9 minutes 15 seconds). |
| `squat-split.mp4` | The slide 3 video on its own (19 s, 1920x960, no sound): Sean's live clip on the left, the Training Mode avatar on the right squatting in step with him. On rep 2 both freeze at the bottom while the 5 cue lines and the mid-foot line draw in. |
| `build/` | `narration.py` (script text), `build_deck.py` (demo slide, recolor, notes), `build_script.py` (Script.docx), `make_split.py` (the split video). |

How the sync works: `make_split.py` tracks the height of the orange stripe on Sean's shirt in every frame, turns it into a
squat depth, and picks the avatar frame (`exercise-loops/loops/squats.mp4`, bottom = frame 26) for that depth and direction.
The live clip is the InShot file of 2026-11-30 (15.4 s, 8 reps); it is not kept in the repo.
