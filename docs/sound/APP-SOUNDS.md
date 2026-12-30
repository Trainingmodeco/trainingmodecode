# App sounds: buttons and pop-ups

The owner picked every sound (2026-12-29); they were mixed and mastered as one set. One listener
covers the whole app, so no screen has to call anything.

| Part | Where |
|---|---|
| Which button or pop-up makes which sound | `components/training-mode/sound/appSoundRules.js` |
| Sound name to file | `components/training-mode/sound/appSoundFiles.json` |
| The player and the listener (started in `App.jsx`) | `components/training-mode/sound/appSounds.js` |
| The files | `public/sounds/app/` (short ones wav, the rest mp3, about 1 MB in all) |
| Tests | `npm run test:app-sounds`, and `npm run e2e:app-sounds` after `build:web` |

## The rules of the set

- One tap, one sound. A Start or yes that opens a pop-up is heard first, then the pop-up's own sound.
- A button that only opens a pop-up is silent: the pop-up makes the sound (More Options, Customize, Stop).
- No pick of its own: the bottom-bar tick for a small choice, the Start sound for Build Workout and
  Drill It, the card tap for everything else.
- The Ghost Challenge pop-up and a win over a ghost keep their earlier approved sounds
  (`data/ghostSounds.js`), so nothing is added there. Its picks are in the set, unused.
- Rush Mode's pop-up opens silently: the owner turned that one off.
- Sounds follow the app's volume, mix with the athlete's own music, and drop under the coach.
- Cardio's RUN / MACHINE / ROUNDS, the Workout Builder's QUICK / CUSTOM and All Programs' FIT / FIGHT sound like QUICK / BUILD / PROGRAMS; its three STARTs and the
  one-tap quick starts play the big start sound (owner, 2026-12-30).
- Settings, BUTTON SOUNDS: OFF quiets taps and pop-ups (the ghost's too), never the coach, bells or
  beeps. On unless switched off; saved with the audio settings (`buttonSounds`).
- Nothing plays before the first touch (browsers block it).

## Changing things

- **Swap a sound:** add the new file under a new name (names are cached for good), point
  `appSoundFiles.json` at it, delete the old file. Match the loudness of the others: loudest 200 ms
  about -24 LUFS for a tap, -22 for a pop-up button, -20 for a main button, -21 for a pop-up
  opening, -18 for a reward; peaks at or under -1.5 dBFS.
- **Rename a button or a pop-up title:** rules match on labels, so check it in `appSoundRules.js`.
- **New pop-up:** add it to `DLG` (its dialog title) or `PAGES` (a button only it has), its yes to
  `GO`, and three files: `<name>.open`, `.go`, `.close`.

`SoundBoard.jsx` and `uiSounds.js` are the earlier owner-only sound picker and are not used by the app.
