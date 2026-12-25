# Training Mode Motion Arcade • Version 17

**For Sean** — Extract the ZIP into a new folder. Open that folder alongside the main app in Claude Code. Paste the contents of CLAUDE_PROMPT.md. If you use a chat that cannot read a large ZIP, use the extracted project with Claude Code instead. The main app must be available separately for actual integration.

[Published arcade](https://training-mode-motion-arcade.civilcity5.chatgpt.site/) · [Pad Work](https://training-mode-motion-arcade.civilcity5.chatgpt.site/padwork/) · [Night Shift](https://training-mode-motion-arcade.civilcity5.chatgpt.site/night/)

## Verify the baseline

The snapshot comes from commit cd1b02a7da4163d559cf279c6a6afd5552dd73a4. The original README describes an older iteration. Use this guide for V17. The .openai hosting file identifies the original deployment. Keep it out of the main app.

From the extracted directory, use Node 24 and Python 3. The test report in TEST-RESULTS.tap records 87 passing tests and zero failures. No dependency installation was needed.

```sh
node --test "motion-engine/test/*.test.mjs"
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open http://127.0.0.1:8080/ on the same computer. Use an HTTPS staging origin for phone cameras. Serve only dist at the web root. For offline testing, first allow the automatic download to reach Offline ready. Reload both camera games without a connection, then reconnect. SHA256SUMS covers every file except the checksum list itself.

## Integration map

| Area | Files | Notes |
|---|---|---|
| Camera | dist/camera.mjs, tracking.mjs, models/, vendor/ | Preserve local inference, camera permission recovery and cleanup on exit. |
| V17 | dist/motion.mjs | Shared signal, leveling and timing. Pad Work adds compact hook recognition and brief trajectory prediction with recoil confirmation. |
| Pad Work | dist/padwork/index.html, scoring.mjs, combos.mjs, stage.mjs | Inline code handles most round logic and the host bridge. Keep pose and impact coordinates aligned. |
| Fit Mode | dist/night/night.js, range.mjs, capture.mjs, games.mjs, tempo.mjs | Squat, lunge, push-up. Tempo Challenge, Practice, Rep Rush, Survival, Circuit and Boss Battle. |
| Engine | motion-engine/src, models, test | V3 source and fixtures. Compare changes with the browser copy in dist/vendor/tm-motion/3.0.0 before shipping. |
| Motion Lab | dist/lab/catalog.json, samples/ | 134 clip metadata entries and three sample landmark replays. The test folder has additional movement fixtures. |
| Offline | dist/sw.js, offline.mjs, offline.assets.mjs | Cache pack tm-games-17 covers the two camera games. Update pack version, resource sizes and script references together. |

## Limits and next validation

The package excludes private footage, the independent main app, the full exercise video library and the recorded voice bank. Keep landmark fixtures private to development. The Lab samples demonstrate replay. Recording a user's own round for replay is future work.

Camera correction estimates sideways roll up to 15 degrees during stable standing setup. Low angles, missing joints, perspective and floor poses still need careful framing. Signal reflects joint visibility. Adaptive timing moves by 8% after two consistent outcomes, bounded at 16% either way. Test gaps, rapid repeats, and left/right cues before changing thresholds.

A sampled southpaw lead hook was recognized at 30 and 15 samples per second. This measures one motion, not round accuracy. Test real orthodox and southpaw users on Android and iOS. Compare called, attempted and credited strikes, false positives, duplicate credits and tracking gaps. Use fast front-view squats and side-view push-ups for baseline fitness tests. Collect separate examples before enabling new exercises.
