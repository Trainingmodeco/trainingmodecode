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

## Wiring it in later (not done)

No real screen plays these sounds yet. When the owner has chosen, either bake the chosen names into
`DEFAULT_PICKS` and call `playUi(kind)` from the real controls (on pointer-down), or drop the picker and keep only
the chosen WAVs. Rules for that step:

- **Never over a starting coach clip.** If a coach clip starts within the sound's length, skip the UI sound (or duck it
  well under the voice). The coach always wins.
- No UI sound in a workout player's hot path unless the owner asks; a UI-sound mute belongs in Settings first.
- Trim `public/sounds/ui` to the chosen clips so the app does not ship 54 files.

**Google Play:** no issue. Original synthesised sounds, no recognisable game audio, no permissions, nothing collected;
the screen is hidden and noindex.
