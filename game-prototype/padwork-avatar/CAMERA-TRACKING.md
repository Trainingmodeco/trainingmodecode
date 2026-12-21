# Pad Work camera tracking in every discipline (2026-12-21)

The owner (2026-12-21): "Just checked pad work and it only has the touch but not the camera mapping, please make sure that is
in. Optimize the camera to map to the user to the highest quality, surpass what we already started. Merge with the new moves
and strikes for each avatar and discipline."

**What this is NOT:** a claim that camera scoring is accurate. Nothing here was measured on a phone, in the owner's room, in
their lighting or clothes. Every number below was measured in headless Chromium on a Linux container (4 CPU cores, no GPU,
MediaPipe on its CPU path) on a small set of clips cut from the app's own videos, with rep labels made by eye. Read them as
"the code does what it says on this footage", not as accuracy on a phone.

## 1. What the tracker was (audit of the prototype branch before this change)

- **Model:** MediaPipe Pose Landmarker **Full**, pinned build `0.10.22-rc.20250304`, self-hosted (`dist/vendor/mediapipe`,
  `dist/models`). GPU delegate first, then CPU, then the **Lite** model on CPU. VIDEO mode, one person, detection 0.55,
  presence and tracking 0.5. The model and runtime load only after the player accepts the camera box (lazy, already).
- **Input:** `getUserMedia({facingMode:'user', width/height ideal 640, frameRate ideal 30, max 30})`; every new video frame
  is sent to the model (at most one per 16 ms). The preview is mirrored for display only; MediaPipe's anatomical left/right
  is used for scoring.
