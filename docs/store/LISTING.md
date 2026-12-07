# Store listing: copy and answers (draft, 2026-12-04)

Drafted from what the code does today (checked against `TRUTH-AUDIT.md`: only claim features that exist). Check every line
against the app the day you submit. Items marked (verify) depend on a store rule or a dashboard I could not see.

## Names and text

- **App name** (max 30): `Training Mode: Combat Fitness` (29). "Training Mode" alone is generic and may already be taken on a store:
  reserve the name first when you create the app record. Fallbacks: `Training Mode: Fight Fit`, `Training Mode Combat`.
- **Subtitle (Apple, max 30):** `Boxing, MMA & strength coach` (28).
- **Short description (Google, max 80):** `Boxing, MMA and strength workouts with a spoken coach, GPS runs and arcade campaigns.`
- **Promotional text (Apple, max 170):** `Train like a fighter. Build workouts, run with a coach in your ear, drill combos, and clear arcade campaigns. Your progress backs up when you sign in.`
- **Keywords (Apple, max 100 chars, comma separated):** `boxing,mma,kickboxing,muay thai,shadowboxing,hiit,workout,cardio,fight,combo,coach,training,fitness`
- **Category:** Health & Fitness (primary), Sports (secondary).

## Description (both stores)

Training Mode is a combat-fitness trainer for your phone. Pick a mode and train with a coach who talks you through every round.

FIT MODE
- Build a workout from a library of 480+ exercises, most with an animated demo, or take a ready-made Quick Mission.
- Guided player with a spoken coach, rest timers, and an "at your pace" mode when you want to set the speed.
- Cardio Mode: GPS runs with distance, pace and splits, interval programs, and ghost runs against your own best.

FIGHT MODE
- Combo Coach calls punches, kicks and combinations at the level you choose.
- Fight Focus timer for rounds and rest, with a ghost of your own best to race.
- Combat Conditioning circuits, and Practice Mode that teaches each move before you drill it.
- Training Camp: a 12-level camp for boxing, kickboxing and MMA.

TRAINING ARCADE
- Campaigns of ten stages each, with bosses, achievements and a score for every session.

PROGRESS
- XP, levels, streaks and a cloud backup when you sign in with Google. Share a session card or race a friend's ghost.

Training Mode works without an account. Pro (monthly, annual or lifetime Founder) unlocks all Arcade protocols and boss stages, Training Camp levels 4 to 12, unlimited saved routines, full session length in Combo Coach and Fight Focus, and every past concept drop in the Vault.

Training Mode gives general fitness ideas and is not medical advice. Talk to a doctor before you start, and stop if something hurts.

## Age rating (answer the store questionnaires honestly; expected result)

- Apple: cartoon or fantasy violence, infrequent or mild (animated avatars, shadowboxing, fight-themed campaigns). No realistic violence, no gambling,
  no alcohol or drugs, no mature or suggestive content, no medical or treatment information (it has a health disclaimer and a screening quiz, not advice).
  Expect 9+ or 12+. User-generated content: players set a display name that other players can see on shared ghosts. No open chat, no web browsing inside the app.
- Google (IARC): mild fantasy violence; users can interact: only through shared ghosts, no messages.

## Privacy answers (match `public/privacy.html`)

- **Apple "nutrition label":** Contact Info (name, email) and User ID, linked to you, app functionality, only if you sign in with Google.
  Health & Fitness (workouts, run summaries), linked to you, app functionality (the cloud backup), only if signed in.
  Purchases (Pro status), linked to you, app functionality. Usage data and Diagnostics (crash counts), NOT linked to you, analytics, cookieless.
  Location: used on the device during a GPS run; the route is not uploaded, so it is not "collected" (verify wording in the questionnaire).
  Tracking: none. No ads, nothing sold or shared for advertising.
- **Google "Data safety":** same list. Encrypted in transit (HTTPS): yes. Users can request deletion: yes, in the app (Profile > DELETE ACCOUNT)
  and by email. **Account deletion URL to give Google:** `https://apptrainingmode.com/support.html#delete`.
  What a delete removes (2026-12-06): the account and every row our servers keep for it, at once, and on the device it is done from, the
  training data saved there too (the app starts fresh). Our servers keep nothing of it afterwards. Stripe may keep payment records that
  the law requires it to keep. Another device where you were signed in keeps its own copy until its app data is cleared.
- **URLs the stores ask for:** privacy `https://apptrainingmode.com/privacy.html`, terms `https://apptrainingmode.com/terms.html`,
  support `https://apptrainingmode.com/support.html`, marketing `https://trainingmode.co`.

## Notes for the App Review team (paste into the review notes)

Training Mode works fully without an account; signing in with Google is optional and only adds a cloud backup. Pro features are not enforced
yet during launch (verify the paywall switch). Location is used only while a GPS run is on. All fitness content is general guidance with a health
disclaimer. Voice coaching is spoken audio played from recorded clips. (If Sign in with Apple has not been added yet, say sign-in is optional: expect a question.)

## Screenshots to prepare (I can make them from the app with Playwright)

- iPhone 6.9" (1320x2868 or 1290x2796) and 6.5" (1284x2778 or 1242x2688), 3 to 10 shots; iPad 13" only if the app is offered on iPad.
- Google Play: 2 to 8 phone screenshots, a 512x512 icon and a 1024x500 feature graphic.
- Suggested set: Home, workout builder, guided player, Cardio run, Combo Coach, Training Arcade map, Progress.
