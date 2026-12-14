# Website release pack 2027-01: January 2027

**Staged, not live.** Nothing in this folder touches `website/` in the repo. The live site is a loose folder on the owner's
laptop, so this release is a patch plus images, like the earlier zips.

**Window:** January 2027 (with the Google Play launch).
**Features:** Weekly streak with Today's Bout and 1UPs; Favorites (YOUR GO-TOS on Home).
**App switch to flip (same release, same store build):** `data/retentionFlags.js` FOR_EVERYONE: `weeks: true` (weekly streak, Today's Bout, 1UP) and `favorites: true` (YOUR GO-TOS).
1UP lives inside `weeks` today. RETENTION-PLAN.md's table puts the 1UPs in spring and says to split them out; this pack follows the owner's final plan (1UPs in January), so no split is needed and that table row should be updated.

## Order

Packs build on each other: apply `2027-01`, then `2027-spring`, then `2027-aug-oct`. Each `patch.diff` applies on the site as it
is after the pack before it (the first on the site as in `app` at commit `7b2242ad`, the Dec 13 2026 website PRs #81 and #82).

## How to apply (in the site folder, the one that holds `index.html`)

1. Copy this release's `assets/` folder over the site's `assets/` folder (new files only; nothing is overwritten).
2. `git apply --check patch.diff` then `git apply patch.diff` (works in a plain folder, no repo needed). Without git: `patch -p1 < patch.diff`.
3. Open `/features`, `/faq` and `/` at phone width and desktop; run `node _tools/check-page.cjs . features.html`.
4. Deploy as before. The patch bumps `?v=` on the one script it changes (`js/features.js?v=2027-01`); no CSS file is touched, so no CSS `?v=` changes.

## What changes

Pages: features.html (new section 07 KEEP GOING, new tab, subtitle and meta), faq.html (4 entries + FAQ schema), index.html (Fit panel line), js/features.js (section list, `?v=2027-01`).

### Images (under `assets/app/`, each at 780 px and 390 px wide, all under 120 KB)

- `retention-week-home-2027-01.webp` and `retention-week-home-2027-01-390.webp`: Home: week chip (9 weeks, 1UP x2), Today's Bout card
- `retention-week-end-2027-01.webp` and `retention-week-end-2027-01-390.webp`: End of session: training day strip
- `retention-gotos-2027-01.webp` and `retention-gotos-2027-01-390.webp`: Home: YOUR GO-TOS row (Combo Coach, Fight Focus, Cardio)

Real 390x844 screens at device scale 2 from the build of `app` at `7b2242ad` with the owner preview on (`tm_owner_preview=1`), fixed day and a fake clock,
seeded with sample history. No franchise names or art. Every feature of this release was captured.

### Copy added (exact)

- *faq.html*: Q: How does the weekly streak work?  A: You choose how many days a week to train, from 2 to 6. Hit that number and the week counts; weeks in a row make your streak. A week chip on Home shows where you stand.
- *faq.html*: Q: What is Today's Bout?  A: A card at the top of Home with today's pick, usually what you did last time or something fresh. It is chosen when the day starts and stays all day. Finish a session you started from it and you earn +25 XP, once a day.
- *faq.html*: Q: What is a 1UP?  A: A spare life for your weekly streak. If a week falls short of your target, a 1UP is used and your streak stays. You start with one, earn another every 4 weeks on target, and can hold two.
- *faq.html*: Q: What are Your Go-Tos?  A: Three shortcut tiles on Home that follow what you trained most last week. They appear after your first two weeks and six sessions, and change once a week.
- *features.html · subtitle*: Seven sections. Every session verified before it pays XP.
- *features.html · tab*: KEEP GOING
- *features.html · chip*: WEEKLY STREAK / HIT YOUR WEEK
- *features.html · heading*: SHOW UP. KEEP GOING.
- *features.html · lead*: Reasons to come back tomorrow, and next week.
- *features.html · block*: YOUR WEEK
- *features.html · band*: WEEKLY STREAK: Pick how many days a week you train, 2 to 6 (it starts at 4). Hit your days and the week counts. Your streak is the weeks in a row. A week chip on Home shows where you stand.
- *features.html · band*: TODAY'S BOUT: One card on Home, picked when the day starts and kept all day. Finish a session you start from it for +25 XP, once a day. SURPRISE ME swaps it for something new.
- *features.html · band*: 1UP: A spare life for your streak. If a week falls short, a 1UP covers it and the streak survives. You start with one, earn another after 4 weeks on target, and can hold two.
- *features.html · band*: AFTER EVERY SESSION: A strip in YOUR PROGRESS shows your training day and how the week is going, and tells you when you hit your target.
- *features.html · block*: HOME SHORTCUTS
- *features.html · band*: YOUR GO-TOS: Home's three shortcut tiles follow what you trained most last week. They appear after two weeks and six sessions, and change once a week, never in the middle of one.
- *features.html · band*: ONE TAP: Tap a tile to start that mode straight from Home. Combo Coach, Cardio, Fight Focus: whatever you reach for most.
- *index.html · Stage 02 line*: NO PLANNING: One tap builds today’s workout. Or take Today's Bout.

## Google Play wording to revisit at release

Home page chip and FAQ currently say "Coming to Google Play, January 2027" (set by the earlier website PR #81, not touched by this patch). At release, change both to the real status (live link or "Now on Google Play"). Do not apply this pack before the store build that turns the switches on is approved and live.
The patch itself adds no store claim: it says nothing about Google Play and leaves the existing "Coming to Google Play, January 2027" lines as they are.

## Checked

`git apply --check` on a clean copy of `website/` from `app` (in order, after the packs before it); features, FAQ and Home loaded at 390 and 1280 px with no
horizontal scroll, no broken image, no failed request and no page error; the new section looked at in screenshots at both widths.
