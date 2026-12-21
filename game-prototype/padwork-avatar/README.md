# Training Mode · Practice Mode Pad Work (phone framing test)
Practice Mode step 03 after Watch and the Practice Round. This is a private test build, not integrated into apptrainingmode.com. The reusable static file is dist/index.html. Serve with HTTPS (localhost also works). The touch fallback does not require a camera.
 
## Pose and scoring
MediaPipe Pose Landmarker Full (GPU first, CPU fallback; Lite if Full cannot load) detects one person locally. The overlay plots 33 available landmarks; the camera is mirrored only for display. The position shown for a toe is the model's foot-index landmark, not a map of individual toes or fingers. Phone Pad Work requires head, arms and torso only. Knees and feet are optional and may enter or leave frame at any time. The countdown starts without reaching the phone; lost required landmarks pause the timer and discard the current cue without a miss. Full-body requirements are reserved for the separate game. Start roughly 3–6 ft back and use the live coverage indicators; actual distance depends on the camera and available clearance.
 
Southpaw defaults to right lead and left rear. Orthodox swaps the mappings. Lead jab and lead hook, rear cross and rear body shot are explicit cue choices. Cue scoring uses camera-estimated 3D geometry normalized by torso length: wrist travel relative to shoulder, elbow extension/bend, arm height/travel shape, and cue-specific shoulder/hip turn or knee movement. The art mitt is a cue, not a required 2D collision target for camera scoring. The summary displays estimated angular excursion (5th–95th percentiles) for each shoulder, elbow, hip, knee and ankle, plus turn and head motion. Optional measurements remain blank without sufficient visible samples. These are not measured forces, joint limits or form grades. Kicks and finger articulation are not scored. The model can momentarily lose landmarks during fast motion or occlusion.
 
## Integration and QA
Run node verify.mjs from this folder. It checks synthetic landmarks and movement features, not real punch recognition accuracy. Desktop browser smoke verified stance switch/persistence, consent cancel, touch scoring and results. On a real Android phone, record whether basic jabs/crosses/hooks/body shots count appropriately in both stances, whether stationary movement or opposite hands falsely count, and whether play continues when knees/feet leave the frame and pauses/resumes only when required joints leave/re-enter. Compare camera angles and lighting before tuning thresholds. Confirm the hosting Permissions-Policy allows camera in the top-level page. Camera starts after explicit opt-in and stops when the tab is hidden or the round ends. Frames are not recorded/uploaded; pinned WASM and model assets download from listed CDNs.

## Guided camera setup
Camera Round offers optional spoken setup cues and a ready chime; the choice is remembered locally and the header's Sound button can mute it. Speech uses the browser's speech synthesis and may not be available on every device. All directions also appear as text. A mirrored upper-body framing check gives one instruction at a time: step into view, back up, move left/right, or show hands/face. A red frame asks for a correction, yellow asks for a smaller correction or a steady guard, and stable framing turns green. The chime and “Good. Get ready.” lead into a three-second countdown, after which the selected trainer appears. Losing required framing cancels the countdown or pauses an active round; knees and feet remain optional.

## Defense, warm-up, and Recenter
Select DEFENSE to alternate left/right slips, a hook duck, and a jab–cross shell. Pad Work is unchanged. The virtual trainer has six-keyframe reach, hook, and straight clips with continuous interpolation; contact timing is shared with scoring. Outside slip +100, inside slip +50, duck +100, block +75 per punch; a jab/cross that reaches contact before the shell is up costs 50 points. A touch demo provides large controls without camera access. Camera defense estimates lateral and vertical head travel against a per-cue baseline. The block detector checks both hands near the face and bent elbows; it uses the last valid pre-contact sample and ignores late actions. Lost pose coverage pauses play and voids the interrupted cue without a penalty. Scoring thresholds are prototype heuristics, not technique grades.

Camera rounds offer an optional 10-second unscored warm-up before the normal round; Touch Test goes straight to its demo round. Recenter reruns the camera guide and resets the guard baseline without resetting the clock or score. Desktop synthetic tests cover both slip directions, inside/outside scoring, duck, accepted and late guards, score deductions, the warm-up transition, and Recenter. Android camera detection, audio, and framing remain device acceptance checks.

