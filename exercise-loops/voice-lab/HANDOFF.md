# Coach voice: make it sound natural and human (hand-off, 2026-12-01)

The owner's goal: the coach must sound like one natural, human voice. **No cuts, no clicks, no blips, no choppy joins.**
Read `CLAUDE.md` ("The coach's voice", "Natural-sounding lines", the model and overage rules) first. This file is what was learned and decided in the chat that wrote it.

## What the owner decided (they listened to the test page: https://claude.ai/artifact/5Xkr8eBZ24qfLBCBE3iMPZ)

- Five lines said four ways, both voices. **A** = as the app plays today, **B** = same clips with the dead air trimmed, **C** = the whole line in ONE take, **D** = every sentence its own take, joined with a short pause.
- Verdict: **C and D both sound great, A and B do not.** The first D had small "snap / voice blip" errors. Cause found: those test takes were raw generator output with a rough trim, so some carried the generator's click and four male takes started or ended cut off. The bank's own cutter (`scripts/voice-takes/plain.mjs --sentence`) removes the click and `headRoomMs` / `tailRoomMs` catch the cut-off ones. Rebuilt D from cutter output: every line starts and ends in silence. The owner has not yet heard the rebuilt D.
- **Approved, in order:** (1) trim the dead air and shorten the gaps across the whole bank, free; (2) a **pilot of about 35 credits**: record about 100 fixed lines as sentence takes and measure how many takes are usable; (3) the PR for the 85 new library moves (the previous chat does that one). Anything beyond the pilot needs the owner's yes, with a credit figure.

## Why the coach sounds choppy today (measured, `tools/`)

- Of the 403,000 lines the app can say, the average is **3.8 clips** and only **10%** are a single clip (Workout Builder 7.5 clips a line). About half of Workout Builder sentences and a third of Quick Mission sentences are tiled from word-sized pieces.
- The realised silence at a seam in the middle of a line is a **median of about 370 ms** (p10 140, p90 430), against 280 ms planned: every clip carries its own head and tail silence and the player (`data/voiceClips.js`, gaps in `data/voicePhrases.js`: GAP_STRIKE .03, GAP_SENTENCE .28, GAP_COMMA .10, GAP_COLON .15) butts clips at exact times with no fades. Natural speech has far less.
- About 70% of clips end with a falling pitch like a full stop even where speech carries on (pitch estimate is approximate). Loudness steps at seams are small (median 1 dB).
- The line space is large: 103,754 distinct sentences, 5,983 templates once numbers and move names are slots; 298 templates cover 95% of what is said. Outside Cardio Mode (already carrier takes) about **24,950** distinct sentences are still more than one clip: 15,108 carry a number, 9,842 are words only (many "Up next: <move>.").
- Recording every combination is impossible, so the plan is **D: one take per sentence**, with a move name or a number in a sentence of its own.

## The plan (this chat's job: steps 1 and 2; step 3 only with a yes and a credit figure)

1. **Trim and tighten (free, one PR into `app`).** Re-encode every clip in `public/voice/female` and `/male` with silence trimmed to the voiced edge, **keeping soft onsets and decays** (`plain.mjs` keeps about 45 ms before the voice and 60 ms after; the prototype in `tools/ab-render.mjs` trims much tighter and is only a sketch: do not copy its margins, a hard cut into an "s" or a plosive IS a snap). Short fades, no clicks, loudness unchanged (-16 LUFS). Update `ms` in both manifests and bump both bank versions so phones refetch. Then shorten the gaps (start near sentence .15, comma .05, colon .08, strike .02) and, if worth it, a 10 to 20 ms crossfade where the gap is under 20 ms. Check by numbers with `tools/join-stats.mjs` (target: realised seam silence near 150 ms, not 370) and every test below. Keep playback rate handling (`planMs`) and tests that assume durations correct.
2. **Pilot (about 35 credits).** From `tools/c-sizing.mjs` take the roughly 100 most common fixed (no move name, no number) sentences that are still stitched. Record each as ONE take per voice. Cut with `plain.mjs --sentence`. Install as `sentence` or plain keys (bank key rules in `data/voicePhrases.js`: a sentence of several phrases is keyed by its phrases joined with `, `). Report the usable-take rate, the credits spent and the credits per installed sentence; then give the owner the cost of step 3.
3. **Step 3, only after a yes:** number sentences people hear (sets, reps, seconds, rest: about 400 with sensible values) and one sentence per move name ("Up next: Goblet Squats.": about 470 names). This changes what the coach says for transitions ("Straight into X", "Skipping to X", "Back to X", "X complete" would all become the one name sentence), so the owner approves the wording first. Rough cost with the observed price and a 70 to 80% usable rate: 340 to 400 credits for steps 2 and 3 together; the balance was 494 on 2026-12-01.

## Recording facts (hard-won)

