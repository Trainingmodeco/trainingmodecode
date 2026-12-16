# TECHNICAL NOTES
## Stack (keep unless justified otherwise)
HTML5 Canvas 2D + vanilla JS, zero dependencies. Fixed-timestep-ish loop
(dt clamped), WebAudio synth SFX, pointer-event touch controls. Runs the
app's real `fighterProfile.js` math inline (pure JS — the reason this
stack beats Godot for us). Publish path: Claude artifact / any static
host now → Capacitor (Android/iOS) and Electron (PC/Steam) later.

## Current architecture (v0.1, index.html, 409 lines)
Single file: profile engine → audio → input → entities (P, grunts, flex)
→ waves/camera → combat helpers (hitstop/shake/particles) → canvas-drawn
puppet renderer → HUD → state machine (title/play/won/lost/result).

## Planned v0.2 refactor (Jan W2–W3) — modular, per plan rules
src/engine (loop, input, camera, audio) · src/combat (hitbox, damage,
state machine) · src/entities (player, enemy base, flex) · src/render
(sprite loader, animator, parallax, HUD) · src/data (profiles, moves,
waves) · index.html = shell. Sprite animator replaces puppet renderer;
puppets stay as fallback until sprite sets land.

## Known debt / issues (from v0.1 audit)
Monolith file · no block/dodge · one attack button (no heavy) · no enemy
telegraphs (grunts hit without windup) · no hitbox debug overlay · no
run/dash · stamina doubles as special meter (plan wants separate meter) ·
no pause menu UI · synth-only audio · placeholder art.