## Direct Defense entry and attack preview
Open /defense/ to land on Defense rather than Pad Work. Preview Trainer Attacks loops the selected trainer's left reach, right reach, hook, or jab–cross without the camera, timer, or score. Both entry pages are identical builds; when editing the standalone build, copy dist/index.html to dist/defense/index.html.

## Combo Round
Choose Combo Round or open /combo/. One 60-second round alternates a pad strike and an incoming defense cue. Clear ATTACK/DEFEND labels mark which action is expected. In Touch Test the pad target and defensive controls are mutually exclusive. Camera mode keeps upper-body framing, scope, the optional 10-second warm-up, and Recenter. Summary breaks out pad hits and defense saves. Combo Round uses the original pixel trainer poses for defensive cues, without the previous experimental arm rig. The existing standalone Defense animation preview is unchanged. Keep dist/index.html, dist/defense/index.html and dist/combo/index.html identical.

## Move Library and registered sprite playback
Open /technique/ or choose Move Library. The male southpaw set has 12 selectable animations at a slowed reference pace or full-speed game pace. The hands/torso reference was used to guide the jab, cross, hooks, uppercuts and high shell. Subtle slips and deeper left/right defense variations are stylized rather than matched frame for frame. The two original source clips are not included in the deployed site assets or engineer ZIP. Uppercuts, shell and directional variants are demonstrations, not new scored input classes. The male trainer’s incoming punches in Defense and Combo Round now use full drawn keyframes synchronized to scoring contact. The female trainer still uses the original pixel poses, not the experimental stretched-arm rig. Asset sheets at /moves/ use 256×448 cells with a common foot anchor at (128,420); prefixed rear-hook mirror frames reuse the base atlas. Keep the four HTML entry files identical.

## Boxing integration
Open /boxing/ (or the existing /combo/ shortcut). Boxing Combo starts with a regular pad call, then runs a defensive exchange and opens one pad for a counter. Counters are shown even after a missed defense, so the participant can practice the response. Slips left/right, duck under the hook, shell against jab–cross, and guarded cover left/right are all scored. Covers check for a high guard and movement down toward the called side; they are a prototype mapping of “defense left/right.” A hidden nose can use another visible pair of head landmarks during a shell only. Camera/pose loss still pauses without scoring that cue. Counters and defense saves are broken out in results. Standalone Pad Work and Defense remain available; Pad Work and Boxing Combo cue both hooks and both uppercuts. Camera detection uses waist-up tracking; knees and feet remain optional and are never required for boxing. For a future kickboxing mode, make knee framing the minimum and require a reliable foot view for any foot-based score; don't mix it into these boxing tests. Keep dist/index.html and the four shortcut copies identical.

## Shuffled Boxing Combo
The Boxing Combo round draws from ten defined two- and three-punch sequences without repeats until the deck cycles. A new round reshuffles and avoids opening with the last round's first combo on the same browser. Each sequence progresses one strike at a time on a lit mitt; active punch and sequence progress stay visible. A shuffled slip, duck, shell, or cover appears after one to three completed combinations, followed by its counter cue. Defense does not interrupt a punch sequence. Lost tracking retries the current punch without penalty. Results include clean combinations. The standalone Pad Work and Defense drills are unchanged. Start the private demo with /boxing/ (the /combo/ shortcut also works).

## Pace and simpler touch controls
Round Pace is a single four-position slider: Slowest (default), Slow, Normal, Fast. Slowest stretches incoming animation and contact timing by 2.35× relative to Normal, and gives counters about twice the response time. Contact sampling, incoming sprite timing, the defense meter, and cue boundaries all follow the selected pace. The 60-second wall-clock round and 10-second warm-up remain the same length. The selection stays on the device. In Touch Test, slips and covers show just left/right, ducking shows one Duck button, and shell shows one Block button per contact. At the two gentle paces a tap may be queued as soon as the cue appears; it still cannot be applied after contact or to a different cue. Camera mode has no defense buttons.

