# Google Play listing: final text and answers (2026-12-14)

Google Play first (TWA/Android). Apple is a 2027+ effort and is not covered here. Written for the app as it ships at launch:
**free, no Pro or price wording, the world score board live, the held features (weekly streak, Today's Bout, 1UPs, favorites,
path and stars, near-miss retry, POWER/RUSTY/REVIVE, ghost stakes and sounds, Rush bursts, Coach's Tapes) not mentioned.**
Anything about Google's rules below is "to verify at upload"; the Play pages could not be opened from the build environment.
Counts below were checked with `scripts` against the data: **434 active exercises, 430 with an animated loop** (2026-12-14).

Every workout is free at launch. Game Link is hidden from users (`docs/PRO-RETURN.md`): do not mention or screenshot it.

## Fields

| Field | Value |
| --- | --- |
| App name (max 30) | `Training Mode: Combat Fitness` (29) |
| Short description (max 80) | see below (79 characters, limit 80) |
| Full description (max 4000) | see below (1759 characters, limit 4000) |
| App category | Health & Fitness (Apps, not Games) |
| Tags (pick from Play's list, to verify at upload) | Fitness, Workout, Boxing, Martial arts / MMA, Running, Exercise, Health & Fitness |
| Release wording until launch | "Coming to Google Play, January 2027" |
| Contact email (public on the listing) | [OWNER TO FILL: contact email] |
| Contact phone | [OWNER TO FILL: optional, may be left empty] |
| Website | https://trainingmode.co (marketing site) and https://apptrainingmode.com (the app) |
| Privacy policy URL | https://apptrainingmode.com/privacy (`netlify.toml` serves /privacy as privacy.html; `/privacy.html` also works) |
| Account deletion URL | https://apptrainingmode.com/support.html#delete (the "Delete my account" section of `public/support.html`; `/support#delete` also works) |
| In-app deletion | Profile > account card > DELETE ACCOUNT. Score board only: Profile > SCORE BOARD > LEAVE BOARDS |
| Price | Free. No in-app purchases, no ads (Play "contains ads": No; "In-app purchases": No) |

## Short description

Boxing, MMA and strength workouts with a voice coach, GPS runs and arcade play.

(79 characters)

## Full description

Training Mode is a combat-fitness trainer for your phone. Pick a mode and train with a coach who talks you through every round, in a female or male voice.

FIT MODE
• Build a workout from a library of 430+ animated exercises with a demo for each, or take a ready-made Quick Mission.
• A guided player with a spoken coach, rest timers, and an "at your pace" mode when you want to set the speed.
• Cardio Mode: GPS runs with distance, pace and splits, plus interval programs.
• Ready-made programs when you want a plan.

FIGHT MODE
• Combo Coach calls punches, kicks and combinations for boxing, kickboxing, Muay Thai and MMA, at the level you choose.
• Fight Focus: a round and rest timer with a strike counter, so every session has a score.
• Just Train: quick bag, pads, spar and Tabata rounds.
• Combat Conditioning circuits, and Practice Mode that teaches each move before you drill it.
• Training Camp: a 12-level camp that builds you toward a title fight.

TRAINING ARCADE
• Story campaigns with stages and bosses, achievements, and a score for every session.

WORLD SCORE BOARDS
• Join the public score boards if you want to: post your best strikes, times and reps and see where you rank.
• You choose a display name. Your email and Google name are never shown. Leave the boards or delete your account any time in Profile.

PROGRESS
• XP, levels and a history of your sessions.
• Sign in with Google to back up your progress and restore it on a new phone. Share a session card with friends.

Training Mode is free and works without an account. Location is used only during a GPS run, and your route stays on your phone.

Training Mode gives general fitness ideas and is not medical advice. Talk to a doctor before you start, and stop if something hurts.

(1759 characters, limit 4000)

## Content rating questionnaire (IARC, answer honestly; expected result, to verify at upload)

- Violence: mild, cartoon or fantasy only (animated avatars, shadowboxing, fight-themed arcade campaigns). No realistic or graphic violence, no blood.
- Sexual content, profanity, drugs, alcohol, tobacco, gambling, horror: none.
- **Users can interact or exchange content: Yes, in a limited way.** On the world score board other players see a display name the
  athlete chooses (3 to 12 characters, filtered on the server; any player can report one in the app, REPORT A NAME on the full board, and reported
  names are reviewed), an optional country, a level and a score. There is no chat, no messages, no
  photos or free text beyond that name, and no direct contact between players. An athlete may also send a friend a "haunt" link
  or code to a recorded session (strike counts and the athlete's board name); that is a link the athlete chooses to send, not a
  messaging feature. Ghost recordings are offered to other players only if the athlete turns on "Let others race my
  ghosts" (off by default), and are anonymous ("A Warrior", level only).
- **Shares user location: No.** Location is read on the device during a GPS run only; the route is saved on the device and never uploaded.
- Digital purchases: none. Health information: general fitness guidance with a health disclaimer, not medical advice.

## Data safety and privacy

The answers are in `docs/store/DATA-SAFETY.md` and match `public/privacy.html` (last updated 2026-12-14). Change both together.

## Notes for the Google Play review team (paste into the review notes)

Training Mode works fully without an account. Signing in with Google is optional and only adds a cloud backup of progress and the
option to join the public score board. The app is free at launch; there are no purchases. Location is used only while a GPS run is on.
The app does not use the microphone for athletes (Strike Lab is a private test screen opened only with the owner's code; nothing is recorded or stored). The world score board shows
a display name the athlete picks (never the Google name or email), an optional country, a level and scores; players can LEAVE BOARDS
and DELETE ACCOUNT inside the app (Profile). Display names are filtered and moderated. All fitness content is general guidance with a
health disclaimer. Voice coaching plays recorded audio clips.
[OWNER TO FILL: a test sign-in if the review team needs one; the app needs none.]

## Screenshots and graphics (files in this folder)

- Phone screenshots: `docs/store/screenshots/` (1080x2160, 2:1, JPEG, retaken 2026-12-22; Google's limit is, to verify at upload, a longest side no more than twice the shortest).
- Feature graphic: `docs/store/feature-graphic-1024x500.png` (24-bit PNG, no alpha).
- Store icon: `docs/store/icon-512.png` (512x512, 32-bit RGBA PNG, under 1 MB). The artwork is the app's own `public/static/brand/icon-512.png`, format only.
- **Art review [l3-art] for the owner:** see `docs/store/ART-REVIEW.md` for the exact image files used in these store assets.
