# Prompt for the laptop session (copy everything below the line)

---

You are continuing work on the Training Mode app's coach voice (repo trainingmodeco/trainingmodecode), on the owner's laptop. A cloud
session did the work so far; everything it learned is in the repo.

1. Get the branch: `git fetch origin ccr-05e82ce5-fl0k1p && git checkout ccr-05e82ce5-fl0k1p` (commit `f0884b28` or later).
2. Read `CLAUDE.md`, then `exercise-loops/voice-lab/HANDOFF-2026-12-03.md` (what is done, what is waiting on me, how to run each step),
   then `exercise-loops/voice-lab/HANDOFF.md` for the background.

The goal: the coach must sound like one natural, human voice, with no cuts, clicks, blips or choppy joins. I prefer whole sentences
recorded as one take.

Next, in this order:
- **ElevenLabs voice-clone test.** I have an ElevenLabs account. Walk me through the Starter $1 first month and the API key, then have me
  set `ELEVENLABS_API_KEY` in my own terminal (never paste it in the chat or a file). Build the samples with `clone/mkpack.mjs`, run
  `tools/clone-test.mjs` for both voices on `clone/lines.json`, and let me hear the cloned lines next to today's bank (a small local HTML
  page is fine). Tell me the characters used. Ask me first to confirm I have the right to clone both voices.
- Then ask me, one at a time, about the open items in the handoff: softer starts for the 2,533 abrupt clips (free), re-recording the
  268 choppy short clips (about 60 to 70 credits), and a pull request into `app`.

Rules: use the cheapest model that does each job well (see `CLAUDE.md`); never spend credits without my yes and a figure; install only a
take that passes its numbers; run the voice tests after every bank change; do not push to any branch but `ccr-05e82ce5-fl0k1p`; open a
pull request only when I ask. When you finish a step, tell me in short, plain words what changed and what it cost.
