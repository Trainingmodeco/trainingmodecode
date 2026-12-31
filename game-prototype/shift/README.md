# Training Mode Shift: Stage 01, Proving Ground

One 45 second side-view round. Plain JavaScript modules, no build step, isolated from the live app.

    npm test                       # rules, opponent, app stats, motion mapping
    python3 -m http.server 8731    # then open http://127.0.0.1:8731

## Controls

| Buttons | Move | Keyboard |
|---|---|---|
| □ / ✕ / ○ | jab / cross / roundhouse | J / K / L |
| △ | super, needs a full meter. **Stand-in: the owner has not decided the super yet** | I |
| forward + □ / ✕ / ○ | lead hook / rear uppercut / front teep | D + J / K / L |
| down-forward + ✕ / ○ | superman punch / dive kick | S D + K / L |
| back, back, ○ | spinning back kick | A A L |
| up, then □ / ✕ / ○ / △ | air jab / air cross / flying kick / flying knee | W, then J / K / L / I |
| up, then down + ○ | dive kick from a jump | |
| forward, forward / back, back | dash / back step | D D / A A |
| L1, R1, L2 or R2 | guard | Space |
| options | pause | P |

The whole list is one table, `COMMANDS` in `src/moves.js`.

| File | Job |
|---|---|
| `src/sim.js` | The fight rules. No drawing, sound or clock. State is plain JSON and can be saved mid-fight. |
| `src/moves.js` | Every strike as data: damage, reach, active ticks, frames. |
| `src/cpu.js` | The opponent. Reacts late on purpose. |
| `src/input.js` | Touch, keyboard, controller and Motion Engine V3 events, all turned into the same commands. |
| `src/render2d.js` | The side view. A first-person view would be a second file that reads the same state. |

**Art is not in this repository** because the repository is public and the new character art is not
approved for release. `assets/` needs `tm-male_front.webp`, `gym_proving-ground.webp` and, for each of
`tm-male` and `regular`, every strip listed in `STRIPS` in `src/moves.js`. Every cell is 620 x 390 with the point between the feet at x 250, y 382.
Walking back plays `step` in reverse.

Stand-ins today: the opponent is a recoloured hero, the coordinator is a dark shape, and hit,
knockdown and getting up tilt the guard drawing. Both fighters stand orthodox: left hand and left foot lead.
The controller is tested with simulated DualShock 4 presses, not yet with a real one.
The camera is not connected; only the event mapping is tested.