### Camera tracking review
The combined-build review brought over swept fist-edge contact and a per-cue review. The camera still uses MediaPipe for anatomical handedness. Motion assist and red-left/blue-right wristbands are opt-in, local-only, and render an outlined estimate only. Kalman prediction just narrows the pixel search. Neither an estimated point nor a path segment ending in one can score. Only recent measured samples can count toward a hit. Keep body framing, defense scoring, touch, trainer comparison, and hosted assets unchanged. A real Android test under lighting, glove occlusion and crossed hands is still needed; kickboxing camera scoring is not included.

### Kick Check prototype
Open `/kickboxing/` or select **Kick Checks**. The trainer alternates individually illustrated lead and rear kicks; each scored contact aligns with the extension frame. Touch Test accepts only the requested side before contact. Camera Round is an experimental raised-knee check, not kick recognition or a technique grade. Both knees must be visible to start a camera check round; feet can be out of frame, but visible ankles opt into a bent-knee signal. Boxing tracking remains waist-up. The Move Library contains extra illustrated teeps, switch kick, knees, elbows and Fast Hands; these are not camera-scored. The new animation set uses the male trainer only. No original footage is hosted.

### Smoother lead and rear kicks
Each kick adds four standalone in-betweens for lift, half-extension, recoil and lowering. The original peak frame and overall clip timing are unchanged. The render compensates for asymmetric ground anchors and keeps the full kick visible on narrow screens. Both illustrated kicks use the new frames in Kick Checks and the Move Library.

### Strike animation update
The Move Library has extra frames for all 17 strike clips. Kick Checks now uses lead and rear roundhouses, with brand-new chamber, impact and recoil sprites; the switch kick also uses the revised lead roundhouse. Side-kick artwork has been removed. The new in-between sheets load independently, falling back to an original frame before each resource is ready. No scoring, camera rules or clip durations were changed.

### Matched trainer scale and check blocks
Kick Checks, Defense, and Move Library use the same avatar ground line and the original punch animation's standing height. The narrow-screen cap is shared, so changing a move cannot resize the character. The pad targets and camera detection rules did not move. Use **Preview Check Blocks** to inspect the two bent-knee block animations separately from incoming roundhouses; both checks still work in Touch Test and experimental Camera Round.

The male/female selector is for prototype comparison. The female trainer has separate boxing, defense, kick and check animations and uses matching cue/impact timing. When integrating into the app, set `data-profile-avatar="female"` or `data-profile-avatar="male"` on the root HTML element from the already-selected onboarding profile before the script runs. This locks the avatar and hides both prototype comparison controls. No new demographic prompt is needed. The `dist/moves/trainer-parity.json` companion data contains the female clip maps, the extra male check frames and the common floor/standing-height reference. Keep production integration separate from this private rehearsal site.

The female trainer uses the dark burgundy ponytail palette in all animation sheets and pad-holder poses. This is a visual-only refresh; the frame dimensions, transparency, anchors, motion, scoring, and male assets are unchanged.

### Full-sequence trainer comparison
Open `/compare/` to see the male and female trainers animate together, with a shared scrubber, slow/normal pace, restart, and a 27-move playlist. Five direct blocks/checks buttons replay shell (both gloves up), the two one-glove temple covers, or the two outward bent-knee checks. Left/right refer to the trainer's anatomy; lead/rear show the default southpaw pose in comparison. The separate Move Library also contains these five animations. Temple blocks are demonstration clips, not additional camera-scored inputs. Existing Kick Checks and Shell Block scoring are unchanged.

### Embed mode inside the app (2026-12-19)
Inside the app's frame the page drops its own title row and pre-round stats, shows one compact HUD during a round, uses the app's buttons, cards and fonts, and ends with the app's finish pattern and a `padwork_next` hand-off message. Opened on its own nothing changes. See `CHANGES-FOR-APP.md`, `tools/app_embed.py` (run after app_menu_style.py and app_award.py) and `node verify-embed.mjs`.

