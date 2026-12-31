# Training Mode Shift: Stage 01, Proving Ground

One 45 second fight, side-on or in first person, with four fighting styles and three opponents.
Plain JavaScript modules, no build step, isolated from the live app.

    npm test                       # rules, opponents, app stats, motion mapping
    python3 -m http.server 8731    # then open http://127.0.0.1:8731

## Buttons

□ ✕ ○ (J K L) strike, △ (I) is the super, L1/R1 (Space) guards, the touch pad button or right stick click (T) changes
style, options (P) pauses. On a phone the style button is at the top of the screen. Held directions and double taps
change the strike, the captions on the buttons follow live, and the pause screen lists every move of the current style.
The lists come from one table, `STYLES` in `src/moves.js`.

| Style | Only here |
|---|---|
| Boxing | Bob and weave (down, alone) under punches, body jab, body hook, overhand. No kicks |
| Kickboxing | Low, high and side kick, double kick (○ ○), spinning back kick, scissor kick, dive kick |
| Muay Thai | Elbow, rising elbow, clinch knee, flying knee, teep, low kick |
| MMA | Takedown and ground punches, spinning back fist, superman punch, overhand, low kick |

- Weave: `WEAVE` in `src/sim.js`. Beats punches to the head, not kicks or body shots. The next strike back hits harder
- Takedown: `GROUND`. Goes through a guard. Stopped by a jump, a back step, punching first or a parry. The fighter below mashes to escape
- Parry: `PARRY`. Guard held + any strike as theirs arrives. Against a kick the knee comes up
- Body shots drain stamina, low kicks slow the walk
- Super: `SUPER` and `POV`. The clock waits, only the burning last strike can knock out

## Link to the app

The app builds a fighter card from its training history, the game fights with it and sends back counts, the app works
out the XP. No server. The game never reads the app's storage and never names an XP number.

| File | Does |
|---|---|
| `src/card.js` | `buildCard` (app side), `readCard` (game side), which training feeds which stat, which moves are earned |
| `src/result.js` | What a fight sends back, `checkResult` and `awardFor` (app side) |
| `src/link.js` | The messages. Only on with `?embed=app`, inside a frame on the same site |
| `test/host.html` | A stand-in for the app with made-up history |

- Stats come from lifetime XP, 15 to 100. A first day card fights with the same numbers as no card. `TOP` in `src/sim.js` is a fully trained fighter
- Special moves (`SPECIALS`) open with training. A locked one throws the next best strike. No card or practice: all open. `EARN = false` opens them for everyone
- Strikes learned in the app's Practice hit 10% harder (`LESSONS`)
- XP (`PAY`): a button fight earns 2, five times a day, and does not raise stats. Camera fights earn Pad Work's 30 a minute, up to three minutes a day
- Outside the app, Your fighter on the title screen offers made-up athletes

## First person

`createMatch({ fp: true })`. The same rules with a camera behind your own fists. Every opponent strike is announced
(`tell`, with a word and a shape: LEAN, LEAN LEFT, LEAN RIGHT, CHECK, BLOCK) and has an answer. Strikes from too far away
step in by themselves, so the player never has to walk. Stick or pad: left and right lean, up steps in, down steps back.
Orthodox or southpaw. The super is a flurry thrown for you, then a burning strike. No takedowns here: MMA gets a knee.

Camera play: `src/camera.js` uses Pad Work's camera and motion engine unchanged. It needs `camera.mjs`, `motion.mjs`,
`tracking.mjs`, `vendor/` and `models/` from `../motion-arcade-v17/dist/` copied next to `index.html`, and localhost or
https. Without them the menu says so and buttons still work. Nothing is recorded or sent. If the body leaves the picture
the fight waits. A knee lifted into a kick counts as a check.

## Practice and outfits

Practice: a silhouette that either does nothing or strikes back at the chosen level. No clock, no knockout, super always full.
Outfits: four for the hero, `OUTFITS` in `src/main.js`. Opponents: `FOES`, same file. Choices are kept on the device.

| File | Job |
|---|---|
| `src/sim.js` | The fight rules. No drawing, sound or clock. State is plain JSON and can be saved mid-fight |
| `src/moves.js` | Every strike and style as data |
| `src/cpu.js` | The opponents, one kit per style. React late on purpose |
| `src/input.js` | Touch, keyboard, controller and Motion Engine V3 events, all turned into the same commands |
| `src/camera.js` | Camera to Motion Engine events, and leaning |
| `src/render2d.js` | The side view |
| `src/renderFp.js` | First person and the super |

**Art is not in this repository** because the repository is public and the character art is not approved for release.
`assets/` needs `gym_proving-ground.webp`, `tm-male_front.webp`, and `<who>_<strip>_<frames>f.webp` for every strip in
`STRIPS`: heroes `tm-male`, `tm-ring`, `tm-boxing`, `tm-shirt`; opponents `regular`, `fem`, `reel` (what those two lack is
listed in `FOES`). Cells are 620 x 390, the point between the feet at x 250, y 382. Close up: `_face` for everyone,
`_pov` for heroes (straight arm, raised arm, leg, elbow, knee), `_front` (guard, hit left, hit right, chin up, body, dazed)
and `_atk` (jab, cross, hook, teep, roundhouse, high guard) for opponents.

Not proven yet: a real controller (tested with simulated presses), a real phone, and a real person in front of a real
camera (tested by feeding recorded practice clips in as the camera).
