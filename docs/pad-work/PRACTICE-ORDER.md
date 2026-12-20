# Practice order (owner, 2026-12-19)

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