- **Punches (Boxing only):** `cameraPunchContact` scores a cue when the fist marker (wrist pulled toward the finger points)
  is swept **through the lit ring on screen** (the trainer's mitt), with motion checks: elbow opening, screen reach,
  world-depth gain, at least 2.6% of body scale per frame. Scale = shoulder width or 0.85 x shoulder-hip distance in
  pixels. An optional motion assist (patch search, optional coloured wristbands) only draws estimates; they never score.
- **Head movement:** `defensePose` + `classifyDefense`: head offset from a guard read at the cue, in torso lengths
  (slip >= 0.20 sideways, duck >= 0.24 down, cover = shell plus a dip to the called side); shell = both wrists within 0.54
  torso of the face with elbows bent under 137 deg. Sampled 175 to 20 ms before the trainer's contact.
- **Checks (Kick Checks drill):** `kneeReading`/`classifyCheck` on the world landmarks: the called knee rises >= 0.28
  torso, more than the other knee by 0.21, bent under 152 deg.
- **Framing:** a red/yellow/green guide (step into view, back up, move left/right, show hands/face; for Kick Checks also
  knees and feet), 760 ms steady before the count-in. Lost upper-body landmarks pause the round; a cue whose hand was never
  seen counts as "not tracked", never as a miss.
- **Smoothing:** none on the landmarks (a Kalman filter only centres the motion-assist search).
- **Disciplines:** Kickboxing, Muay Thai and MMA were touch only on purpose (`camera:false` in `tools/discipline.py`):
  nothing scored kicks, knees or elbows.
- **What reaches the app:** a counts-only `padwork_result` message (`input: 'camera'|'touch'`, `cameraVerified`, called,
  landed, seconds ...), validated by `components/training-mode/data/padworkResult.js` on the app branch. No picture, no
  landmark.

## 2. What it is now

`tools/camera_track.js` (put into the pages by `tools/camera_track.py`, a `<script data-tm="track">` block, 17 KB, 7 KB
gzipped):

- **Every pad cue in a camera round, in all four disciplines, is scored by the shape of the strike**, not by where the fist
  lands on screen. The tracker taps the page's own pose results (no extra model run), puts the landmarks in a square image
  space divided by the user's own torso length (distance from the phone does not move a threshold), smooths them with a
  **One Euro filter** (still poses stop jittering, fast strikes pass with little lag), drops landmarks under 0.5 visibility,
  keeps a slow "rest" (guard) position per limb, and reports a strike when a limb leaves its rest by more than its
  threshold (arm 0.55, leg 0.42 torso lengths, with a minimum speed) and turns back or stops. The strike's shape at its peak:
  - arm: **straight** (elbow >= 144 deg in 3D), **hook** (bent), **uppercut** (the fist rises more than it travels sideways,
    elbow bent), **body** (fist ends low on the torso, or the user dropped their level), **elbow** (arm folded, the elbow
    travels more than the fist), **overhand** (reserved; the overhand cue also takes a straight or a hook);
  - leg: **knee** (the knee rises >= 0.45 torso, leg bent), **teep** (the ankle rises >= 0.55 torso with the leg extended,
    little sideways travel), **kick-low / kick-body / kick-high** (the ankle rises >= 0.45 torso; height from the ankle's
    peak against the user's own hip and shoulder lines).
  - Hands that come up from below the chest to the guard are not a strike (this removed every false strike in the stance
    footage).
- **Which shapes a cue accepts** (`ACCEPT` in `camera_track.js`): jab/cross/superman: straight. Hooks: hook. Uppercuts:
  uppercut. Body shot (Boxing BODY, the cross to the body): body or straight. LEAD BODY HOOK (#148): body or hook. OVERHAND
  (#148): overhand, straight or hook. Elbows: elbow, hook or uppercut. Knees and flying knee: knee or teep. Teeps: teep,
  knee, low or body kick. Low kick: low or body. Body kick and switch kick: any height. High, hook and question-mark kick:
  high or body. Spinning backfist: straight, hook or overhand. The cue must be thrown by the called limb (lead/rear from the
  stance, anatomical left/right from the model). A cue the table does not know (a future name) falls back to the old rule.
- **Defence keeps the page's own rules** (slip, duck, shell, cover, check): the harness found no gain in replacing them
  (an image-landmark check tried here scored 1 of 2 where the page's rule scored 2 of 2). A **hook swing** (#148, when it
  lands) is answered by a duck or a cover.
- **Kickboxing, Muay Thai and MMA have a camera round:** START CAMERA ROUND next to the touch button, the copy says "Camera
  or touch.", the camera box shows the head-to-feet tip, the framing guide asks for knees and feet (the Kick Checks guide,
  with its tip reworded "Step back until your whole body is in the frame, head to feet"), the status line says "kicks", not
  "Kickboxing". Pace helper text: "Regular practice pace." (it said boxing in every discipline). No spoken line was added:
  the framing prompts the optional setup voice reads are unchanged; only their on-screen tips changed.
- **App copy layout:** during camera setup and a camera round the joint read-out sits under the ring; the ring now gives up
  that height, so the screen no longer scrolls (it ran 14 px over at 390x844 and 42 px at 360x640, in Boxing too).
- **Unchanged:** the model and its options, the lazy load, the result message and its fields (the app's validator passes),
  the Thai-pad trainer art and pad colours, touch rounds, the consent box, the pause on lost tracking, "not tracked" cues.

## 3. The harness (`harness/`)

1. `harness/extract.mjs` runs the page's own pinned MediaPipe build (`dist/vendor`, `dist/models`, the page's options) in
   headless Chromium on video files, frame by frame in VIDEO mode, after cropping each clip to a 9:16 portrait window around
   the person scaled to 360x640 (what a phone held upright gives the page). It saves the landmarks and the ms per frame.
2. `harness/labels.json` lists each labelled rep: peak time, cue name, anatomical side. Times were proposed from raw landmark
   peaks (`harness/propose.mjs`) and kept only where a person saw the rep on a contact sheet with the landmarks drawn
   (`harness/sheet.py`). Reps that could not be told apart by eye are marked unconfirmed and reported apart.
3. `harness/evaluate.mjs` reads the code under test out of `dist/index.html` itself (the old functions from the main
   script, the new `TM-TRACK` block) and plays each rep as the round would: the cue goes up 700 ms before the rep's peak and
   stays up for the page's window at Normal pace (2100 ms; kicks, knees and spins 2625 ms), cut 300 ms before the next rep.
   - detected = the cue would have been credited; latency = credit time minus the labelled peak;
   - false positive = a **decoy cue** (every other cue of the discipline on either side, and the same cue on the other side)
     placed on the same window would also have been credited; in the stance clips every cue is tried every 1.5 s;
   - **before** (old rule) is run with the ring placed exactly where the punching fist peaks ("ideal aim"), its most
     favourable case; its decoy asks whether the other hand would have been credited on that same ring;
   - defence reps use the page's own rule (unchanged).
   `--set name=value` changes a tuning value for a sweep.
4. `verify-camera-rounds.mjs` runs both stages on five clips and a live Muay Thai camera round (section 6).

**Footage.** Only video we already hold, read locally with `git show origin/app:public/static/...`; nothing downloaded,
nothing uploaded, no clip committed:
- the owner's gym clips (`public/static/practice/shadow/boxing-*.mp4`, `practice/calls/*`, `practice/rear-*.mp4`,
  `practice/lead-shuffle-knee.mp4`): a real person, whole body, but **filmed from the side or at an angle**, punching across
  the frame, not at the camera as a player does at a phone. The kick/knee/elbow tutorials are edited (cuts, zooms,
  close-ups with the feet out of frame).
- the violet exercise loops (`public/static/exercise-loops/*.mp4`): pose detection **does** work on them (landmarks found
  in 100% of frames on 13 of 14 loops; `alternating-checks` 0%), but the figures are side-on and MediaPipe often swaps their
  left and right, and their gloved hands often fall under the page's 0.49 visibility gate (the live round could not start on
  them: "Bring both hands into view"). Their reps are scored with either side allowed and reported as "stylised".

## 4. Numbers (full model, 74 labelled reps on 23 clips)

Machine: headless Chromium (Playwright build), Linux container, 4 cores, no GPU (MediaPipe CPU / WASM SIMD).

| strike | clips | reps | before: detected | before: false pos. / decoys | after: detected | after: missed | after: false pos. / decoys | latency before | latency after | shapes seen (after) |
|---|---|---|---|---|---|---|---|---|---|---|
| JAB | 1 | 4 | 3 (75%) | 0 / 16 | 4 (100%) | 0 | 0 / 60 (0%) | -133 ms | 200 ms | straight:4 |
| CROSS | 1 | 6 | 6 (100%) | 8 / 24 | 6 (100%) | 0 | 1 / 90 (1%) | -167 ms | 133 ms | straight:10 body:2 |
| HOOK (lead) | 1 | 2 | 2 (100%) | 5 / 10 | 2 (100%) | 0 | 5 / 30 (17%) | 67 ms | 300 ms | hook:4 |
| REAR HOOK | 1 | 3 | 2 (67%) | 10 / 15 | 3 (100%) | 0 | 0 / 45 (0%) | -200 ms | 134 ms | hook:4 |
| BODY (cross to the body) | 1 | 3 | 3 (100%) | 12 / 12 | 3 (100%) | 0 | 7 / 42 (17%) | -233 ms | 100 ms | hook:1 straight:4 |
| LEAD BODY HOOK (#148) | 1 | 3 | no camera | — | 0 (0%) | 3 | 0 / 42 (0%) | — | — | none |
| LEAD OVERHAND (#148) | 1 | 5 | no camera | — | 3 (60%) | 2 | 15 / 60 (25%) | — | 133 ms | straight:3 |
| REAR OVERHAND (#148) | 1 | 3 | no camera | — | 3 (100%) | 0 | 18 / 36 (50%) | — | 33 ms | hook:3 |
| LEAD UPPERCUT · unconfirmed | 1 | 2 | 1 (50%) | 0 / 10 | 0 (0%) | 2 | 2 / 36 (6%) | -133 ms | — | body:2 |
| REAR UPPERCUT · unconfirmed | 1 | 2 | 2 (100%) | — | 0 (0%) | 2 | 5 / 32 (16%) | -67 ms | — | hook:1 |
| SLIP LEFT (page rule, unchanged) | 1 | 1 | 0 (0%) | 2 / 3 | 0 (0%) | 1 | 2 / 3 | — | — | |
| SLIP RIGHT (page rule) | 1 | 1 | 0 (0%) | 1 / 3 | 0 (0%) | 1 | 1 / 3 | — | — | |
| DUCK (page rule) | 1 | 4 | 4 (100%) | 4 / 12 | 4 (100%) | 0 | 4 / 12 | — | — | |
| SHELL / BLOCK (page rule) | 1 | 4 | 3 (75%) | 0 / 12 | 3 (75%) | 1 | 0 / 12 | — | — | |
| idle: stance and bounce (2 clips, 28 s) | 2 | 0 | — | — | — | 0 | **0 / 702 (0%)** | — | — | |
| ROUNDHOUSE (rear, any height), real, edited | 1 | 4 | no camera | — | 2 (50%) | 2 | 39 / 96 (41%) | — | 100 ms | kick-high:1 step:4 knee:1 lift:1 teep:1 |
| REAR KNEE, real, edited | 1 | 2 | no camera | — | 2 (100%) | 0 | 8 / 60 (13%) | — | 100 ms | kick-low:1 knee:3 |
| LEAD (shuffle) KNEE, real, edited | 1 | 3 | no camera | — | 2 (67%) | 1 | 13 / 90 (14%) | — | 233 ms | step:4 knee:2 |
| KICK (any) · stylised | 1 | 3 | no camera | — | 3 (100%) | 0 | 13 / 42 (31%) | — | 100 ms | kick-high:1 step:3 kick-body:2 |
| KNEE · stylised | 2 | 6 | no camera | — | 0 (0%) | 6 | 24 / 160 (15%) | — | — | step:17 lift:4 |
| LEAD TEEP · stylised | 2 | 2 | no camera | — | 0 (0%) | 2 | 5 / 38 (13%) | — | — | step:2 kick-high:1 |
| REAR TEEP · stylised | 2 | 2 | no camera | — | 2 (100%) | 0 | 4 / 38 (11%) | — | -100 ms | teep:1 knee:1 kick-body:1 |
| REAR KNEE · stylised | 1 | 1 | no camera | — | 1 (100%) | 0 | 0 / 30 (0%) | — | -66 ms | teep:2 |
| CHECK · stylised (page rule) | 1 | 2 | 2 (100%) | — | 2 (100%) | 0 | — | — | — | |
| CHECK · stylised · unconfirmed (page rule) | 1 | 2 | 2 (100%) | — | 2 (100%) | 0 | — | — | — | |
| REAR KNEE · stylised · unconfirmed | 1 | 2 | no camera | — | 2 (100%) | 0 | 6 / 52 (12%) | — | 34 ms | knee:3 |
| LEAD ELBOW · stylised · unconfirmed | 1 | 2 | no camera | — | 1 (50%) | 1 | 0 / 48 (0%) | — | -500 ms | hook:3 |

Total: before 30 of 74 reps (41%; the kick disciplines had no camera), after 50 of 74 (68%); after, 172 of 1859 decoy
cues (9%) would also have been credited, most of them in the kick rows (a teep or knee call during a kick, the lenient
height rule) and the overhand rows.

**The old rule's "before" column is its best case** (the ring exactly where the fist peaked); on a phone the player must
also aim at the trainer's drawn mitt, which the new rule does not ask. Its negative latencies come from the ring's radius
(the fist enters it before the peak).

**Full vs Lite model** (same 40 reps on 13 clips, same code): Full 35/40 detected (88%), 58/1257 decoys credited (5%),
0/702 in the stance clips, **42-50 ms per frame** median; Lite 26/40 (65%), 130/1257 (10%), 32/702 in the stance clips,
**29-33 ms per frame**. The page keeps Full (GPU first, Lite only as the last fallback). The Heavy model was not tried (not
in the repo; ~30 MB more to download, slower).

**One Euro filter on vs off** (punch rows): with the filter, false credits on the decoy cues were cross 1/90, lead hook
5/30, rear hook 0/45; with the raw landmarks 31/90, 19/30, 27/45, at a latency gain of about 100-170 ms. The filter stays.
Other sweeps (`--set`): the arm threshold at 0.45 finds 4 more reps overall but credits 29 more decoys; 0.65 loses 1 rep;
the leg threshold and the minimum speeds barely move the numbers on this footage.

Latency on a phone adds the camera and the model: at 30 fps with the GPU delegate, expect the credit a few frames after the
peak plus the times above; on the CPU path (this container) the live page got about 5 to 6 pose results a second while also drawing, far fewer than a phone's GPU path should give (not measured).

## 5. Weak, guessed or unmeasured, strike by strike

- **Straight punches thrown AT the camera:** not measured. All jab/cross footage is side-on or angled. A punch toward the
  phone shortens in 2D; the straight/hook split then rests on the model's 3D elbow angle. Test first on the phone.
- **Hooks vs straights:** measured on 5 hooks only; the split is the 3D elbow angle at 144 deg (rear hooks peaked at
  137-143, crosses at 148-162: a thin margin).
- **Uppercuts:** not confirmed by eye on any clip; 0 of 4 found. Weak.
- **Body shots:** the footage's body cross keeps the fist at the shoulder line (the drop is in the legs), so a body cue
  also takes a straight (BODY) or a hook (LEAD BODY HOOK). The lead body hook was found 0 of 3. Guessed.
- **Overhands (#148):** lenient (straight or hook also counts): 6 of 8 found, but many decoys are credited too.
- **Elbows:** 2 unconfirmed stylised reps, 1 found. Essentially unmeasured.
- **Spinning backfist, spinning back elbow, superman punch:** no footage; scored by the rear arm's straight/hook/elbow shape.
  Guessed.
- **Kicks:** 5 of 7 found (any height); the heights (low/body/high) have **no labelled footage**, so a call takes its own
  height and the next one. Hook kick, question-mark kick and switch kick: no footage.
- **Teep vs knee:** from the front a teep's foot comes at the camera, so it can look like a knee; the harness saw one teep
  read as a knee and one knee read as a teep. **Either one counts for the other.** Rear teep 2/2, lead teep 0/2 (stylised).
- **Knees:** real-person knees 4 of 5; stylised side-on knees 0 of 6 (MediaPipe swaps their legs).
- **Flying knee:** no footage; scored as a knee by either leg's shape.
- **Checks, shell, slips, duck, covers:** the page's rules, unchanged. Slips 0 of 2 on this footage (the reason was not
  looked into; the old and new builds share the rule), ducks 4 of 4, shell 3 of 4. Hook swing (#148): duck or cover, untested.
- Not measured at all: real phones, front cameras, GPU delegate, lighting, loose or dark clothing, gloves, distance, a small
  room, a second person in frame, a southpaw player (the footage is orthodox), the female trainer (the trainer art does not
  change scoring).

## 6. Checks (`node verify-camera-rounds.mjs`)

Part A, the harness on five of the owner's clips: jab, cross and rear hook >= 75% detected, a knee found, nothing credited
while the person stands in stance. Part B, a live Muay Thai camera round in Chromium with a fake camera (the owner's stance,
jab, rear roundhouse and knee clips cut to a portrait window): START CAMERA ROUND offered, the menu copy, **no camera request
and no model download until START CAMERA ROUND and the consent box**, none for a touch round, the head-to-feet tip, the
round starts and gets every pose result, no request off the page's server and no fetch or beacon to another origin during
the round, a camera result with the same fields, the camera stops at the end, no scroll in the app copy at 360x640, 390x844
and 412x915, and a refused camera or a missing model falls back to the menu with touch working. `--video out.mp4` records
the round. The existing checks still pass: `verify.mjs`, `verify-kicks.mjs` (its "camera only in Boxing" check now expects
the camera in every discipline), `verify-intro.mjs`, `verify-embed.mjs`, `verify-subpath.mjs` on the app package.

## 7. For the owner

**Test on the phone** (Chrome, the app copy): Muay Thai and Boxing camera rounds; phone propped up, 2-3 m back, whole body
in frame; throw each call at the phone in both stances; note calls that did not count and strikes that counted for the wrong
call; also stand still in guard for a round (nothing should count) and bounce on your feet.

**To film for the harness** (phone on a stand at chest height, portrait, facing you, whole body head to feet in frame with
room above the head, 2-3 m back, normal room light; 5 reps per strike, then the same with the other stance; a short pause
between reps):
jab, cross, lead hook, rear hook, lead uppercut, rear uppercut, body shot (rear), lead body hook, lead and rear overhand,
lead and rear elbow, lead and rear knee, flying knee, lead and rear teep, low kick, body kick and high kick on each leg,
switch kick, hook kick, the bent-knee check on each leg, shell, slips left and right, duck, covers left and right, and
30 s of just standing and bouncing in guard. Drop the clips in a private folder; run `harness/extract.mjs`, label with
`harness/propose.mjs` + `harness/sheet.py`, then `harness/evaluate.mjs`. Nothing needs to leave the machine.

**Download size:** the tracking code adds 17 KB (7 KB gzipped) to each page. The model and runtime were already in the
package and still load only when a camera round starts (Full model 9.4 MB, WASM 9.6 MB, Lite 5.8 MB only as a fallback).

**Google Play Data safety:** the camera should get a line in `docs/store/DATA-SAFETY.md` on the app branch (a later app PR):
"Camera (Pad Work camera round, optional): frames are processed on the device by the bundled pose model; no frame, picture or
landmark is stored or sent; only the round's counts go to the app." What was checked in the page: it has no `fetch`,
`XMLHttpRequest`, `sendBeacon` or `WebSocket` call; its only `postMessage` sends the counts-only result (and the next-step
choice) to its own origin; the MediaPipe bundle's only fetches load its own model and WASM from the page's server;
`getImageData` is used only by the opt-in motion assist, on the device; `localStorage` holds settings only (pace, stance,
trainer, sound); the live check saw no request off the page's server and no fetch or beacon to another origin during a
camera round. The Android wrapper's camera permission declaration is a question for the upload (to verify then).