### One round per discipline (2026-12-19)
The owner: "Don't separate between pad work. Just separate between boxing, kickboxing, Muay Thai, and MMA." The page now runs
ONE Pad Work round, and `?discipline=boxing|kickboxing|muay-thai|mma` decides what it holds: Boxing is the Boxing Combo round
(punch pads, head movement, counters; camera and touch, unchanged); Kickboxing and Muay Thai mix punches with kicks and
knees (Muay Thai also elbows and the flying knee; knees in Kickboxing are the owner's call of 2026-12-19), block or check the trainer's strikes, then counter (touch only, no head movement);
MMA is wired like Kickboxing with the app's MMA list (content not decided by the owner). No drill tabs in the app's frame;
standalone has a discipline picker and the old drills only by address (`?drill=pads|defense|kickcheck`). The trainer holds Thai pads
in these rounds (see the Thai pads section below). Details and the credit estimate for real holder frames:
`DISCIPLINES.md`. Build: `tools/discipline.py` (replaces `tools/kick_pads.py` and its `?kicks=1` flag). Check: `node verify-kicks.mjs`.

### Camera rounds in every discipline (2026-12-21)
Kickboxing, Muay Thai and MMA now have a camera round next to the touch round, and every pad cue of a camera round (Boxing
too) is scored by the shape of the strike the called limb throws (straight, hook, uppercut, body, elbow, knee, teep, kick and
its height against the user's own hip and shoulder lines), with a One Euro filter and body-scale units, instead of the fist
crossing the lit ring. Kick disciplines frame head to feet. Defence keeps its rules. The camera stays optional; touch is
unchanged. Build: `tools/camera_track.py` (after `tools/discipline.py`). Harness and numbers: `CAMERA-TRACKING.md`,
`harness/`. Check: `node verify-camera-rounds.mjs`. The numbers were measured in headless Chromium on the app's own clips,
not on a phone: camera scoring accuracy on phones is unmeasured.

### Thai pads in the kick disciplines (2026-12-20)
In Kickboxing, Muay Thai and MMA rounds the trainer holds Thai pads for the whole round, in the colour of the discipline's tab:
Kickboxing blue, Muay Thai gold, MMA black with white piping. READY (the neutral stance between cues) and the eight strike holds
(LOW, BODY, HIGH, TEEP, KNEE, JAB_CROSS, HOOK, UPPERCUT) are hold-loop strips in `dist/moves/thai/` (8 fps). They are re-drawn
into the frame of the approved stills, so the figure's head-to-feet height, foot baseline and axis match in every clip. The struck pad is the touch target.
Only the selected trainer's 9 strips in the selected colour load (about 2.3-3.2 MB), READY first. Until a strip is in, the state's still stands in.
A kick round never shows the red mitts or the old drawn kick shield. Boxing keeps its red-mitt strips. Build: `tools/discipline.py`, which runs
`tools/thai_clips.py` (it rebuilds the strips only when the keyed clips change). Check: `node verify-kicks.mjs`. The cue-to-hold map
and the clip notes are in `THAI-PAD-HOLDERS.md`.

### Trainer STARTER and FAIL animations (2026-12-20)
- **STARTER:** once per session, on START of a touch round, before the count-in. The male trainer cracks his neck and raises the pads; the female trainer hops and raises them.
- **FAIL:** when a round ends badly (stopped after 5 to 30 s, or 6 or more calls under 40% accuracy). The trainer drops the guard, shakes his head, throws a pad and walks off.
- **FAIL_CAMERA:** once per session, on the 3rd fail in a row or 1 in 5 fails. The pad hits the glass, which cracks with a thud.

In Kickboxing, Muay Thai and MMA they are short clips of our avatar acting out the owner's own phone videos, in the discipline's pad colour; in Boxing both trainers have their own red-mitt clips (2026-12-21, `BOXING-ART.md`). The still-based version is the fallback (reduced motion, or a clip still loading). The result message is sent unchanged before the animation; tap to skip.
Build: `tools/intro_fail.py` (run by `tools/discipline.py`). Check: `node verify-intro.mjs`. Details: `INTRO-FAIL-ANIMATIONS.md`, sections 6 (stills), 7 (video-reference clips) and 10 (Boxing).

Boxing, both trainers: the OVERHAND and LEAD BODY HOOK pad cues with their own hold loops, and the trainer's hook swing as the art of the duck and cover defence entries (2026-12-21). Build: `tools/boxing_holds.py` (run by `tools/discipline.py`). Check: `node verify-boxholds.mjs`. Details: `BOXING-ART.md`.
