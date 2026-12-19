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
| Practice order hand-offs | `docs/pad-work/PRACTICE-ORDER.md` |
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

## Embed mode, room at the bottom, hand-offs

- The app copy is packaged with `--embed`: one header (the app's), the app's buttons and cards, a compact HUD in a round.
- The frame ends above the app's tab bar and BETA chip (the Ladder's bottom lane, 108 px plus the safe area), and the
  frame address carries `?bottom=16`, so the page keeps only 16 px of its own at the bottom.
- The result card's COMBO COACH and BACK TO PRACTICE post `{ v: 1, type: 'padwork_next', to: 'combo' | 'back' }`.
  The app accepts it only from its own origin and its own frame (`readNext` in `data/padworkResult.js`), then opens
  Combo Coach or goes back to the Ladder. Anything else is ignored (`'shadowbox'` is reserved by the page and unused).
- The line under the title talks about punches on the pad page and about checking kicks on the kick page.

## Leaving mid-round

While the page is in a round (`<html data-phase="round">`, read through a MutationObserver on the same-origin frame),
the back arrow and the phone's Back button (`useBackGuard`, as in the app's players) open "END THIS ROUND?".
END ROUND presses the page's own STOP, so the round ends and is logged exactly as when the athlete stops it there
(an early end: no XP under 30 seconds, at most 3 paid rounds a day). The round keeps running under the prompt (the page
has no pause the app can call). The menu and the result card ask nothing. A tap on the tab bar is not guarded (the app's
other players do not guard it either). A reload on Pad Work returns to the Ladder (no simple existing pattern reopens it).

## Updating the page

The page is built in the prototype branch (`game-prototype/padwork-avatar`). To refresh this copy:

```
python3 tools/package_for_app.py --base /pad-work --no-compare --no-sw --no-trainer-picker --embed --out <app>/public/pad-work
node scripts/lock-assets.mjs --write
```

## Checks

- `npm run test:padwork` — result validation, XP rule, embed wiring, `padwork_next`, `?bottom`, the kick line, the Back prompt, held flag, gated hand-offs.
- `CHROME_PATH=... node scripts/pad-work-live-check.mjs` — on the built `dist/`: hidden without owner preview,
  a touch round is played in the frame and logged with the app's XP, Kickboxing opens kick checks, the frame ends above
  the tab bar, the Back prompt, `padwork_next` combo/back, and the Practice order hand-offs only in the owner preview.

## Known gaps

- The page now uses the app's fonts, navy cards and gold button, but it is still a separate page in a frame, not app components.
