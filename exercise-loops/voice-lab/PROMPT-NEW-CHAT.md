# Prompt to start the new chat (copy everything below the line)

---

You are working on the Training Mode app (repo trainingmodeco/trainingmodecode). Start by reading `CLAUDE.md`, then `exercise-loops/voice-lab/HANDOFF.md` (everything decided and measured so far, the recording facts, the acceptance numbers and the tools). Branch off the latest `app`.

**Goal: the coach voice must sound as natural and human as possible, with no cuts, no clicks, no blips and no choppy joins.** The owner has listened to a test page and chose whole-sentence recordings; stitched word and phrase pieces are what sounds wrong.

**Do these two jobs, in order (the owner approved both):**
1. **Trim and tighten the whole voice bank** (free): re-encode every clip in both voices with silence trimmed to the voiced edge, KEEPING soft onsets and decays (a hard cut is a snap), short fades, same loudness; shorten the gaps in `data/voicePhrases.js`; update the manifests' `ms` and bump both bank versions. Prove it by numbers with `tools/join-stats.mjs` (realised silence at a seam from about 370 ms to about 150 ms) and the test commands in the handoff. One PR into `app`, merge only with green CI.
2. **Pilot, at most 35 credits:** record about 100 of the most common fixed sentences that are still stitched, one take per sentence per voice, cut with the bank's cutter in sentence mode, install, and report the usable-take rate, credits spent and credits per installed sentence. Then give the owner the price of the rest (number sentences and one sentence per move name) and WAIT for their yes. Do not spend past the pilot figure.

**Before anything is called done, build a listening page for the owner** (like https://claude.ai/artifact/5Xkr8eBZ24qfLBCBE3iMPZ: today's bank against the new bank, both voices). The owner judges by ear; you judge by the numbers in the handoff.

**Use the cheapest model that does each job well** (the owner is saving tokens): you (Sonnet) for the code and the numbers; a Haiku subagent for the mechanical record / wait / register loop; scripts instead of agents for anything measurable; no workflow panels. Switch to Opus only if Sonnet has failed at the player or encoding change, and say why. Never run into paid usage: if a usage limit stops you, pause or drop to a cheaper model and tell the owner.

Hard rules: only a take that passes its numbers is installed (record again otherwise); numbers are spelled out in recording prompts; at most 8 jobs in flight; stop at once on a permission refusal; never retry a timed-out submission blindly; never touch the live database; keep the owner's email private. When you finish, tell the owner in plain, short words what changed and what it cost in credits.
