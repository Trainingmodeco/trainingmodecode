# Training Mode motion platform: initial assessment and plan (22 Dec 2026)

Status labels used throughout: **WORKING** (built and tested in this repo), **NEEDS WORK** (exists, not good enough yet),
**EXPERIMENTAL** (exists, labelled experimental, or only tested on desktop / generated footage), **FUTURE** (does not exist).
Nothing here claims camera accuracy on real phones. That has not been measured (one owner phone test passed for round start, screen-on and result card only).
All numbers marked "est." are my estimates, not measurements.

Docs are written for the founder. Implementation has not started. No code was changed for this document.

---

## 1. Understanding of the concept

One shared **motion engine** (camera in, standard movement events out) feeding three games that differ only in what they do with the events:

| Phase | Game | The engine is used for | Player's job |
|---|---|---|---|
| 1 | Pad Work (exists) | strikes, defence, kick checks, stance | react to a trainer's calls |
| 2 | Fitness Rush | rep counting, exercise phases, cadence | follow a coach's exercise commands |
| 3 | Full Sync (beat 'em up) | the same events become game *inputs*, next to touch / keyboard / pad | fight, and switch from buttons to the body mid-level |

The platform idea is sound. The risky parts are not the games. They are (a) one phone camera cannot measure depth, so some moves are guessed from 2D,
(b) latency, and (c) a part-time solo build. The plan below is built around those three.

## 2. Feasibility by phase

| Phase | Feasibility | Why |
|---|---|---|
| 1 Pad Work | **High**. Already running. | The trainer calls a move; the player only needs to reach a target or hold a pose. That is much easier than free recognition. |
| 2 Fitness Rush | **Medium-high** for standing exercises, **medium** for floor, **low** for burpees. | Rep counting by joint angle state machine is a solved pattern. Floor work needs a different camera position. |
| 3 Full Sync, guided combat | **Medium**. | Prompted moves = the same trick as Phase 1. Needs the game engine and combat system, which do not exist. |
| 3 Full Sync, free combat | **Low-medium, postpone.** | Recognising any move at any time from one 2D camera, in about 150-250 ms, with few false triggers, is the hardest problem in the project. |

Hard limits to be honest about:
- **No depth.** A jab toward the lens barely moves in 2D; the camera sees the arm shorten. Use arm extension relative to shoulder width and elbow angle, never "distance travelled". MediaPipe also outputs a z estimate, but it is relative and noisy; do not build scoring on it.
- **Speed is fuzzy.** A punch lasts about 3-6 frames at 30 fps, and phone cameras blur fast limbs. Classify on the *peak extension and return*, not on instantaneous speed.
- **Latency budget (est.):** camera 33 ms + inference 20-40 ms + smoothing lag 30-60 ms + classification window 60-100 ms = **about 150-250 ms** before the game even sees the move. That is fine for "the trainer calls it, you answer". It is too slow for twitch fighting, so combat needs telegraphs, input buffering and forgiving windows.
- **Clinical accuracy:** not claimable. Feedback is "estimated movement", "rep counted", "reaction time", never "good form".

## 3. The existing Pad Work prototype

Source read: `game-prototype/padwork-avatar/dist/index.html` (1,556 lines, one page, everything inline) plus `tools/`, `verify-*.mjs`, docs.

| Area | State | Notes |
|---|---|---|
| Touch Pad Work (mitts, combos, defence prompts, warm-up, pace, scoring, result card) | **WORKING** | Tested on the owner's phone. XP computed in the app. |
| App embed, held behind `PAD_WORK = false` + owner preview | **WORKING** | Merged to `app` (c7322bdf). Hidden from users. |
| Two trainers, mirrored second hand, orthodox default, southpaw | **WORKING** | Male and female via profile sex. |
| Camera tracking via MediaPipe Pose Landmarker, self-hosted | **WORKING on desktop and generated footage; NOT measured on real phones** | `detectForVideo`, visibility threshold 0.49, CPU/GPU fallback not yet added. |
| Body-in-frame requirements (boxing torso up; kickboxing head to feet incl. knees and feet) | **WORKING** (same limits) | Round will not start otherwise. |
| Strike scoring | **EXPERIMENTAL** | Target-based (hand reaches a mitt target), not a general punch classifier. Good for Phase 1; **not reusable as a movement library**. |
| Defence checks (`classifyDefense`) | **EXPERIMENTAL** | Rule-based. |
| Kick checks (`classifyCheck`) | **EXPERIMENTAL** (the page labels them so) | Fight-focus session is working on the kick art. |
| Tracking-loss handling | **NEEDS WORK** | Cues are *skipped* while tracking is lost and reported ("N cues skipped"), so the player is not penalised. The planned "hold last pose about 400 ms, enter 0.5 / exit 0.35" hysteresis is **not done**. |
| Smoothing | **NEEDS WORK** | No One Euro filter found in the page. Add one. |
| Calibration (body proportions, range of motion) | **FUTURE** | Only the framing guide exists. |
| Footwork / weight shift / forward-back intent | **FUTURE** | |
| Combination recognition | **WORKING as scripted combos**, **FUTURE as recognising freely thrown combos** | |
| Fitness exercises | **FUTURE** | |
| Mobile performance (fps, thermal) | **UNMEASURED** | Biggest unknown. First real-phone test should log fps and inference time. |
| Animation quality | Pad holders: **WORKING** (jab, cross, uppercut, face/chin pads, both trainers). Thai-pad holds in progress in the fight session. | Do not duplicate that work. |

**What to preserve:** trainer sprites and pipeline (`build_trainer_set.py`, `measure_points.py`), warm-up/pace/combo/defence prompt logic, scoring and result event (`padwork_result` v1), tracking requirements, self-hosted MediaPipe, wake lock, the verify scripts.

**What to restructure (not rewrite):** the page is one file with 149 top-level names and 74 ids. The camera + classifier code should be **extracted into a module with a clear input (video frame) and output (events)**. Pad Work then becomes the first consumer. Do this by moving functions, with `verify.mjs` and `verify-camera-live.mjs` as the safety net, not by regenerating the page.

## 4. Recommendations to improve the concept

1. **Make "events, not damage" the platform rule.** You already want this. Keep it: recognised move → *intent* → game animation → game hitbox decides damage.
2. **Guided before free, everywhere.** Phase 1 and Phase 2 are guided by nature. Full Sync should ship guided first and keep free combat behind an "experimental" flag until measured.
3. **Add a "confidence" and "was_prompted" field to every event** so the game can be strict in guided mode and generous in free mode.
4. **Design for the phone propped at 1.5-2.5 m, portrait for fitness, landscape for Full Sync.** Decide orientation per game now, because it changes the whole framing guide.
5. **Treat "forward / backward" as a gesture, not a distance.** Use a quick step-and-return or a weight shift (hips and shoulders shift in x; stance width changes). Use apparent body scale only as a weak hint.
6. **Give the player a "pause when I walk out of frame" that is kind, not punitive** (already the pattern in Pad Work: skip, don't penalise).
7. **Don't make three apps.** One engine package, three thin game shells.
8. **A real vertical slice needs one *finished* game moment, not three half ones.** See the roadmap.

## 5. Competitors and comparable technology (from memory; verify before relying on any of it)

I have not re-checked current status or pricing; my knowledge cutoff is June 2026.
- Camera-body games: **Kinect Sports / Adventures** (discontinued, but the reference for "body is the controller").
- Hardware-assisted fitness games: **Ring Fit Adventure**, **Fitness Boxing** (Switch), **FitXR**, **Supernatural**, **Les Mills** (VR / controllers).
- Phone-camera exercise tracking: **Kemtai**, **Onyx**, and SDK vendors such as **QuickPose** and **Sency**. Mostly coaching and rep counting; rarely game-first.
- Open building blocks: **MediaPipe Pose Landmarker**, **MoveNet**, **BlazePose**, **OpenPose**.
- Your angle: martial-arts-first, an in-world trainer character, and RPG-style progression, with no hardware. I did not find (from memory) a camera-only martial arts game with a character you switch into. **Verify with a market search before you put it in public copy.**

## 6. Recommended architecture

```
packages/
  motion-engine/          (TypeScript, no DOM game code, runs in a page or a Worker)
    camera/               CameraInput           getUserMedia, orientation, fps measure
    pose/                 PoseProvider          MediaPipe now; interface allows MoveNet later
    normalize/            Landmarks             mirror, body-height scale, hip-centred coords
    calibrate/            Calibration           shoulder width, arm length, squat depth, stance
    quality/              TrackingQuality       visibility hysteresis, hold-last-pose, "lost" state
    filter/               OneEuro per landmark
    features/             Features              angles, extensions, velocities, hip/shoulder shift
    martial/              Classifiers           rule-based strikes, kicks, guard, slips, ducks, knees, elbows
    fitness/              ExerciseMachines      one state machine per exercise
    intent/               Footwork              step / weight-shift intent
    combos/               ComboMatcher          sequences within time windows
    events/               MotionEvents          the one standard event, dispatcher
  input/                  InputManager          camera | touch | keyboard | gamepad -> same Actions
  scoring/                Scoring + XP          shared with app progression
  coach/                  AudioCommands         uses the existing voice library
  games/
    padwork/              (extracted from today's page)
    fitness-rush/
    full-sync/            (Phaser 3 + combat engine)
  safety/                 ClearSpace, pause, low-impact settings, privacy notice
```

Rules:
1. `motion-engine` knows nothing about games, XP or art.
2. Games only ever see `MotionEvent` or `GameAction`.
3. Camera frames never leave the device. Only events may be sent anywhere.

### The standard event (your example, defined)

```json
{
  "v": 1,
  "kind": "move",
  "movement": "rear_roundhouse",
  "stance": "southpaw",
  "confidence": 0.94,
  "speedScore": 86,
  "accuracyScore": 91,
  "timestamp": 12040,
  "prompted": true,
  "phase": "completed",
  "sessionId": "…"
}
```

| Field | Definition | How it is measured | Status |
|---|---|---|---|
| `movement` | one id from `MOVEMENT_LIBRARY` | classifier output | rule-based, to be written |
| `stance` | `orthodox` \| `southpaw` | calibration, then lead foot / shoulder | stance picked by user today; auto-detect is FUTURE |
| `confidence` | 0-1: min landmark visibility of the joints used × how cleanly the rule matched | measured per frame, median over the move | to define and calibrate |
| `speedScore` | 0-100: time from start of motion to peak extension, vs the user's own calibrated range | NOT absolute speed | to define |
| `accuracyScore` | 0-100: how close the pose came to the target pose (extension, height, hip rotation) | **estimated movement, not technique grading** | to define |
| `timestamp` | ms since session start, taken from the video frame time, not the arrival time | | |
| `prompted` | was this requested by the game | | |

The values in your example are illustrative. None of them is a measured result.

Other event kinds: `phase` (exercise state), `rep`, `guard`, `step`, `tracking` (ok / degraded / lost), `calibrated`.

## 7. Game engine and vision stack

| Piece | Recommendation | Why |
|---|---|---|
| Pose model | **MediaPipe Pose Landmarker** (Lite for phones, Full when the device can afford it) | Already integrated and self-hosted; 33 landmarks; maintained. |
| Fallback / compare | **MoveNet** (TF.js) only if MediaPipe underperforms on target phones | Not needed yet. |
| Runtime | Web (WASM, GPU delegate with CPU retry) | Matches the current web app; no store release per change. |
| Filtering | **One Euro filter** per landmark; Kalman only if jitter remains | Simple and good for fast-then-still motion. |
| Classification | **Rule-based** on angles and features, with thresholds from calibration | Enough for guided moves. See section 9. |
| Game engine | **Phaser 3 + TypeScript** | Web-native, mobile touch, keyboard, gamepad API, runs in the same app origin, small. |
| Godot / Unity | Not now | Web export size and camera-in-WASM integration are real friction; no benefit for a 2D slice. |
| OpenCV | Not now | MediaPipe already gives landmarks; only add if you need image processing (e.g. clear-space check). |
| WebGPU | Not now | Not widely reliable on phones yet (my knowledge may be stale). |
| Animation | Sprite strips + per-frame JSON (hitboxes as data). **Aseprite** for clean-up (slices and tags hold hitboxes). **Spine 2D** only if you later want reusable skeletal animation. | Your current Higgsfield → sprite strip pipeline already works. |
| App architecture | **Keep the web app. Ship each game as a lazily loaded static bundle** (as `/pad-work/` is today), sharing the engine package. A separate native game app is not needed. | A separate app doubles store, login and XP work. |

## 8. Sharing recognition across three games

- One `MotionSession` object: `start(config) → events`. Configure it with `{ movements: [...], mode: 'guided'|'free', fps cap, requirements }`.
- A **requirements profile** per game (Pad Work already has these: boxing = head/arms/torso; kickboxing = head to feet). Fitness Rush and Full Sync get their own profiles.
- Games subscribe to events or to the `InputManager`, never to landmarks.
- The same golden test clips are replayed through the engine for every release (see test plan below), so a change that helps Fitness Rush cannot silently break Pad Work.

## 9. Movement data collection

**When rules are enough:** moves with a clear joint signature and a prompt telling you what to expect (guided mode): guard, slips, ducks, squats, jacks, high knees, teeps.
**When to consider a small model:** free recognition of fast similar moves from the side view (jab vs cross vs hook; switch kick vs rear roundhouse), and burpees. Try a **small temporal classifier on landmark sequences** (a few thousand parameters), never a large video model, and only after rules plus real data show a ceiling.

How to record (you are well placed to do this):
1. **Phone propped at chest height**, portrait, 1.5, 2 and 3 m; also a 45° view.
2. For every move: **slow demo, normal speed, fast speed**; **orthodox and southpaw**; **correct, half-hearted, and "similar but wrong"** (e.g. a push that looks like a jab, a knee-lift that is not a knee).
3. **Hard conditions:** dim light, backlit window, loose and tight clothes, hands partly out of frame.
4. **Different bodies:** you plus at least 4-6 other people (height, build, clothing). Get written consent.
5. **Labels:** one row per repetition: `file, start_ms, end_ms, move, stance, quality (clean/partial/wrong), view, distance, lighting, subject`.
6. **Keep a held-out set**: whole subjects (people) that never appear in tuning, not just clips.
7. **Store landmarks, not faces, where possible.** Raw video of other people needs consent and secure storage.
8. Start with about **20-30 clean reps per move per view**, not thousands.

## 10. Animation and character pipeline

- **Keep:** stills → Higgsfield clip → `build_trainer_set.py` / `measure_points.py` → sprite strips with hit points. Cost reference: about 28 credits per 4 s 720p clip.
- **Add for Full Sync:** each action gets a JSON file `{ frames, startup, active, recovery, hitboxes[frame], hurtboxes[frame], hitStop, knockback }` authored in Aseprite slices or a small tool.
- **Character consistency:** lock a single approved sheet per character before generating (you saved the trainer, Promoter and Tike Myson sheets). Generated clips must be checked against the sheet; do not ship lookalikes.
- **Fitness coach animations** can be a small loop set (idle, count, cheer, "next exercise") instead of full exercise demos; keep your existing exercise demonstration videos.
- **Promo footage:** see section 18.

## 11. Hitboxes and responsive combat

- Separate systems: `motion-engine` (what the human did) → `InputManager` (what action) → `CombatEngine` (what happens). Damage only when the attack animation's **active-frame hitbox overlaps a hurtbox**.
- Fixed-step simulation (60 Hz), **input buffer 100-150 ms**, **coyote window** for cancels, hit-stop 3-6 frames, camera shake, knockback tables, per-move frame data in JSON, hit and hurt boxes per frame.
- **Responsiveness trick for camera control:** because recognition arrives about 150-250 ms late, the game starts the attack animation on the recognised event with a short, committed startup, and enemies *telegraph* long enough (500-800 ms in guided mode) that the delay is invisible.
- **Enemy AI:** a small state machine (approach, telegraph, attack, recover, stagger). Phase 3 slice needs one or two enemy types.
- **Testing:** headless combat tests run frame-data scenarios (e.g. "jab at frame 5 hits an enemy standing at distance X; blocked jab does chip damage").

## 12. Switching between touch and camera (Full Sync)

State machine: `TOUCH_PLAY → SYNC_PAUSE → CINEMATIC → INSTRUCTIONS → PERMISSION → CALIBRATING → STANCE_CONFIRM → TRACKING_CHECK → BODY_PLAY → (TRACKING_LOST → PAUSED) → BACK_TO_TOUCH`.

- The game state (health, score, enemy positions and states, stage) is a plain serialisable object in the *game*, not in the input mode, so switching never restarts the level.
- Camera permission and the clear-space confirmation are shown before the camera starts; a "Back to buttons" control is always visible.
- Tracking loss pauses the game with a "Step back into the frame" screen; resume needs a short re-confirmation, not a restart.
- No move ever requires touching a screen or object. Space is minimised by gesture-based movement.

## 13. Television and screen connectivity

| Mode | What it is | Verdict |
|---|---|---|
| Smartphone mode | Phone shows the game and tracks you | **Do first.** No networking. |
| Mirroring mode | Cast or AirPlay the phone screen | Works with no code from you, but mirroring adds latency (est. 100-400 ms, varies by TV) and orientation quirks. Fine for guided play; document it, do not engineer around it yet. |
| Connected-screen mode | Phone tracks you; a TV/computer browser renders the game | **Best long-term experience.** |

Connected-screen recommendation for the first prototype:
1. TV or PC opens a URL and shows a **QR code + 4-letter room code**.
2. The phone scans it and opens the controller page (camera runs locally).
3. The phone sends **only events** (about 30-60 small JSON messages per second at most) through a **relay channel** (WebSocket, or Supabase Realtime since the app already uses Supabase). It needs a signalling service anyway, and a relay is simplest.
4. Add **WebRTC data channel** peer-to-peer later for lower latency and offline-LAN play.
5. No camera frames are sent. This is both the privacy rule and the latency win.

## 14. Realistic 30-day roadmap

**Reality check:** your time is split with school, the military and a job. I do not know your weekly hours (see questions). The plan below assumes **about 15-20 focused hours a week** and AI doing most of the writing. **A fully polished three-game vertical slice in 30 days is not realistic.** A realistic 30-day target is:

> **Engine extracted and tested + Fitness Rush with 4 exercises playable + a guided Full Sync demo (one stage, one enemy) that you can film.** Free combat, TV mode and most polish come later.

| Week | Milestone | Depends on | Done when |
|---|---|---|---|
| 1 | **M1** Extract engine from Pad Work (no behaviour change). **M2** Event schema, One Euro, hold-last-pose, tracking-quality states. **M3** Real-phone test kit: fps, inference ms, tracking-loss log, on 2-3 phones. | existing verify scripts | Pad Work works exactly as before; you have phone numbers. |
| 2 | **M4** Calibration (shoulder width, squat depth, stance). **M5** Fitness state machines: squat, jumping jack, high knees, lunge (standing, front view). **M6** Coach voice + Rep Challenge mode. | M2, M3 | 4 exercises count reps on real phones with a false-count test. |
| 3 | **M7** Phaser shell + `InputManager` (touch, keyboard, gamepad). **M8** Combat engine core: states, frame data, hitbox, health, hit-stop. One player, one enemy. | M1 | Fight playable with buttons only. |
| 4 | **M9** Camera input provider into the same actions (guided only). **M10** Full Sync sequence (pause → cinematic → calibrate → body play → back). **M11** Record and edit the promo; mark concept vs live. **M12** Docs and tests. | M4, M8 | Filmed, honest demo. |

**Later (needs more than 30 days):** push-ups and planks (side-view mode), burpees, mountain climbers, free combat, TV connected-screen mode, a second stage, Reaction Rush / Memory Combo / Survival / Combat Conditioning / Boss Conditioning (build one per release).

## 15. Difficulty, cost, major risks

| Phase | Difficulty | Main cost drivers |
|---|---|---|
| 1 improve | Low-medium | real-phone testing time |
| 2 Fitness Rush (standing) | Medium | thresholds per exercise, voice clips |
| 2 floor exercises | Medium-high | second camera position |
| 3 guided | High | game engine + combat + art + cinematic |
| 3 free | Very high | data + classifier + latency |

Cost (est.): no new subscriptions required. Higgsfield credits for new art (about 28 per 4 s clip; you had about 3,250 last time I checked). **Aseprite** is a one-time purchase (est. about $20; check price). Optional Supabase usage for TV relay. The biggest cost is **your time and my token use**; this plan keeps work in small tested pieces so you do not pay to regenerate things.

Major risks:
1. **Real-phone tracking quality and heat/battery** (unmeasured). Mitigation: M3 first.
2. **False counts and false strikes** in free modes. Mitigation: guided first, golden clips, "debounce + refractory period".
3. **Scope.** Three games in 30 days. Mitigation: the slice definition above.
4. **Art consistency** across generated clips. Mitigation: approved sheets, per-clip review.
5. **Safety** (space, falls, over-speed). Mitigation: clear-space check, no speed bonuses that reward unsafe motion, low-impact modes.
6. **Privacy / compliance:** camera consent, no upload, and a copy of the consent text in the app.

## 16. Minimum viable prototype per phase

| Phase | MVP |
|---|---|
| 1 | Pad Work as is + engine extracted + hysteresis + One Euro + phone metrics. |
| 2 | Rep Challenge with squats, jumping jacks, high knees, lunges; coach voice; low-impact alternatives (half squat, step jack, marching). No floor work. |
| 3 | Buttons-only fight (one enemy), then guided camera mode for jab, cross, guard, slip, duck, knee. One "Full Sync" transition. |

## 17. Postpone

Free combat; roundhouse/switch-kick classification from the front view; burpees, mountain climbers, push-up form feedback; TV connected-screen mode; WebRTC LAN; custom ML; Spine; 2.5D; multiple stages; bosses; leaderboards; online multiplayer.

## 18. Promo demo storyboard (30-60 s)

Rule: **live footage is real screen capture; concept shots are labelled.** Everything that is a render or a cinematic carries a small "concept" tag.

| Time | Shot | Source |
|---|---|---|
| 0-4 s | Phone propped up; a trainer on screen calls "jab, cross"; the real player throws them. | **live** |
| 4-9 s | Fitness Rush: squat and jumping-jack counters, coach voice. | **live** (only exercises that really count) |
| 9-14 s | Touch beat 'em up, a few seconds of play. | **live** |
| 14-22 s | "FULL SYNC" cinematic (violet energy, transformation). | **concept** |
| 22-32 s | Player stands, calibrates, body takes over; punches trigger the character. | **live** |
| 32-42 s | Guard, slip, and a knee hit; enemy staggers; hit-stop. | **live** (guided mode) |
| 42-50 s | Enemy defeat. | **live or concept (state which)** |
| 50-55 s | Training Mode logo and "coming to the app" copy; no accuracy claims. | |

Production: film two takes on a tripod in landscape and portrait, screen-record the phone and the camera view at the same time, keep an unedited log of what is live.

## 19. Using AI models and tools efficiently

| Task | Use | Why |
|---|---|---|
| Architecture, hard bugs, threshold reasoning | the strongest model, once per milestone | Few, high-leverage calls |
| Mechanical edits, tests, scripts | a smaller model | Cheaper |
| Art | Higgsfield for clips; Aseprite for clean-up | Pipeline exists |
| Voice lines | existing Training Mode library first, ElevenLabs only for gaps | Reuse |
| Everything | idempotent scripts, small PRs, verify scripts as the gate, docs updated per milestone | No repeated rework |

Working rules: one milestone per session; end each with a passing check and a docs update; do not merge to the live app without your explicit go-ahead (current standing instruction).

## 20. Questions to resolve before building

1. **Weekly hours** you can really give, and the **date** you want the slice by.
2. **Target phones** (models, Android versions, minimum RAM). I need at least 2-3 real devices for M3.
3. Is the app a **PWA, wrapped (e.g. Capacitor/TWA), or both?** It changes how camera permission and wake lock behave.
4. **Orientation:** portrait for all three games, or landscape for Full Sync?
5. Where is the **existing audio command library**, and does it include exercise count voices (1-10, exercise names)? I have not seen it.
6. Do you have **recordings of your own** (what moves, what view, what device) I should treat as the first data set?
7. **Ownership overlap:** the fight session is working on Pad Work kick art. Should the engine extraction wait until that lands, to avoid conflicts?
8. Which of the 8 character sheets are **final** for the Full Sync player and enemies? (Trainers, The Promoter, Tike Myson.)
9. **Who may appear in the dataset** (consent route), and is a small participant group possible?
10. **Budget ceiling** per month for credits and tools.
11. Is **TV mode** a launch requirement, or a later goal?
12. Public claims: OK to call the product "experimental" until phone accuracy is measured?

---

## Appendix: the requested permanent documents

Not created yet. When you say go, I will create them as short stubs in this order, one per milestone, and keep `CURRENT_STATE.md` and `CHANGELOG.md` updated each time:
`CURRENT_STATE.md`, `CHANGELOG.md`, `MOTION_ENGINE.md`, `MOVEMENT_LIBRARY.md`, `TEST_PLAN.md`, then the game-specific ones (`FITNESS_SYSTEM.md`, `COMBAT_SYSTEM.md`, `ANIMATION_PIPELINE.md`, `ASSET_MANIFEST.md`, `ARCHITECTURE.md`, `GAME_DESIGN.md`). A `GAME_DESIGN.md` already exists (27 lines) and will be extended, not replaced.
