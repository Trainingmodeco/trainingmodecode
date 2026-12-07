# Ghost curse: the 7-day countdown (owner's idea, 2026-12-05, brainstorm, not built)

Status: an idea to build AFTER the ghost-stakes commit and the how-to redesign. Behind the `ghostStakes` retention flag (owner preview only until the store launch). Nothing here is shipped.

## The owner's idea (paraphrased)
Taken from the trope of the film The Ring (a countdown that ends in a consequence; keep the idea, never the film's imagery, characters or lines).
- A ghost that is not fought starts a countdown. The owner suggested 7 days (or 3).
- If the athlete does not take the challenge before it runs out, the ghost takes a portion of what they earned. "Not massive, but enough to sting a little." Video-game logic: no action, a minor punishment, never so harsh that it makes someone quit.
- After a decline: a light cackle and the ghost says "7 days". Each day the count drops: 6, 5, 4, 3, 2, and "1 day" is more intense (a growl).
- If the clock runs out: the next time the app opens it opens with a "HA", red slash lines, and the athlete sees a bit of their health drop.

## Recommendation (mine, to confirm with the owner)
1. **7 days, not 3.** It matches the existing bonus taper (full for days 0 to 3, half for days 4 to 6, then none) and the weekly rhythm. At 3 days an athlete who trains twice a week would be punished for normal behaviour.
2. **Declining is free and starts (or keeps) the clock**; it no longer costs XP on the spot. (The ghost-stakes commit charges 10 XP at decline: this idea replaces that.) The deadline is 7 days after the OFFER, so declining late cannot stretch it.
3. **The punishment hits POWER ("health"), not earned XP.** POWER is the visible health-bar style line the app already has, it drops and revives, and the app promises "nothing you earned is ever taken away: level, XP, streak and badges stay". A small, capped drop (for example 15 points of POWER) reads as the video-game hit the owner described and keeps that promise. If the owner wants XP to sting too, keep it tiny and under the level floor (the guard rail already in the ghost-stakes commit). OPEN QUESTION for the owner: POWER only, or a little XP as well?
4. **Safety valves, so it never feels cruel:** once per ghost; at most one live ghost at a time (already true), so at most about one hit every 8 days; never below the level floor; skipped for new athletes (first 14 days) and for athletes already RUSTY (do not kick someone who is coming back); fighting the ghost at any point before the end, win or lose, cancels the curse and pays the participation award.
5. **Daily countdown cue:** once per day, on the first app open while a ghost is live, a short cackle and the count ("seven days" ... "two days"), and a growl on "one day". It plays on open (no push needed). An optional opt-in push at 3 days and 1 day could be added later through the existing notification settings.
6. **The end:** when the clock runs out, the next open shows the claw slash, the "HA", the health bar dropping, then the ghost is gone and the usual cadence brings a new one later (it does not nag forever).

## What it needs
- Voice clips, both voices (CLAUDE.md voice rule): the bank already has "one" to "seven" but no "day" or "days": record "day" and "days" once per voice and join them to the existing numbers, then give the line a ghost treatment (echo, pitch, whisper) in the build step: about 4 clips, no big spend. Growl and cackles: free sounds (the sound scout of 2026-12-05 is looking for them; see docs/store/ or the chat).
- Code: the challenge clock in data/ghostChallenges.js (deadline = offeredAt + 7 days), the daily cue (once per local day, remembered in tm_ghost_challenge_v1), the expiry screen, the POWER hit in data/power.js with the guard rails, tests in the style of test-ghost-stakes, a guide step, all behind `ghostStakes`.
- IP: original ghost art and wording only.
