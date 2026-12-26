# Pad Work (camera pad round) — held, owner preview only

> **Since the Motion Arcade V17 staging branch** the folder `public/pad-work/` is generated from the V17 hand-off and
> holds two games: Pad Work at `/pad-work/padwork/index.html` and Fit Mode's Night Shift at `/pad-work/night/`.
> Packaging, Night Shift's result contract and the open decisions are in `docs/MOTION-ARCADE-V17.md`. The gate, the
> cookie and the Pad Work result contract below are unchanged. Where this file says `scripts/pad-work-live-check.mjs`
> or `tools/package_for_app.py`, read `scripts/motion-arcade-live-check.mjs` and `scripts/package-motion-arcade.mjs`.

Pad Work is the pad-holder round from the game prototype, embedded in Practice Mode.
It is **held**: `PAD_WORK = false` in `components/training-mode/PracticeMode.jsx`.
Nobody sees it except the owner preview. To release it, flip that constant to `true` **and** remove the site gate
below, in the same update.

## Off the public site until it ships (owner, 2026-12-21)

"Keep Pad Work off the public site until it ships." The files in `public/pad-work/` are deployed with the app, but
Netlify's edge answers **404** for every address under `/pad-work/` (page, scripts, sprites, strips, clips, models, any
letter case or an encoded hyphen) unless the request carries the cookie `tm_owner_preview=1`. Google's reviewers and
anyone who guesses the address get the 404; the response is `private, no-store` and `noindex`.

