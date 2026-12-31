# Training Mode Shift: Stage 01, Proving Ground

One 45 second side-view round. Plain JavaScript modules, no build step, isolated from the live app.

    npm test                       # rules, opponent, app stats, motion mapping
    python3 -m http.server 8731    # then open http://127.0.0.1:8731

| File | Job |
|---|---|
| `src/sim.js` | The fight rules. No drawing, sound or clock. State is plain JSON and can be saved mid-fight. |
| `src/moves.js` | Every strike as data: damage, reach, active ticks, frames. |
| `src/cpu.js` | The opponent. Reacts late on purpose. |
| `src/input.js` | Touch, keyboard, controller and Motion Engine V3 events, all turned into the same commands. |
| `src/render2d.js` | The side view. A first-person view would be a second file that reads the same state. |

**Art is not in this repository** because the repository is public and the new character art is not
approved for release. `assets/` needs `tm-male_jab_6f.webp`, `regular_jab_6f.webp` (both 6 cells of
416 x 360, feet centred at y 354), `tm-male_front.webp` and `gym_proving-ground.webp`.

Stand-ins today: the opponent is a recoloured hero, the coordinator is a dark shape, and POWER, SUPER,
guard, hit and knockdown reuse the jab frames. The camera is not connected; only the event mapping is tested.
