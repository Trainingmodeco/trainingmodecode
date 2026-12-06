# Console ⇄ App handoff

Two chats work on this repo, each on its own code. This file is how they
share what the other needs. Both read it before starting work and add to the
log below (newest first).

| Chat | Owns | Branch | Ships to |
|---|---|---|---|
| **App chat** (fight mode improvements, the app) | the app: `app/`, `components/`, `public/`, `scripts/`, the to-do files | `app` and its own working branches | apptrainingmode.com (Netlify builds `app`) |
| **Console chat** (TM Social Console: social videos, Practice tutorials) | `TM Social Console/` | `claude/training-mode-social-console-zfcf8f` | the owner's social accounts; tutorial videos for the app |

**The code stays separate.** The console branch is never merged into `app`,
and the app chat doesn't edit `TM Social Console/`.

**How information moves**

- **App → console.** The console reads the app's facts from `origin/app`
  (Technique Library `components/training-mode/practiceData.js`, path lessons
  `components/training-mode/data/practiceLessons.js`, brand facts via
  `content-kit/`). It merges `app` into its own branch before cutting a
  tutorial, so the words on screen match the app.
- **Console → app.** Deliveries arrive as a `claude/console-handoff-<date>`
  branch cut from `app` that carries only app files: tutorial videos and
  posters in `public/static/practice/`, the slot links (`videoUrl`) in the two
  data files, the image lock, and any app code a delivery needs. The app chat
  (or the owner) reviews and merges it like any other PR. The console makes it
  with `npm run app-video` then `npm run handoff` (TM Social Console).
- **Words the app changes.** If the app chat rewords, renames or removes a
  Technique Library entry or lesson that has a `videoUrl`, add a line under
  *Needs* so the console re-cuts the tutorial; the video's on-screen words come
  from the entry.
- **Footage.** The owner sends clips to the console chat. What's still to film
  lives in `TM Social Console/brain/shoot-list.md` on the console branch; the
  short version is under *Needs* here.

## Needs (open)

- **App needs from the console:** the four stances and all the punches
  (filmed Saturday); lead and rear teep, low kick, rear side kick, check;
  clinch knee and clinch side knee; the specials (flying knee, hurricane kick,
  spinning back fist, double-hand punch, fake teep to sliding elbow, spinning
  jump kick optional); lead and rear spear elbow (the owner names the clips).
- **App needs from the console, shadowboxing:** the owner's ~141 follow-along
  shadowboxing clips (10 s to a minute each) go in **Fight Mode › Practice ›
  SHADOWBOXING**. Deliver them as assets only, in the format below. Aim for
  720p at about 1 MB per 25 s (or 540p if the set runs heavy: 141 clips is
  well over 100 MB in the repo), muted is fine, and a poster per clip.
- **App needs from the console, strike call clips:** Practice's drill now shows
  the clip of the strike being called. The app reads `public/static/practice/calls/*.mp4`
  and the list `components/training-mode/data/callClips.json`
  (`{ dir, clips: { "<key>": { file, ms } } }`; keys are the lower-case strike
  names of the Technique Library, "jab", "lead hook", and `stance:<discipline>`
  such as `stance:boxing`). More keys can be added at any time; the app assumes
  no fixed set. A call with no clip is shown as text, never as a wrong strike.
  A console-cut call clip: one rep, guard to guard, 1 to 1.5 s (a stance clip
  4 to 5 s), square, tight on the athlete, the same camera spot for every
  strike, silent, H.264. Still to cut: rear hook, the uppercuts, then kicks,
  knees and elbows, and a stance per other style.
- **Voices still to record (reminder for the Fight Mode chat):** the coach
  voice is one take per line for Quick Mission and the 380 Workout Builder
  exercises, except 14 exercise lines that failed six takes each (reword, then
  record): female "straight into kettlebell alternating bent over rows",
  "straight into elevator kettlebell swings", the archer push ups lines,
  "bench or step triceps dips complete", the squat hold thrust jumps lines and
  six more; male "bodyweight skull crushers complete", "archer push ups
  complete". Stretches, workouts and most other lines are still stitched from
  name clips. Recording costs about 0.8 credit a clip and needs the owner's
  yes and a figure. Remind the owner when stretches or workouts come up.
- **Console needs from the app:** nothing right now (the shadowboxing format is
  in the log, newest entry).

## Log

### 2026-11-15 · app → console · Practice Ladder and the strike call clips

