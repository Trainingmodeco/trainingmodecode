# Practice order (owner, 2026-12-19)

> Not in the app: removed on 2026-12-21 (`../PAD-WORK-RETURN.md`). The files named below are the code before removal.

**Learn → Drill → Shadowbox → Pad Work → Combo Coach.**

The steps are joined by hand-offs. Every hand-off below shows only where Pad Work shows: `PAD_WORK` in
`components/training-mode/PracticeMode.jsx` (false: held) or the owner preview, the same `padWork` check that shows the
PAD WORK entry. Everyone else sees Practice exactly as before.

| From | Hand-off | Where it lives |
|---|---|---|
| Learn (move card) | DRILL IT | `PracticeMoveCard.jsx` (unchanged, for everyone) |
| Drill end | **SHADOWBOX** (after the learned move's NEXT, in one row with COMBO COACH and BACK TO THE LIST so the screen fits a 360x640 phone; everyone else keeps the stacked buttons) | `PracticeRound.jsx`, prop `onShadowbox`; passed by `PracticeMode.jsx` only when `padWork` and shadow clips exist (the condition of the SHADOWBOX switch) |
| Shadowbox | **NEXT: PAD WORK ›** (outlined, under the clip grid) | `PracticeShadowboxing.jsx`, prop `onPadWork`; passed only when `padWork` |
| Pad Work result card | TAKE IT TO COMBO COACH, GO AGAIN, BACK TO PRACTICE | the page (`public/pad-work`), `padwork_next` handled in `PracticePadWork.jsx` |

After a FAIL the page shows its result card (and these buttons) only after the fail animation, about 6 s; tap the arena
to skip it. The app has the result before the animation starts, so nothing in the order waits on it.

The LEARN | SHADOWBOX | PAD WORK switch already reads in this order and is not changed.
The page's reserved `padwork_next` value `'shadowbox'` is not used: Shadowbox comes before Pad Work.

When Pad Work is released (`PAD_WORK = true`), these hand-offs show for everyone with it.

## The tabbed Practice Mode (owner, 2026-12-21; owner preview only)

The owner's words: "it has the 4 tabs on the top, and then 1 tab for practice, and another one for pad work ... the same
kind of binder tab, like with fit mode and fight mode ... there will no longer be a timer where you just throw the
combination ... having a camera is more beneficial."

Where Pad Work shows (`PAD_WORK` or the owner preview, the same `padWork` check), Practice Mode is laid out as:

1. The header (back, PRACTICE MODE, and on the PRACTICE tab SHADOWBOX › in the place COMBO COACH › had).
2. The discipline tabs (`shared/DisciplineTabs`, the profile's pick, shared with the Fight hub).
3. Two binder tabs (`shared/FolderTabs`, blue, the Fit / Fight Mode look): **PRACTICE | PAD WORK**.
   - **PRACTICE**: the Ladder as before (progress, CONTINUE · UP NEXT with DRILL IT and CUES, the groups, TEST OUT).
   - **PAD WORK**: the Pad Work page for the selected discipline, straight at its menu (`PracticePadWork.jsx`, its
     `title` and `tabs` props). The same discipline tabs and binder tabs stay on top, and are locked while a round runs.
     The page's BACK TO PRACTICE is the PRACTICE tab; the back arrow leaves Practice Mode (it asks first mid-round).

Both tabs share one geometry (30 px discipline tabs, 34 px binder tabs; smaller under 700 px of height), so nothing
moves when the athlete switches tabs. Everyone else keeps the LEARN | SHADOWBOX switch and every Combo Coach way out,
exactly as before. On ship day `PAD_WORK = true` is the one change that gives everyone this layout.

**On hold: the Combo Coach timer** (the coach calls a combination, the athlete throws it): `COMBO_TIMER_PRACTICE = false`
in `PracticeMode.jsx`. In the tabbed layout there is no way into Combo Coach: not the header's COMBO COACH ›, the drill
end's COMBO COACH / TAKE IT TO COMBO COACH (`PracticeRound.jsx`, shown only when handed `onComboCoach`), Shadowbox's
DRILL A COMBO (`PracticeShadowboxing.jsx`, likewise), or the Pad Work result card's TAKE IT TO COMBO COACH (the page
hides it on `combo=0`, `padWorkSrc(..., { combo: false })`). ALL LEARNED offers TAKE IT TO PAD WORK instead. The code is
kept; Combo Coach itself (Fight Mode's FIGHT ROUNDS) is not touched. Set the flag to true to bring the ways back.
The drill (DRILL IT, a timed round of the one move being learned) stays: it is how a move becomes learned.

## Kickboxing: some knees (owner, 2026-12-20)

Kickboxing teaches and calls straight knees, the kickboxing way: no clinch, no elbows, no flying knee.

- **Learn / Drill**: Lead Knee and Rear Knee were already on Kickboxing's list (KNEES, `practiceData.js`). A knee lesson
  (`kb_knee` in `data/practiceLessons.js`, mapped to Rear Knee in `data/practiceMoves.js`) gives the Rear Knee drill its
  calls: REAR KNEE, LEAD KNEE, JAB → CROSS → KNEE, and the rear-knee tutorial video.
- **Combo Coach**: six knee combos in the Kickboxing pool (`data/comboCoachData.js`, kb-70 to kb-75): Rear Knee,
  Jab Cross Knee, Cross Knee (easy); Jab Lead Knee Hook, Teep Jab Cross Knee (normal); Jab Cross Hook Knee Low Kick
  (hard). A knee is gated by the arsenal like any strike: a beginner is called it once a knee is learned in Practice.
- **Move Lab and Pad Work** get their knee from PR #136 (`DISCIPLINE_STRIKES.kickboxing`).

Every strike in these calls already has a plain clip in both voices; `test:combomix` (2g to 2j) and
`test:practice-moves` hold the knees in and the clinch, elbows and flying knee out of Kickboxing's pool.