- Generator: Higgsfield `seed_audio`. Female: `medias: [{ value: 'ace2fa4f-5c6a-4739-9bc0-c91497d6f409', role: 'audio_references' }], speech_rate: 20`. Male (Andre): `voice_id: 'f1e8226e-2248-4d5f-b43c-0a79e9949dbf', voice_type: 'preset'`. `use_unlim: false`.
- **Price is about 0.15 credit a take** (not 0.3, not by audio length: 16 test takes cost 2.4 credits). Max **8 jobs in flight**; extra submissions are refused (not a permission refusal): drop those indexes and resubmit later. About four requests every 20 s; a batch of 8 takes about a minute.
- **Spell numbers out in the prompt** ("Sixty seconds.", "Ten reps."). "60 seconds." came back as 38 s (female) and 56 s (male) of audio.
- TRX and MMA must be written "T R X" / "M M A".
- Usable-take rate: plain names (strict judge) female 29%, male 47% per take; sentence takes: female 7 of 7, male 4 of 7 first time (three male takes ran into the file edge). Plan for 70 to 80%.
- A take is usable when `plain.mjs --sentence` reports `groups` 1, `otherVoiceMs` 0, `headRoomMs` >= 10, `tailRoomMs` >= 20 (prefer more), no pause over 0.32 s, lufs -16, and the first and last 10 ms of the cut file are silent. The judge in `exercise-loops/factory/tools/voice-names.mjs` (`--requests`, `--urls`, `--cut`, `--rejudge`, `--status`) does this for plain names; sentence takes need the `--sentence` cut, so extend or copy it. Do not install a take that fails its numbers: record again.
- The recording loop is mechanical: use a **Haiku** subagent for submit / wait / register (it did 700 takes). It must stop at a credit floor, never resubmit on a timeout, and stop at once on a permission refusal (a classifier refused one over-wide batch: the scope had grown beyond what the owner approved; keep to the approved scope and credit figure).
- Higgsfield MCP tools are deferred: load them with ToolSearch before use. `jobs_wait` is at most 15 s a call.
- Download result URLs with `curl -s -f -o file.wav <url>`.

## Acceptance (what "natural and human, no cuts or blips" means in numbers; you cannot listen, the owner does)

- Every new and re-encoded clip: starts and ends in silence (first and last 10 ms near zero), head/tail room above, no stray second group, no other voice, -16 LUFS.
- Realised seam silence at sentence joins near 150 ms (join-stats), at comma/colon joins near 60 to 80 ms, none over 300 ms.
- Build a fresh listening page for the owner (same shape as the existing one: A = today's bank, B = new bank, plus D sentence takes) before calling anything done. The owner decides by ear.
- `npm run -s test:clips && npm run -s test:voice && npm run -s test:spoken`, then `npm run -s voice:coverage -- --strict`, `npm run -s test:loops` and `npm run -s lint`, `npx tsc --noEmit`. Ship only by PR into `app` with green CI (about an hour); never merge with red.

## Tools in `tools/` (run with `node --no-warnings --import ./scripts/extensionless-loader-register.mjs <file>`)

- `stitch-stats.mjs`: clips per line by feature. `join-stats.mjs` (`PER=12`): silence, loudness and pitch at seams. `templates.mjs`: template counts. `c-sizing.mjs` (`OUT=<file.json>`): the distinct sentences still stitched, with feature and how each plays.
- `ab-render.mjs` (`OUT`, `LINES`) and `d-render.mjs` (`D`, `LINES`): render the comparison lines. `samples/` holds the sentence takes (cut by the bank's cutter) and the one-take lines used in the test page; `samples/lines.json` the five lines.
- Scratch files from the first chat are gone: regenerate lists with the tools above.

## Not part of this task

Three library moves wait for the owner (see `exercise-loops/PENDING.md`); one female name take ("Box jump push up burpees") was hand-picked and is worth a listen; the loop batch 2 and the hub redesign are other chats.

## Results (2026-12-01, second chat)

- **Step 1 done** (PR #31): `scripts/voice-takes/trim-bank.mjs` trimmed 208 female and 170 male clips (the rest already sat at the bank's margins); gaps now sentence .04, comma .01, colon 0, strike .02. Realised seam silence (join-stats) 380/360 ms -> 150/140 ms (female/male); sentence seams 160/150, comma 70/110, colon 90/100.
- **Step 2 pilot**: only **69** fixed (no number, no move name) sentences outside Cardio Mode were still stitched, so the pilot covered all of them (`tools/voice-sentences.mjs`, work list built from `c-sizing`-style sweeps). 125 takes, **55 passed (44%)**: 28 female, 27 male; 26 sentences in both voices. Spent **32.6 credits** (493.47 -> 460.87): **0.26 credit a take**, not 0.15. The price follows the audio the generator returns: about **0.08 credit per second** (the raw file, padding included). About 1.25 credits per sentence installed in both voices.
- Why takes failed: the voice running into the file edge (cut off, or a click on the last 10 ms), very slow reads of short lists ("Wall, ground, feet."), and second breaks inside a phrase. A comma pause of 0.32 to 0.7 s is NOT a failure for a sentence take when there is no more than one pause per comma: plain.mjs --sentence cuts it down to 0.30 s, which is what the bank's sentences hold. The judge in `voice-sentences.mjs` says so (`--rejudge` re-reads stored numbers).
- Step 3 not started; it waits for the owner's yes and a credit figure.
