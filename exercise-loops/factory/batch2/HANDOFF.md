# Batch 2: render 41 prepared loops (handoff, written 2026-11-30)

The prep (free) is done and saved here. What is left is the paid render, the check, and publishing the loops to the board for the owner's review.
Board: https://claude.ai/artifact/PyNEAD4AtbxzpoFu3S1Wst  (collections `segs`, `items`, `clips`, `srcs`; never write to `items`).

## What is in this folder
- `ready.json`: 41 stretches, each `{ segId, name, view, refImage, refId, prompt, driveFile, driveSheet, repLength, clipLength, footage, crop, hold, notes }`. `prompt` is the finished motion prompt, `refId` the avatar reference picture (FRONT `eb56d9ea-c749-4fcd-9eb9-236531afc656`, BACK `aa0b5c45-9d02-432c-8438-59175a4b1c9a`), `driveFile` the driving clip to upload (720x720 mp4, `clipLength` seconds, 176 s in all), `driveSheet` the contact sheet of the real footage for the checker.
- `skipped.json`: 9 stretches the prep could not use (no repetition found, wrong movement, body cut off). They need a proper export from the owner's PC (RUNBOOK section 0). Do not render them.
- `drive/`, `sheets/`: the files `ready.json` points at (paths are relative to the repo root).
Not here and not needed: 28 more queued stretches from the Friday batch (folder `Photos-1-001`) have no footage on the board; they need the chat or PC that holds the originals.

## Authorisation and money
The owner said (2026-11-30): "yes for Higgsfield use the 900 credits". Balance then: 900.07. The prices changed on 2026-11-30: `hf_mult_motion_control_flash` now accepts ONLY `resolution: "1080p"` (480p is refused) and costs **2 credits per second** of clip; the full `hf_mult_motion_control` is dearer. The 41 first tries cost about 352 credits (176 s x 2); budget about 90 more for one retry of the ones that fail; expect about 440 in all. Never go past the balance. The first run of this kind (12 stretches) spent 134 credits and every render passed the avatar check; one stretch failed twice in the render service and was refunded.
Run-1 facts worth knowing: renders come out 1248x1664 (portrait 3:4) at 25 fps; `cut.mjs` fits them into 640x640 (check the loop sheet that the avatar is whole). `estimate_video_cost` sometimes answers with an output-schema error: then price by clip seconds x 2 and check the balance difference after the batch.

## How to run it (RUNBOOK B7 to B11 and PROXY-RUN-GUIDE STAGE B and C; skip Stage A, it is done)
Read `exercise-loops/factory/RUNBOOK.md` (B2 budget rule, B7 to B11, "Rules that hold everywhere") and `exercise-loops/factory/PROXY-RUN-GUIDE.md` (STAGE B, STAGE C, and the "What ... taught" sections). Differences for this run:
1. Work folder: `W=/home/user/trainingmodecode/.loop-factory/batch2` (create it; it is not committed). Tools: `T=exercise-loops/factory/tools`. Open the ledger with `node $T/run-log.mjs $W start --requested-at <a fresh ISO time> --cap <balance> --balance <balance now> --count 41` and put EVERY run-log call through `flock $W/.runlog.lock`.
2. Credits only: every submission has `use_unlim: false`. If a tool answers with `unlim_choice`, stop and ask the owner.
3. Submit with `model: "hf_mult_motion_control_flash"`, `resolution: "1080p"`, `prompt` from ready.json, `medias: [{ value: <refId>, role: "image_references" }, { value: <uploaded driving clip media id>, role: "video_references" }]`, in batches of up to 6 (`generate_video_batch`), one retry per stretch at most (change the prompt to say what went wrong). Poll with `jobs_wait` (15 s). A job still not finished after 120 polls is never resubmitted.
4. After each render: cut with `node $T/cut.mjs <render> --seconds <repLength> --out <dir>`, look at its sheet, run the avatar check (RUNBOOK B9). Use one fresh checker per shard of about 8, comparing the render sheet with `driveSheet`. Reject only hard failures (not the house character, broken body, stray emblem, scenery, wrong movement); soft detail is not a reason.
5. Publish what passed: upload loop and poster as assets of the board (Artifact `publish`, `asset: true`, `file_paths`, up to 24 files a call; the files must be under the working directory), then per stretch `node $T/result-doc.mjs <segId> --state review --loop <loop asset> --poster <poster asset> --cost <credits> --version <current version> --db <export dir>` and write the printed JSON with ArtifactData `update` and `if_version` (read the document first with `get`). A render that failed the check or the service: `--state failed --error "<plain words>"`. The owner approves or redoes each loop on the board's REVIEW tab.
6. Finish with `run-log.mjs finish` and tell the owner in plain words: credits at the start and the end, which loops are on the review tab, which failed and why.

## Keep it cheap (owner's rule)
Use the cheapest model that does each job: orchestrate on Sonnet, use Haiku or a script for uploads, downloads and file moves, Sonnet (low effort) to look at renders. No Opus, no panels of agents, no polling loops. Do not touch the app code, do not open or merge pull requests, do not touch `public/`.
