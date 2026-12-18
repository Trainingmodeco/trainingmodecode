# Sound board (owner preview, 2026-12-17)

A hidden test screen for choosing the app's UI sounds by ear. It sits beside `SOUND-DIRECTION.md` (what the sounds
should be like); this is where the owner picks which clip each action uses.

- **Route:** `/sound-board` (`app/sound-board.tsx`, noindex, not linked from any menu). Fits without scrolling at
  360x640, 394x716 and 390x844; the page scrolls inside only if the "copied" note pushes it past a short screen.
- **What is on it:** one small section per action, each with a real control and a drop-down of clips grouped by voice
  (arcade, punch, clean, plus the keyboard ticks and the combos). Changing a drop-down plays the new clip once.
  - Tab tick: three real tabs. Key ticks: a text box that plays a letter, space or delete sound (phone keyboards are
    read through `beforeinput`). Select: two buttons. Open pop-up: a button that opens a real pop-up with the open
    sound; its X closes it with the close sound (close can be "No sound" when a combo is the open sound). Back arrow.
    Open + close in one: a 0.5 s combo on a quick-peek button.
  - Master volume, "Copy my picks" (plain list to paste to Claude) and "Reset".
- **Clips:** `public/sounds/ui/*.wav`, mono 44.1 kHz, about 1 MB in all. WAV, not MP3: encoder padding adds 20 to 50 ms
  to a 40 ms tick.
- **Playback** (`components/training-mode/sound/uiSounds.js`): one Web Audio context, created or resumed on the first
  tap; clips fetched early and decoded once. Monophonic per action, taps fire on pointer-down, ticks have a 40 ms
  debounce and +/-1.5% pitch jitter, select a 150 ms debounce.
- **Picks are stored** in `localStorage` under `tm_sound_picks_v1` (`{ tab, key, space, del, select, open, close,
  back, combo, volume }`, clip names), on that device only. Defaults are the owner's picks of 2026-12-17: tab `tick-key-3`, key/space/delete `tick-key-1`/`tick-space-1`/`tick-del-1`, select `select-clean-2`, open pop-up `combo-combo2-3`, close (X) `combo-combo-3`, back `back-clean-2`, open+close `combo-combo-3`, volume 11%.

## Wired into the app (owner preview, 2026-12-18)

The real app plays the saved picks, **for the owner only**. Regular users hear nothing new and load nothing new.

- **Gate:** `UI_SOUNDS = false` in `components/training-mode/sound/uiSoundsGate.js`. While false, the sounds play only
  with the owner preview on (`tm_owner_preview=1`, set by the Strike Lab, or `?owner=1` on a deploy preview or a local
  build; the live site ignores `?owner=1`). **To open it to everyone:** set `UI_SOUNDS = true` (and then trim
  `public/sounds/ui` to the picked clips, and give the mute a place in Settings).
- **Cost when off:** `App.jsx` imports only the gate (a few lines). The wiring (`uiSoundsWire.js`) is a lazy chunk
  that the service worker does not precache (`scripts/copy-public-assets.mjs`), and no WAV is fetched. When on, only
  the 8 picked clips are fetched (at idle), not the board's 54. (The player `uiSounds.js` itself is already in the
  main bundle because the `/sound-board` route imports it.)
- **Owner's mute on a device:** `localStorage.tm_ui_sounds_off = '1'`. Volume: the board's master volume (11% by default).
- **How it is wired:** one set of capture-phase listeners on the document (`uiSoundsWire.js`), not a hook in each
  component. The app's controls are plain DOM buttons that already say what they are in ARIA, so one reader covers
  every screen, including the many that do not use the shared components, and a tap can never fire twice.

| Sound | Plays on (pointer-down) |
|---|---|
| tab | `role="tab"` (FolderTabs, DisciplineTabs, tab lists), the tab-styled controls `.mt-tab` / `.ftb-tab` / `.dt-tab` (ModeTabs, CoachTabs, HomeModePicker, FolderTabs in radio mode), the bottom tab bar. Not the tab already shown. |
| select | `role="radio"` options (not the one already chosen), `role="switch"`, `role="checkbox"`, `aria-pressed` chips and presets (rounds presets, week target, toggles). |
| open | a modal (`role="dialog" aria-modal="true"`: GrowModal, OpenCapsule, the sheets) that appears within 0.8 s of a tap. A pop-up that opens on its own (a notice, a toast) is silent. |
| close | a button labelled Close... / Dismiss, and DONE / CLOSE inside an open modal. |
| back | a button labelled Back... (FightHeader, FitSetupKit, screen headers). |
| key / space / delete | typing in a text field (`beforeinput`, so phone keyboards work): one letter or digit, a space, a delete. Not a paste. |

- **Deliberately silent:** every other button (START and the big action buttons keep their own capsule / tap
  effects), links, sliders; a disabled control; anything inside `data-ui-sound="off"` (an element can also name its
  kind with `data-ui-sound="select"` and so on).
- **Quiet times** (nothing plays): any session player on screen (every player holds the screen awake through
  `useWakeLock`, which marks `sound/sessionFlag.js`: rounds, combos, the circuit and guided players, Quick Mission,
  camp, arcade, cardio, run, warm-up, mobility), the coach speaking or a coach line in flight (`isCoachSpeaking`,
  `isSpeechBusy`), the app's master or effects volume at zero, the page hidden, and the owner's mute. A phone on silent
  silences Web Audio on its own.
- **Not done:** a coach clip that starts while a UI sound is still sounding does not cut it (the longest pick is the
  0.5 s combo). Phones allow audio to start only on a tap's release, so the first tap after opening the app may be
  silent. Tests: `npm run test:ui-sounds`.

**Google Play:** no issue. Original synthesised sounds, no recognisable game audio, no permissions, nothing collected;
the screen is hidden and noindex.