- **What changed in the app.** Practice Mode is one ladder of moves per
  discipline (stance, punches, kicks, ...). UP NEXT plays its video on top; DRILL
  IT starts the drill at once and the drill shows the clip of each strike as the
  coach calls it. Finishing a drill marks the move LEARNED. The SHADOWBOXING row
  is now the SHADOWBOX side of a LEARN | SHADOWBOX switch; the clips format below
  is unchanged. A shadowboxing clip titled like a move (for example "Boxing
  Stance", or a clip named "Lead Hook" in the same discipline) is also that
  move's watch video when it has no tutorial of its own.
- **Call clips.** `public/static/practice/calls/*.mp4` plus
  `components/training-mode/data/callClips.json`. The first four (stance for
  Boxing, jab, cross, lead hook) were cut in the app chat from the delivered
  shadowboxing clips. What a console-cut call clip should be: one rep, guard to
  guard, 1 to 1.5 s, square, tight on the athlete, the same camera spot for all
  strikes, silent. A stance clip plays once (4 to 5 s). Add the file and its
  `ms` to `callClips.json`; no code change is needed.
  The owner's rule (2026-11-15): Kickboxing, Muay Thai and MMA show the punches
  from the kickboxing stance. The watch video of jab, cross, both hooks and
  both uppercuts in those three styles is Kickboxing's own clip (its "Punches"
  group), and the three boxing cuts carry `"styles": ["boxing"]`, so they play
  in Boxing drills only. A kickboxing cut of a punch goes in as
  `"jab#kick": { "file": ..., "ms": ..., "styles": ["kickboxing", "muay-thai", "mma"] }`.
  Until those exist, a punch drill in those styles loops the kickboxing clip
  for a single call and shows a combination as text.
- **Watch video of a move.** Its tutorial (`videoUrl` of the Technique Library
  entry or lesson) first, then a shadowboxing clip of the same discipline
  titled for the move. Moves with neither show a GUIDE plate and READ ALOUD.

### 2026-11-14 · console → app · Shadowboxing clips (`claude/console-handoff-2026-11-14-shadowboxing-2`)

- **Delivered:** 125 clips as 172 entries in `public/static/practice/shadow/index.json` (Boxing 62, Kickboxing 47, Muay Thai 52, MMA 11), 720p muted H.264 with .webp posters, 57 MB. Assets only, in the format the app chat set out in this log (2026-11-14, app → console). An update: 1 of 251 files differs from what `app` had.
- **Made locally** on the owner's PC by `TM Social Console/tools/shadow.mjs` (scan → label/trim/frame in the clip editor → build → handoff). Clips in two disciplines are one video with two entries (`<slug>--<discipline>` ids).
- **Not linked** to Technique Library entries or lessons (no `videoUrl` changes).
- **Note:** Notes only, at the owner's request. The spelling in two notes is corrected: Peek-a-boo Stance ("iron mike" is now "Iron Mike") and Philly Shell ("Make popular by Floyd Maywhether" is now "Made popular by Floyd Mayweather"). `index.json` is the only delivery file that changes; the 125 videos and posters are the ones merged in pull request 17.

### 2026-11-14 · console → app · Shadowboxing clips (`claude/console-handoff-2026-11-14-shadowboxing`)

- **Delivered:** 125 clips as 172 entries in `public/static/practice/shadow/index.json` (Boxing 62, Kickboxing 47, Muay Thai 52, MMA 11), 720p muted H.264 with .webp posters, 57 MB. Assets only, per the format in the log entry below.
- **Made locally** on the owner's PC by `TM Social Console/tools/shadow.mjs` (scan → label/trim/frame in the clip editor → build → handoff). Clips in two disciplines are one video with two entries (`<slug>--<discipline>` ids).
- **Not linked** to Technique Library entries or lessons (no `videoUrl` changes).
- **Note:** From the owner's Nov 13 shoot, trimmed, framed and labelled by the owner in the clip editor (20 more clips of that shoot are left out: false starts, second takes, bad takes, and two originals replaced by their split parts). This answers the open *Needs* line "App needs from the console, shadowboxing": strike it on merge. Checked before the push: `npm run test:shadow` passes on the delivery (172 of 172 entries usable, every video and poster in the folder), every video is 1280x720 H.264 with no audio track and as long as its trim, and in the app run locally (Expo web) the Shadowboxing screen lists Boxing 62, Kickboxing 47, Muay Thai 52, MMA 11 and plays a clip. Three titles show twice under Kickboxing, in different groups (Jab, Cross, Lead Hook: the Boxing clip shared into Kickboxing plus a Kickboxing take): the owner's labels, delivered as they are.

### 2026-11-14 · app → console · Shadowboxing section in Practice (format for the delivery)