| Piece | Where |
|---|---|
| The gate (edge function, declares its own path pattern, fails closed) | `netlify/edge-functions/pad-work-gate.mjs` |
| The cookie the app sets when the owner preview turns on or off, and once on each app load | `components/training-mode/data/ownerCookie.js`, called from `data/concepts` (`setOwnerPreview`, `isOwnerPreview`) |
| Cache headers kept `private` while held | `netlify.toml` |
| The checks (gate logic with fake requests, every file under the gate, nothing else gated, the app's cookie) | `npm run test:padwork`, "public site gate" |

**How the owner opens it:** with the owner preview on (the Strike Lab switch, or `?owner=1` on a deploy preview), open
the app once on that phone after the deploy: the app writes the cookie, and Practice Mode's PAD WORK loads in its frame
as before. Turning the owner preview off clears the cookie. A phone or browser that never had the owner preview on
gets the 404. The cookie is a switch, not a password: someone who knows its name could set it by hand.

Local dev (`npm run web`), the CI static servers and `scripts/pad-work-live-check.mjs` have no Netlify edge, so the
gate does nothing there.

**Tester link (owner, 2026-12-26).** On a pull request's deploy preview only (`deploy-preview-<n>--…netlify.app`),
`/pad-work/testers?key=<key>` opens a small page with Pad Work and Night Shift in a frame, as the app shows them: no
account, no XP, none of the app's other held features. The gate holds only the key's SHA-256 (`TESTER_KEY_SHA256`;
the repository is public, the key is not in it), answers with the page and a cookie scoped to `/pad-work`; the page clears the key from the address bar. The
live site's host name never matches, so the key and its cookie are refused there. To end testing set
`TESTER_KEY_SHA256` to `''`; to issue a new link, put a new key's hash there. The link dies with its pull request.

**Ship day:** delete `netlify/edge-functions/pad-work-gate.mjs` and the "public site gate" block of
`scripts/test-pad-work.mjs`, set the two `/pad-work/` cache headers in `netlify.toml` back to `public`, flip `PAD_WORK`
to `true`, all in one PR. The cookie helper can stay (it is harmless) or go with the gate.

## What is in the app

| Piece | Where |
|---|---|
| The round itself (static page, sprites, MediaPipe model) | `public/pad-work/` (about 73 MB, 215 files; only loaded when the screen opens, and inside it only the chosen trainer's and discipline's set, see below) |
| The screen that frames it | `components/training-mode/PracticePadWork.jsx` |
| Result check + XP rule | `components/training-mode/data/padworkResult.js` |
| Entry: the PAD WORK binder tab (PRACTICE \| PAD WORK, owner preview) | `components/training-mode/PracticeMode.jsx` |
| Practice order hand-offs | `docs/pad-work/PRACTICE-ORDER.md` |
| Service worker bypass for `/pad-work/` | `public/sw.js` |
| Cache headers for the model and runtime | `netlify.toml` |

## One round per discipline (owner, 2026-12-19)

"Don't separate between pad work. Just separate between boxing, kickboxing, Muay Thai, and MMA." Every discipline opens
the same page, `/pad-work/index.html?discipline=<boxing|kickboxing|muay-thai|mma>` (`padWorkSrc`), and the discipline
decides what the ONE round holds. No drill tabs in the frame.

| Discipline | On the pads | When the trainer attacks | Then | Camera |
|---|---|---|---|---|
| Boxing | Jab, cross, both hooks, both uppercuts, body shot, lead and rear overhand, lead body hook | Head movement: slips, duck, shell, covers (the trainer's hook swing for the duck and covers) | Counter punch | Camera round or touch |
| Kickboxing | Punches + teeps, low (calf), body and high kicks, switch kick, hook kick, lead and rear knees (about 60% kicks and knees) | Shell block or bent-knee check (no head movement) | Counter punch | Camera round or touch |
| Muay Thai | As Kickboxing (knees included) + elbows, flying knee | Shell block or check | Counter punch | Camera round or touch |
| MMA | As Kickboxing (knees included) + elbows, superman punch, spinning backfist, spinning back elbow, question mark kick. **Content not decided by the owner**: wired like Kickboxing for now | Shell block or check | Counter punch | Camera round or touch |

Every discipline has a camera round next to the touch round since 2026-12-21 (see Camera below). Knees are in Kickboxing since 2026-12-19
(the owner wants knees in Kickboxing, Muay Thai and MMA); elbows stay Muay Thai and MMA only, the flying knee Muay Thai only.
The app's Move Lab lists the knee for Kickboxing too (`DISCIPLINE_STRIKES.kickboxing` in `data/customCombos.js`).

## What the trainer holds (2026-12-20)

| Discipline | Pads | Art |
|---|---|---|
| Boxing | Red focus mitts | The holder strips (`moves/anim/`), plus the overhand and lead body hook hold loops and the hook swing (`moves/box/`, 2026-12-21) |
| Kickboxing | Thai pads, blue | Thai-pad stills (`moves/poses/`) and 9 hold-loop clips per trainer (`moves/thai/*-kickboxing.webp`) |
| Muay Thai | Thai pads, gold | The same in gold (`moves/thai/*.webp`) |
| MMA | Thai pads, black and white | The same in black and white (`moves/thai/*-mma.webp`) |

The raised-feet fix is in (the trainer's feet stay on the ring floor in the Thai-pad clips).

## Starter and fail animations (2026-12-20)

From the owner's reference videos (prototype `INTRO-FAIL-ANIMATIONS.md`):
- **STARTER**: the trainer walks in before the first touch round, once per session (`sessionStorage`), never under reduced
  motion. Tap the arena to skip. Kickboxing, Muay Thai and MMA play the video clip (male neck crack, female hops and
  slaps); if START comes before the clip has downloaded, the trainer holds still until it is in (up to 5 s) instead of
  playing the older stills version. Boxing plays its own red-mitt clips for both trainers since 2026-12-21 (prototype
  `BOXING-ART.md`). A camera round has no STARTER.
- **FAIL**: when a round is stopped after 5 to 29 seconds, or 6 or more cues were called and under 40% landed: the trainer
  waves it off and walks out, then the empty ring for 0.9 s, then the result card. **FAIL_CAMERA** (every discipline, Boxing
  too since 2026-12-21; at most once per session: the 3rd fail in a row or 1 in 5): the pad is thrown at the camera, the glass cracks in front
  with a reflection, white teeth. Tap to skip.
- The `padwork_result` message is sent **before** the animation and is unchanged, so the app logs the round and shows its
  line at once (checked: the app line about 80 ms after STOP, the page's result card about 6 s later). `<html data-phase>`
  stays `result` during the animation, so the discipline tabs are not locked by it and the Back arrow asks nothing.
- The animation is cosmetic: it never decides, delays or changes an award.

## What loads when

The page is not in the app's service-worker precache (`public/sw.js` lets `/pad-work/` go to the network). Opening a
discipline fetches only the chosen trainer's set: Boxing about 5.7 MB (male) to 6.9 MB (female) on open and 6.5 to 7.5 MB
after START (holder strips, the overhand / body hook holds and hook swing, the Boxing STARTER and FAIL clips; it was about
4.2 to 5.7 MB before 2026-12-21), a kick discipline about 6.3 to
7.4 MB (that trainer's 9 Thai-pad clips in that discipline's colour, about 2.7 to 3.7 MB, its stills and its STARTER).
The other trainer's and the other disciplines' sets are never fetched. The FAIL clips are fetched at START. The 34 MB
pose tracker loads only for a camera round, in any discipline, after START CAMERA ROUND and the consent box.
Every round reports mode `pad_work` and its discipline; the XP rule below is unchanged. The line under the title follows
the discipline (`padWorkHint`): punches for Boxing, punches, kicks and knees for Kickboxing, and elbows too for Muay Thai and MMA.

## Rules the app enforces

- The page reports a round with one `padwork_result` message. The app accepts it only from
  its own origin and its own frame, and checks every field.
- The app works out XP itself: `xpFor(tier) × min(1, seconds / 60)`.
  No XP under 30 seconds. At most 3 paid rounds a day. The number the page shows is ignored.
- The round is logged as a `Pad Work` Practice session.

## Camera

- Touch play needs no camera permission. The camera round is optional, in every discipline (Boxing, Kickboxing, Muay
  Thai, MMA since 2026-12-21): START CAMERA ROUND next to the touch button.
- The camera round asks for consent first. Video is processed on the phone by the bundled pose model. No frame, picture
  or landmark is recorded, stored or sent; only the round's counts reach the app (`padwork_result`, `input: 'camera'`).
- Boxing needs head, arms and torso in frame; Kickboxing, Muay Thai and MMA frame head to feet (knees and feet in view).
- Each pad cue is scored by the shape of the strike the called limb throws (straight, hook, uppercut, body, elbow, knee,
  teep, kick and its height against the user's own hip and shoulder lines), with a One Euro filter on the landmarks and
  distances in the user's torso lengths. Defence (slips, duck, shell, covers, the bent-knee check) keeps its old rules.
  Code: prototype `tools/camera_track.js`; details and the harness: prototype `CAMERA-TRACKING.md`.
- **Measured on recorded video only, not on a phone** (headless Chromium, 4 CPU cores, no GPU; 74 labelled reps on 23
  clips cut from the app's own videos, mostly filmed side-on; rep labels by eye): 50 of 74 reps credited (68%; the old
  ring rule 30 of 74, it had no camera in the kick disciplines); 172 of 1859 decoy cues (9%) would also have been
  credited, most in the kick and overhand rows; 0 of 702 cues credited while a person stood or bounced in stance.
  Weak or unmeasured: uppercuts (0 of 4), the lead body hook (0 of 3), elbows, spinning strikes, kick heights, slips
  (0 of 2), punches thrown straight at the camera, southpaw, the female trainer's rounds. Full model 42-50 ms per frame
  on that CPU. These numbers say the code does what it says on that footage, not how it scores on a phone.
- **Accuracy on real phones is not measured.** Do not describe camera tracking as accurate until Android tests are done.
- Downloads: the tracking code adds 17 KB (7 KB gzipped) to the page. The pose model and runtime load only after
  START CAMERA ROUND and the consent box (Full model 9.4 MB, WASM 9.6 MB; the Lite model 5.8 MB only as a fallback).

## Screen stays on

Nobody touches the phone during a camera round, so the screen timeout would switch it off.
- The Pad Work screen holds a screen wake lock while it is open (`useWakeLock(true)`), and the frame is allowed to hold one too.
- The page asks for its own lock on open, on any touch, and each time it becomes visible again, so the direct link behaves the same.
- Browsers without the Wake Lock API are not covered (current Chrome on Android and Safari on iOS have it).
  Battery saver mode can refuse the lock.

## Trainer

No picker. The trainer follows the profile: if the profile's sex is female the female trainer is used,
otherwise the male trainer (the same rule the app uses elsewhere for its male/female art).
The app sends it as `?trainer=female` on the frame address (`padWorkSrc(discipline, sex)`); opened without it, the page shows the male trainer.

## Result card

The app replies to each round with one `padwork_award` message (same origin only). The page's result card shows that XP
and a note ("+21 XP added to Practice Mode.", or why there is none). If the app does not answer, the card shows a dash.
The page's own prototype XP number is never shown inside the app.

## Embed mode, room at the bottom, hand-offs

- The app copy is packaged with `--embed`: one header (the app's), the app's buttons and cards, a compact HUD in a round.
- The frame ends above the app's tab bar and BETA chip (the Ladder's bottom lane, 108 px plus the safe area), and the
  frame address carries `?bottom=16`, so the page keeps only 16 px of its own at the bottom.
- The result card's COMBO COACH and BACK TO PRACTICE post `{ v: 1, type: 'padwork_next', to: 'combo' | 'back' }`.
  The app accepts it only from its own origin and its own frame (`readNext` in `data/padworkResult.js`), then opens
  Combo Coach or goes back to the Ladder. Anything else is ignored (`'shadowbox'` is reserved by the page and unused).
- The line under the title follows the discipline: punches for Boxing, punches, kicks and knees for Kickboxing, and knees and elbows too for Muay Thai and MMA.

## Leaving mid-round

While the page is in a round (`<html data-phase="round">`, read through a MutationObserver on the same-origin frame),
the back arrow and the phone's Back button (`useBackGuard`, as in the app's players) open "END THIS ROUND?".
END ROUND presses the page's own STOP, so the round ends and is logged exactly as when the athlete stops it there
(an early end: no XP under 30 seconds, at most 3 paid rounds a day). The round keeps running under the prompt (the page
has no pause the app can call). The menu and the result card ask nothing. A tap on the tab bar is not guarded (the app's
other players do not guard it either). A reload on Pad Work returns to the Ladder (no simple existing pattern reopens it).

## Updating the page

The page is built in the prototype branch (`game-prototype/padwork-avatar`). This copy was packaged from prototype commit
`4e16d4a5` (PRs #146, #148 and #149: the STARTER waits for its clip, the Boxing clips, holds and hook swing, camera rounds in
every discipline; its pages were rebuilt from source and matched the committed ones byte for byte), after `6fc89fab` (the
combo=0 hand-off) on top of `02b9121a` on `claude/training-game-design-concept-h7loec` (PRs #126 to #132: Kickboxing knees, Thai pads in the
discipline colours, the STARTER / FAIL / FAIL_CAMERA animations; see `THAI-PAD-HOLDERS.md`, `INTRO-FAIL-ANIMATIONS.md`,
`DISCIPLINES.md` there). Never edit `public/pad-work/` by hand. To refresh this copy:

```
python3 tools/package_for_app.py --base /pad-work --no-compare --no-sw --no-trainer-picker --embed --out <app>/public/pad-work
node scripts/lock-assets.mjs --write
```

## Checks

- `npm run test:padwork` — result validation, XP rule, embed wiring, `padwork_next`, `?bottom`, the kick line, the Back prompt, held flag, gated hand-offs, the public site gate.
- `CHROME_PATH=... node scripts/pad-work-live-check.mjs` — on the built `dist/` (out of date since the tabbed Practice Mode
  and combo=0 of 2026-12-21: 10 of its 13 checks fail the same way with or without this page; see the PR of 2026-12-21): hidden without owner preview,
  a touch round is played in the frame and logged with the app's XP, Kickboxing / Muay Thai / MMA open the same page with
  their discipline (camera button next to touch, kick pads called), the frame ends above
  the tab bar, the Back prompt, `padwork_next` combo/back, and the Practice order hand-offs only in the owner preview.

## Known gaps

- The page now uses the app's fonts, navy cards and gold button, but it is still a separate page in a frame, not app components.
