# Pad Work (camera pad round) — held, owner preview only

Pad Work is the pad-holder round from the game prototype, embedded in Practice Mode.
It is **held**: `PAD_WORK = false` in `components/training-mode/PracticeMode.jsx`.
Nobody sees it except the owner preview. To release it, flip that constant to `true`.

## What is in the app

| Piece | Where |
|---|---|
| The round itself (static page, sprites, MediaPipe model) | `public/pad-work/` (about 41 MB, only loaded when the screen opens) |
| The screen that frames it | `components/training-mode/PracticePadWork.jsx` |
| Result check + XP rule | `components/training-mode/data/padworkResult.js` |
| Entry button (LEARN / SHADOWBOX / PAD WORK) | `components/training-mode/PracticeMode.jsx` |
| Service worker bypass for `/pad-work/` | `public/sw.js` |
| Cache headers for the model and runtime | `netlify.toml` |

Boxing and MMA open the punch pad round. Kickboxing and Muay Thai open the kick-check round.

## Rules the app enforces

- The page reports a round with one `padwork_result` message. The app accepts it only from
  its own origin and its own frame, and checks every field.
- The app works out XP itself: `xpFor(tier) × min(1, seconds / 60)`.
  No XP under 30 seconds. At most 3 paid rounds a day. The number the page shows is ignored.
- The round is logged as a `Pad Work` Practice session.

## Camera

- Touch play needs no camera permission.
- The camera round asks for consent first. Video is processed on the phone. Nothing is recorded or uploaded.
- Boxing needs head, arms and torso in frame. Knees and feet are optional.
- Kickboxing needs head to feet. The round will not start until both knees and both feet are in frame.
- Tracking has been run on test footage in desktop Chromium only.
  **Accuracy on real phones is not measured yet.** Do not describe it as accurate until Android tests are done.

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

## Updating the page

The page is built in the prototype branch (`game-prototype/padwork-avatar`). To refresh this copy:

```
python3 tools/package_for_app.py --base /pad-work --no-compare --no-sw --no-trainer-picker --out <app>/public/pad-work
node scripts/lock-assets.mjs --write
```

## Checks

- `npm run test:padwork` — result validation, XP rule, embed wiring, held flag.
- `CHROME_PATH=... node scripts/pad-work-live-check.mjs` — on the built `dist/`: hidden without owner preview,
  a touch round is played in the frame and logged with the app's XP, Kickboxing opens kick checks.

## Known gaps

- The page now uses the app's fonts, navy cards and gold button, but it is still a separate page in a frame, not app components.