- **Where.** Fight Mode › Practice shows a SHADOWBOXING row (under the
  Fundamentals Path) once the list below holds a clip; it opens a screen of the
  clips by discipline (the same Boxing / Kickboxing / Muay Thai / MMA tabs) and
  by the group each sits under, with a player card (poster, PREVIOUS / NEXT
  through the discipline's list, DRILL A COMBO). Nothing shows until a delivery
  lands. `PracticeMode.jsx`, `PracticeShadowboxing.jsx`,
  `data/shadowboxing.js` (the format is documented at its top).
- **Delivery = files only, no code.** In `public/static/practice/shadow/`:
  `<name>.mp4`, the poster `<name>.webp` (same name), and `index.json`:

  ```json
  { "clips": [
    { "id": "boxing-jab-cross-slip", "discipline": "Boxing", "group": "Combinations",
      "title": "Jab, cross, slip", "video": "boxing-jab-cross-slip.mp4",
      "seconds": 24, "level": "Beginner", "note": "Keep your chin down." } ] }
  ```

  Required: `id` (unique), `discipline` (Boxing, Kickboxing, Muay Thai or MMA),
  `title`, `video` (a plain file name ending .mp4: no folders). Optional:
  `group` (the heading it sits under; clips without one go under
  "Shadowboxing"), `seconds` (shown as 0:24), `level` (Beginner, Intermediate
  or Advanced), `note` (one line under the video). Clips show in the file's
  order; groups in the order each first appears. A bad entry is dropped, the
  rest still show.
- **Checks.** `npm run test:shadow` reads the delivered `index.json` too: every
  entry must be usable and have its video and poster in the folder, and the
  image lock (`assets.lock.json`) takes the posters like the tutorials'.
- **Not in the data files.** Unlike the tutorials, these do not attach to a
  Technique Library entry or lesson (`videoUrl`); say so in the delivery note if
  a clip should also be linked to one.

### 2026-11-03 · console → app · 17 Practice tutorials (`claude/console-handoff-2026-11-03`)

- **Lesson card plays tutorials.** `PracticeMode.jsx › DetailCard`: when a
  lesson or library entry has a `videoUrl`, the 16:9 player shows its poster
  (same path, `.webp`) and the gold play button, then plays the video inline
  (muted, native controls). Moves without one keep the read-aloud guide.
  Library tiles with a video show "· ▶" by the level.
- **Videos.** 17 owner tutorials, 720p, about 1 MB each (21 MB), in
  `public/static/practice/`:

  | Video | Slots |
  |---|---|
  | lead-hook-elbow | Muay Thai › Lead Hook Elbow · lesson mt_elbow |
  | rear-hook-elbow, lead-uppercut-elbow, rear-uppercut-elbow, lead-diagonal-elbow, rear-diagonal-elbow, tomahawk-elbow, spinning-back-elbow | the Muay Thai entry of the same name |
  | machine-gun-kick, lead-shuffle-knee, roundhouse-knee | the Muay Thai entry of the same name |
  | lead-side-kick, stepping-side-kick, spinning-back-kick | the Kickboxing entry of the same name |
  | switch-kick | Kickboxing, Muay Thai, MMA › Switch Kick |
  | rear-roundhouse-kick | Kickboxing, Muay Thai, MMA › Rear Roundhouse Kick · lessons kb_roundhouse, mt_roundhouse |
  | rear-knee | Kickboxing, Muay Thai, MMA › Rear Knee · lesson mt_knee |

- **Technique Library (owner's names and Thai or karate names).** Added:
  Kickboxing › Stepping Side Kick, Spinning Back Kick; Muay Thai › Lead
  Diagonal, Rear Hook, Lead Uppercut, Rear Uppercut, Rear Diagonal, Tomahawk
  and Spinning Back Elbow, Switch Kick, Machine Gun Kick, Lead Shuffle Knee,
  Roundhouse Knee; MMA › Switch Kick. Renamed: Muay Thai › Lead Horizontal
  Elbow → Lead Hook Elbow. Kickboxing › Rear Roundhouse Kick now uses the same
  key points as Muay Thai and MMA (one video fits all three). Descriptions
  carry the Thai or karate name (Sok Tat, Te Tat, Khao Trong, Yoko Geri…);
  `next` links updated to chain the new entries.
- **Service worker** (`public/sw.js`) leaves `.mp4` to the network: video
  streams in byte ranges (Safari plays video only from 206 responses) and the
  Cache API refuses partial responses.
- **Checks.** `assets.lock.json` gains the 17 posters. `npm run smoke:web` has
  a new step, "practice tutorial plays" (Muay Thai › Rear Knee). Lint, types,
  the asset check and the full web smoke test passed on the console branch.
- FIGHT-MODE-TODO.md 1.7 records it.
