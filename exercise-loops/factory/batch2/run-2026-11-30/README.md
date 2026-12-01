# Batch 2 render run, 2026-11-30

- Credits: 900.07 at the start, 602.07 at the end (298 spent, all on the 35 loops made; refused renders were refunded).
- 35 loops on the board's REVIEW tab (`assets.tsv`: segId, loop asset, poster asset).
- 6 failed: the render service refused the clip twice with "nsfw / something went wrong", no credits spent:
  Plyo Push-Ups (edf98098bd-02), Dumbbell Bench Press Decline (45f487f753-01), Wrist-assisted one-arm pull-up (2fdbe0d359-02),
  Gorilla squat walks (62cd1e6b60-01), Hack Squat (25c4c55473-02), Concentration Curls (46a6ebaf54-01).
- About one in four first tries was refused this way; retries with the same clip mostly failed again, so a new export of the footage is the fix.
- `queue-runs.json` is the run-log ledger, `jobs.tsv` every Higgsfield job (index, segId, job id), `media.tsv` the uploaded driving clips.
- Renders, loops and sheets stay in the uncommitted work folder `.loop-factory/batch2`.
