# Website release pack 2027-aug-oct: August to October 2027 (Halloween)

**Staged, not live.** Nothing in this folder touches `website/` in the repo. The live site is a loose folder on the owner's
laptop, so this release is a patch plus images, like the earlier zips.

**Window:** August to October 2027, close to Halloween.
**Features:** Rush mode (Surprise Rush bursts in Fight Focus and Combo Coach); Ghost stakes plus ghost sounds; Coach's Tapes.
**App switch to flip (same release, same store build):** `data/retentionFlags.js`: `ghostStakes: true`, `ghostSounds: true`, and remove `'surpriseRush'` from `HELD_SUBS`. `data/tapes.js`: `ENABLED_FOR_EVERYONE = true`.
Coach's Tapes needs its YouTube videos up first: every tape's `youtubeId` is empty today and the owner pastes links on the phone. Do not ship the tapes block until at least some tapes have a link.

## Order

Packs build on each other: apply `2027-01`, then `2027-spring`, then `2027-aug-oct`. Each `patch.diff` applies on the site as it
is after the pack before it (the first on the site as in `app` at commit `7b2242ad`, the Dec 13 2026 website PRs #81 and #82).

## How to apply (in the site folder, the one that holds `index.html`)

1. Copy this release's `assets/` folder over the site's `assets/` folder (new files only; nothing is overwritten).
2. `git apply --check patch.diff` then `git apply patch.diff` (works in a plain folder, no repo needed). Without git: `patch -p1 < patch.diff`.
3. Open `/features`, `/faq` and `/` at phone width and desktop; run `node _tools/check-page.cjs . features.html`.
4. Deploy as before. The patch bumps `?v=` on the one script it changes (none this time); no CSS file is touched, so no CSS `?v=` changes.

## What changes

Pages: features.html (3 blocks added to section 07), faq.html (3 entries + schema), index.html (2 "what you get" lines).

### Images (under `assets/app/`, each at 780 px and 390 px wide, all under 120 KB)

- `retention-rush-2027-aug-oct.webp` and `retention-rush-2027-aug-oct-390.webp`: Fight Focus round: RUSH MODE card with the coach's call
- `retention-ghost-stakes-2027-aug-oct.webp` and `retention-ghost-stakes-2027-aug-oct-390.webp`: Ghost challenge: WIN +90, LOSE +40, DECLINE -10
- `retention-tapes-2027-aug-oct.webp` and `retention-tapes-2027-aug-oct-390.webp`: Coach's Tapes shelf (public look: no owner chip or link buttons)

Real 390x844 screens at device scale 2 from the build of `app` at `7b2242ad` with the owner preview on (`tm_owner_preview=1`), fixed day and a fake clock,
seeded with sample history. No franchise names or art. Every feature of this release was captured.

### Copy added (exact)

- *faq.html*: Q: What is Surprise Rush?  A: Once in a coached Fight Focus or Combo Coach session, the coach calls a short burst: a RUSH MODE card, a strike line, then GO! GO! You throw a flurry. At most one per session, and you can switch it off in Settings.
- *faq.html*: Q: What happens if I decline a ghost challenge?  A: Declining costs 10 XP, once per challenge, and never drops you a level. Taking the fight pays XP even if you lose, and more if you win.
- *faq.html*: Q: What are Coach's Tapes?  A: Follow-along workouts filmed by the coach on YouTube. Tap PLAY, train along, then tell the app how it went. Tapes pay about 3 XP a minute, up to two a day, on your word.
- *features.html · block*: RUSH MODE
- *features.html · band*: SURPRISE RUSH: Once in a coached Fight Focus or Combo Coach session, the coach calls a burst. A RUSH MODE card, one strike line, then GO! GO! and you throw a short flurry. At most one a session.
- *features.html · band*: NEVER AT A BAD MOMENT: Not in a round's first seconds or its last stretch, and not in camp, Arcade, boss or ghost sessions.
- *features.html · band*: YOUR CALL: Switch Surprise bursts off any time in Settings.
- *features.html · block*: GHOST STAKES
- *features.html · band*: TAKE THE FIGHT: A ghost challenge shows what is on the line before you choose: WIN, LOSE or DECLINE.
- *features.html · band*: PAYS EVEN IF YOU LOSE: Fight the ghost and you earn XP even if you lose (40 XP while the challenge is fresh), plus the win bonus if you beat it.
- *features.html · band*: DECLINING COSTS A LITTLE: Say no and it costs 10 XP, once per challenge, never enough to drop you a level. The ghost waits until it is beaten.
- *features.html · band*: GHOST SOUNDS: The ghost has its own sounds: when it appears, when you accept, when you decline and when you defeat it.
- *features.html · block*: COACH'S TAPES
- *features.html · band*: FOLLOW ALONG: Pick a tape, tap PLAY and train along with the coach on YouTube. Come back and tell the app how it went.
- *features.html · band*: XP ON YOUR WORD: Tapes pay about 3 XP a minute, up to two paid tapes a day. They run on your word, not verified like a live session.
- *features.html · band*: FIT AND FIGHT: A shelf of fit and fight tapes, with the gear each one needs listed on its card.
- *index.html · Stage 02 line*: A COACH IN YOUR EAR: Combos called out loud, plus a surprise burst now and then.
- *index.html · Stage 02 line*: RACE A GHOST: Your best run, or a friend’s. Take the fight and it pays, win or lose.

## Google Play wording to revisit at release

Revisit the Google Play line. Coach's Tapes sends people to YouTube and pays XP on the athlete's word: check the Play data-safety and content answers, and the "No fake reps" wording on the site, before release.
The patch itself adds no store claim: it says nothing about Google Play and leaves the existing "Coming to Google Play, January 2027" lines as they are.

## Checked

`git apply --check` on a clean copy of `website/` from `app` (in order, after the packs before it); features, FAQ and Home loaded at 390 and 1280 px with no
horizontal scroll, no broken image, no failed request and no page error; the new section looked at in screenshots at both widths.
