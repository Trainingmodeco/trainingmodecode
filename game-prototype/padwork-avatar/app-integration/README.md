# Pad Work -> app: result contract and hookup

Status: prototype side DONE and tested (`verify-result.mjs`); app side is a drop-in module, NOT wired into the app (the live app is untouched).

## Contract (`type: 'padwork_result'`, `v: 1`)
Sent once per scored round (warm-up sends nothing) by `window.parent.postMessage(payload, location.origin)` and as the window event `tm-padwork-result`.
Counts only. No video, images, landmarks, trainer choice or identity.

| Field | Meaning |
|---|---|
| `id` | random per round; the app rejects repeats |
| `mode` | `pad_work` for the discipline round (the app's page, every discipline); `defense` / `boxing_combo` / `kick_checks` only from the standalone demo drills (`?drill=`) |
| `discipline` | `Boxing` / `Kickboxing` / `Muay Thai` / `MMA` (from `?discipline=`, see `DISCIPLINES.md`); informational, the app knows its own |
| `input`, `cameraVerified` | `touch` or `camera` |
| `difficulty` | `easy` (Slowest, Slow) / `normal` / `hard` |
| `roundsPlanned`, `roundsCompleted`, `endedEarly` | a stopped round is `roundsCompleted: 0` |
| `activeSeconds` | 0-60, camera pauses excluded |
| `strikesCalled`, `strikesLanded`, `accuracy` | for Defense / Kick Checks "landed" means successful cues |
| `cleanRounds` | 1 if >= 6 cues at >= 80% |
| `prototypeXp` | INFORMATIONAL ONLY; never award this |
| `startedAt`, `endedAt` | ISO times |

## App hookup (about half a day, needs the app owner)
1. Host the build at a static route (e.g. `/pad-work/`) and mount `<iframe src="/pad-work/" allow="camera">` inside Practice Mode.
2. Call `listenForPadworkResults({ iframe, getTier, xpFor, getAwardsToday, onAward, onReject })` from `padwork-result.js`. Pass the app's own
   `xpFor` from `data/practiceRound.js`; `onAward(result, { practiceMinutes, xp })` then writes to the app's existing stores.
3. Add the camera consent copy from the prototype's privacy dialog (`#privacy`) to the app's own flow; the iframe keeps its own consent step as a second gate.

## Integrity rules the validator enforces
origin and `event.source` must match the iframe; shape and enums; non-negative integers; landed <= called; `activeSeconds` <= 60 per round; at most 3 cues per active
second; result time within the last 10 minutes and not in the future; no repeated `id`; accuracy is recomputed. XP is recomputed from `activeSeconds` and the app's tier.
`computeAward` is a PROPOSAL (full `xpFor(tier)` for a 60 s round, proportional below, none under 30 s, 3 awards a day) with practice minutes always counted.
Be honest about the limit: a determined user can still send fake messages from their own device (client-side code can always be tampered with). This stops accidents,
replays, other origins and absurd numbers, and caps the damage; it does not prove the camera saw a person. If XP ever gates something valuable, verify server-side.

Run the tests: `node app-integration/padwork-result.test.mjs` and `node verify-result.mjs`.

## Packaging for the app (sub-path)

`dist/` assumes it owns the site root. To host it inside the app's site instead:

```
python3 -I tools/package_for_app.py --base /pad-work --out build/pad-work --zip build/pad-work.zip
node verify-subpath.mjs build /pad-work
```

Unzip into the app's `public/` folder so the page is `public/pad-work/index.html`, served at `https://<app-domain>/pad-work/`.
Practice Mode then embeds `<iframe src="/pad-work/" allow="camera">` and listens with `listenForPadworkResults` as described above.
Use another `--base` if the route name changes; nothing else needs editing.

## Embed mode and the next-step message (`padwork_next`, page side done 2026-12-19)

Inside a same-origin frame the page switches itself to embed mode (`tools/app_embed.py`): no title row, no duplicate
PAD WORK / KICK CHECKS heading, no stats before play (one compact HUD only while a round runs), the app's buttons, cards,
fonts and 44 px tap targets, and the result card in the app's finish pattern. `?embed=app` forces it on, `?embed=off`
turns it off; `package_for_app.py --embed` writes `<html data-embed="app">` so the app copy is in embed mode even when
opened directly. Bottom room for the app's tab bar: the CSS variable `--padwork-bottom` (default `88px`, plus the safe-area
inset). Change it with `?bottom=<px>` (0-240) on the frame address, or from the app (same origin):
`frame.contentDocument.documentElement.style.setProperty('--padwork-bottom', '24px')`.

The result card offers TAKE IT TO COMBO COACH, GO AGAIN and BACK TO PRACTICE. The two hand-offs send ONE message to the
parent, same origin only, like `padwork_result`:

| Field | Value |
|---|---|
| `v` | `1` |
| `type` | `'padwork_next'` |
| `to` | `'combo'` (Combo Coach) or `'back'` (Practice). `'shadowbox'` is reserved: no button sends it yet |

It is also fired on the page as the window event `tm-padwork-next` (`detail: { to }`). Nothing else is in it: no ids, no
counts. The app should accept it only when `event.origin === location.origin` and `event.source === frame.contentWindow`,
then navigate (unmounting the frame). If nothing happens within 0.9 s the page shows a hint ("Use the back arrow at the
top to leave Pad Work." / "Open Combo Coach from Practice Mode."), so an app that does not listen yet is harmless.
GO AGAIN stays inside the page (back to the round menu). Opened with no parent frame the two hand-off buttons are hidden.
Tested by `node verify-embed.mjs` (and `node verify-embed.mjs <site-root> /pad-work` on a packaged copy).
