# Website release pack 2027-spring: Spring 2027

**Staged, not live.** Nothing in this folder touches `website/` in the repo. The live site is a loose folder on the owner's
laptop, so this release is a patch plus images, like the earlier zips.

**Window:** Spring 2027, about March to May (may slip to 2028).
**Features:** Path and stars (Arcade sagas and Training Camp as a climbing road, stars per stage); Near-miss retry (HOW CLOSE panel after a stopped session); POWER, RUSTY and REVIVE.
**App switch to flip (same release, same store build):** `data/retentionFlags.js` FOR_EVERYONE: `path: true`, `nearMiss: true`, `power: true`.
The game-over score board (`scores`) is already live since 2026-12-09, so it has no pack; it is listed as live in the review document.

## Order

Packs build on each other: apply `2027-01`, then `2027-spring`, then `2027-aug-oct`. Each `patch.diff` applies on the site as it
is after the pack before it (the first on the site as in `app` at commit `7b2242ad`, the Dec 13 2026 website PRs #81 and #82).

## How to apply (in the site folder, the one that holds `index.html`)

1. Copy this release's `assets/` folder over the site's `assets/` folder (new files only; nothing is overwritten).
2. `git apply --check patch.diff` then `git apply patch.diff` (works in a plain folder, no repo needed). Without git: `patch -p1 < patch.diff`.
3. Open `/features`, `/faq` and `/` at phone width and desktop; run `node _tools/check-page.cjs . features.html`.
4. Deploy as before. The patch bumps `?v=` on the one script it changes (none this time); no CSS file is touched, so no CSS `?v=` changes.

## What changes

Pages: features.html (3 blocks added to section 07; saga ladder band now says THE PATH; STAGE CLEAR band mentions stars), faq.html (3 entries + schema), index.html (3 "what you get" lines).

### Images (under `assets/app/`, each at 780 px and 390 px wide, all under 120 KB)

- `retention-path-saga-2027-spring.webp` and `retention-path-saga-2027-spring-390.webp`: Martial Monster as a climbing path with stars (9/20 in the header)
- `retention-path-camp-2027-spring.webp` and `retention-path-camp-2027-spring-390.webp`: Training Camp road, level 5 current, stars on cleared levels
- `retention-nearmiss-2027-spring.webp` and `retention-nearmiss-2027-spring-390.webp`: HOW CLOSE: 2 rounds to go, RETRY / COME BACK FRESH TOMORROW
- `retention-power-2027-spring.webp` and `retention-power-2027-spring-390.webp`: Home with the POWER line (72%)
- `retention-rusty-2027-spring.webp` and `retention-rusty-2027-spring-390.webp`: RUSTY pop-up with REVIVE

Real 390x844 screens at device scale 2 from the build of `app` at `7b2242ad` with the owner preview on (`tm_owner_preview=1`), fixed day and a fake clock,
seeded with sample history. No franchise names or art. Every feature of this release was captured.

### Copy added (exact)

- *faq.html*: Q: How do stars work?  A: Clearing a stage in an Arcade saga or Training Camp earns stars, up to three. Faster times, more paths cleared (Fit, Fight, both) or a clean camp run earn more. Replay a cleared stage to go for the next star.
- *faq.html*: Q: What is the HOW CLOSE panel?  A: If you stop a session partway, the end screen shows how close you were, like "2 rounds to go". You can RETRY the same session or come back fresh tomorrow. After a boss, a second try or a third session in a day, it skips the retry and tells you when to come back.
- *faq.html*: Q: What are POWER and RUSTY?  A: POWER shows on Home when you have been away: full for 3 days after a session, then it drains slowly. After a month your fighter looks RUSTY until one finished session REVIVES it. Your XP, level, badges and stars are never taken away.
- *features.html · band*: THE PATH: Ten nodes up a road. Locked nodes say CLEAR N, your current node pulses gold, cleared nodes show their stars. The boss waits at the top.
- *features.html · band*: STAGE CLEAR: Every round done and verified. Best time kept. XP banked, stars earned, campaign badge earned, next node unlocks.
- *features.html · block*: PATH AND STARS
- *features.html · band*: A ROAD, NOT A LIST: Arcade sagas and Training Camp open as a road you climb one stage at a time, with the boss or the Title Fight at the top. Tap a cleared stage to replay it.
- *features.html · band*: STARS: Clear a stage and it earns stars, up to three. A faster time, more paths cleared or a clean camp run earns more. The header counts the stars you have.
- *features.html · band*: CHASE THE NEXT STAR: Tap a cleared stage and the replay sheet shows what the next star needs and how far off you were. Replays keep your best result.
- *features.html · band*: NEXT UP: After a saga or camp session, Today's Bout on Home picks the climb back up at your current stage.
- *features.html · block*: HOW CLOSE
- *features.html · band*: HOW CLOSE: Stop a session partway and the end screen shows how close you were: "2 rounds to go", or seconds off the next star.
- *features.html · band*: RETRY OR COME BACK: RETRY runs the same session again. COME BACK FRESH TOMORROW is the other choice. Both buttons are the same size.
- *features.html · band*: WHEN A RETRY ISN'T SAFE: After a boss stage, a second try or a third session in a day, it skips the retry, tells you when to come back and offers DONE FOR TODAY.
- *features.html · block*: POWER AND REVIVE
- *features.html · band*: POWER: A slim POWER line shows on Home once you have been away. Your fighter stays at full for 3 days after a session, then it drains slowly.
- *features.html · band*: RUSTY: After a month away your fighter shows RUSTY: a greyed, dusty portrait, and a pop-up that welcomes you back.
- *features.html · band*: REVIVE: One finished session REVIVES your fighter to full POWER.
- *features.html · band*: NOTHING IS TAKEN: Time away never costs XP, levels, badges or stars. POWER only shows how long it has been.
- *index.html · Stage 02 line*: A PATH TO THE TITLE: 12 camp levels, stars on the way, a Title Fight at the top.
- *index.html · Stage 02 line*: KEEP CLIMBING: Each clear unlocks the next stage and earns stars.
- *index.html · Stage 03 band*: Every round done and verified. XP banked, stars earned. Next stage unlocks.

## Google Play wording to revisit at release

Revisit the Google Play line if the store status changed since January (the Home chip and the FAQ answer). A Play listing update (what's new, screenshots) should go out with the app update that flips these switches.
The patch itself adds no store claim: it says nothing about Google Play and leaves the existing "Coming to Google Play, January 2027" lines as they are.

## Checked

`git apply --check` on a clean copy of `website/` from `app` (in order, after the packs before it); features, FAQ and Home loaded at 390 and 1280 px with no
horizontal scroll, no broken image, no failed request and no page error; the new section looked at in screenshots at both widths.
