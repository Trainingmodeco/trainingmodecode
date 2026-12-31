# Training Mode Shift: Stage 01, Proving Ground

One 45 second side-view round. Plain JavaScript modules, no build step, isolated from the live app.

    npm test                       # rules, opponent, app stats, motion mapping
    python3 -m http.server 8731    # then open http://127.0.0.1:8731

## Controls

| Buttons | Move | Keyboard |
|---|---|---|
| □ / ✕ / ○ | jab / cross / roundhouse | J / K / L |
| △ | super, needs a full meter. Then about four seconds of any strikes, in first person | I |
| forward + □ / ✕ / ○ | lead hook / rear uppercut / front teep | D + J / K / L |
| down-forward + ✕ / ○ | superman punch / dive kick. Rolling down to forward works too | S D + K / L |
| back, back, ○ | spinning back kick | A A L |
| up, then □ / ✕ / ○ / △ | air jab / air cross / flying kick / flying knee | W, then J / K / L / I |
| up, then down + ○ | dive kick from a jump | |
| forward, forward / back, back | dash / back step | D D / A A |
| L1, R1, L2 or R2 | guard. The knee comes up against kicks | Space |
| guard held + any strike, as theirs arrives | parry, or a check with the knee against a kick. No damage, and they stumble back | Space + J |
| options | pause | P |

On menus the pad moves between buttons and ✕ presses.

## Parry and super

Parry: `PARRY` in `src/sim.js`. A press catches a strike for 16 ticks, or up to 7 ticks after a block. A parry that catches
nothing leaves you open for about a third of a second. Guard alone is still a normal block.

Super: `SUPER` and `POV` in `src/moves.js`. The face slides in (`charge`), then the player strikes in first person (`pov`),
and the last strike burns in slow motion (`finish`). The clock waits. Only the burning strike can knock out. All
directions work during it. If the player does nothing, a burning cross is thrown. The opponent's super has the same
entrance but stays in side view, so it can still be blocked or parried.

## Practice and outfits

Practice: a silhouette that either does nothing or strikes back at the chosen level. No clock, no knockout, the
player's super is always full, and health refills once a fighter is left alone. Rules: `practice` in `src/sim.js`.

Outfits: `OUTFITS` in `src/main.js`. Each is a full set of strips, loaded when picked. The choice is kept on the device.

The whole list is one table, `COMMANDS` in `src/moves.js`.

| File | Job |
|---|---|
| `src/sim.js` | The fight rules. No drawing, sound or clock. State is plain JSON and can be saved mid-fight. |
| `src/moves.js` | Every strike as data: damage, reach, active ticks, frames. |
| `src/cpu.js` | The opponent. Reacts late on purpose. |
| `src/input.js` | Touch, keyboard, controller and Motion Engine V3 events, all turned into the same commands. |
| `src/render2d.js` | The side view. |
| `src/renderFp.js` | The super: face, starfield, first-person strikes and fire. Reads the same state. |

**Art is not in this repository** because the repository is public and the new character art is not
approved for release. `assets/` needs `tm-male_front.webp`, `gym_proving-ground.webp` and, for each of
`tm-male`, `tm-ring`, `tm-boxing`, `tm-shirt` and `regular`, every strip listed in `STRIPS` in `src/moves.js`. Every cell is 620 x 390 with the point between the feet at x 250, y 382.
Walking back plays `step` in reverse.
The super needs `<who>_face.webp` for everyone, `<outfit>_pov.webp` for the hero (three cells, 595 x 616: straight arm, raised arm, leg)
and `regular_front.webp` for the opponent (six cells, 735 x 626: guard, hit left, hit right, chin up, body, dazed).

Stand-ins today: the opponent is a recoloured hero, the coordinator is a dark shape, and hit,
knockdown and getting up tilt the guard drawing. Both fighters stand orthodox: left hand and left foot lead.
The controller is tested with simulated DualShock 4 presses, not yet with a real one.
The camera is not connected; only the event mapping is tested.
