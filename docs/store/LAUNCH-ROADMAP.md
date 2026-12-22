# Road to the stores: what is done, what is left (2026-12-04)

Order the owner chose: Tier 1 items 1 to 3 first, then payments, then the wrap for mobile (web, Android, Apple) as the final boss.
Use the cheapest model that does each job (CLAUDE.md). Ship only by PR into `app` with green CI.

## Tier 1
1. **Store paperwork: DONE in PR (2026-12-04).** `public/privacy.html` updated, `public/terms.html` and `public/support.html` new (clean
   addresses /privacy /terms /support in `netlify.toml`), linked in Profile > Settings > LEGAL. Listing copy, age-rating and privacy-label answers,
   review notes: `docs/store/LISTING.md`. The Terms need a lawyer's eye (governing law, refunds, liability cap, entity name).
2. **Delete my account: DONE in PR.** Profile > account card > DELETE ACCOUNT. `netlify/functions/delete-account.js` (service-role delete, cascades every table;
   a renewing subscription must be cancelled first), `data/accountDeletion.js`, `DeleteAccountSheet.jsx`, `npm run test:account` (35 checks, fake Supabase).
   **Deleting also erases this phone's copy (2026-12-06, owner's ask):** training history, runs, settings, the restore backup and the account's
   own stash go at once (`cloudSync.resetLocalProgressAfterDelete`), then DONE signs out and reloads to a clean first run. Other accounts' stashes
   on the phone stay and come back when they sign in; plain SIGN OUT erases nothing (progress stays with its account). `npm run test:sync` covers it.
   Privacy and support pages say the same. Another device that was signed in keeps its copy until its app data is cleared.
   It has NOT been run against the live database (no test account was deleted): do one real delete with a throwaway Google account after the deploy.
   Needs the two Netlify variables the Stripe webhook already uses (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY).
3. **Names and art (IP): DONE for the names and the art the owner named (2026-12-04), one list still open.**
   Names (display strings only, ids unchanged so saved progress still matches): "The Demon's Son" -> **Demon's Heir** (title, badge, description),
   "The Gravity Chamber" -> **Gravity Chamber**, "The Struggler" -> **Struggler**, "The Dragon" -> **Dragon**; the Speed campaign (Sonic-like) lost its
   zone names and catchphrase: Rolling Hills -> Open Fields, Loop-de-Loop -> The Loop Track, Final Zone - The Blue Blur -> Final Stretch - Full Speed,
   SUPERSONIC / The Blue Blur / Supersonic -> TOP SPEED / Full Speed / Top Speed, "gotta go fast" -> "full speed ahead", campaign name -> SPEED DEMON - SPEED PROTOCOL.
   "Gravity Chamber" is spoken (the Gravity campaign is open), so it got a new plain clip in both voices (bank v34).
   Art (original, purple and gold, made with GPT Image 2, `docs/store/ART-REPLACED.md` lists every file): the Demon's Heir and Vigilante banners, the Blue Blur,
   Hyperbolic Gravity, Dark Knight and Struggler posters. **The owner chose to keep the OLD One Hundred, The Destroyer, Flow State, Shoto, Warrior Queen and Demon Back designs** (Demon Back only needed its lettering changed to DEMON'S HEIR) (they look like
   Saitama, Vegeta, Goku, Ryu/Ken/Akuma and Wonder Woman): their banners were edited for the lettering only (ONE HUNDRED, THE DESTROYER, FLOW STATE), the artwork is unchanged. Residual risk with stores and rights holders is theirs;
   my original replacements are kept in git history (`df9b7063`) if they change their mind.
   **Still open (the owner has not asked for them yet):** the marketing website's saga cards (`website/assets/arcade/sagas/*.webp`, spiky-haired silhouettes in the same gold
   frame as the old posters), the remaining silhouette posters (`the-wall-crawler`, `the-dragon`, `grappler-protocol`, `hero-hunter`, `the-contender`, `demon-back`, `warrior-queen`,
   `night-vigilante`) and the code comments that name the franchises (not shown to athletes).
   **Names renamed 2026-12-13 (display text only, ids unchanged; branch `claude/rename-franchise-names`):** Grappler: Underground Arena -> Into the Arena, The Ogre -> The Titan
   (Beat the Titan, The Titan — The Final Trial, "Chase the titan"), Strongest Teen -> Young Champion (badge, Young Champion Protocol, The Primal Man — The Young Champion),
   One-Punch Power -> Knockout Power, "the Izou jiu-jitsu stage" -> "the jiu-jitsu stage"; Destroyer: Ego Unleashed -> Pride Unleashed; Struggler: The Sword Bigger Than Himself ->
   The Heavy Blade, Trial of the Fury Armor -> Trial of the Inner Beast; Martial Monster: 'one-punch' knockout -> single knockout blow (reward line), The Hunter's Engine ->
   The Fighter's Engine; Vigilante: World's Greatest -> World Class; Flow State: Mastered Instinct -> Pure Instinct; One Hundred days: THE SUPERMARKET SALE -> RUSH HOUR,
   NO AIR CONDITIONING -> NO SHORTCUTS; website saga cards and badge tile: Young Champion. Spoken ones reuse bank clips ("into the arena", "no shortcuts") or got a new clip ("rush hour", both voices).

## Tier 2 (days)
Payments live on the web (SETUP-MONETIZATION.md steps, then flip `PAYWALL_ENABLED`); Sign in with Apple or email sign-in (Apple requires it next to Google sign-in);
unlock the 5 gated campaigns (playtest, sign-off, badge art); the 3 held library moves.
**Done in the small-fixes PR (2026-12-05):** the unused CAMERA permission and its iOS usage text are gone from `app.json` (the app never uses the camera; the microphone for Strike Lab is a separate browser permission);
the fonts are self-hosted (`public/fonts`, 36 woff2 files: latin, latin-ext and vietnamese subsets as Google served them, SIL OFL 1.1, notices in `LICENSES.txt`; `npm run test:fonts` checks them) instead of loaded from Google Fonts, so the app makes no third-party font request, the files cache for a year and the five Home fonts preload;
the production bundle carries only the 73 icons the app uses instead of all 1,747 (`metro.config.js`, `scripts/lucide-subset.cjs`, checked by `npm run test:lucide`): all JavaScript 7,074 KB to 5,023 KB, gzipped 1,524 KB to 1,320 KB.
**Bigger bundle trims, not done (each needs its own change and test):** load the protocol campaign JSON and the voice planner data only when a screen needs them (the main bundle is still about 4.8 MB; 5.8 MB of the 10 MB of source is the app's own components), and split the Training Arcade and Fit Mode into their own chunks.

## Tier 3: the wrap for mobile
- **Owner first: create the store accounts** (none exist yet). Apple Developer Program, $99 a year, enrol at developer.apple.com/programs/enroll as an individual
  (legal name) or an organisation (needs a D-U-N-S number and takes longer); approval can take days. Google Play Console, $25 once, with identity verification that can
  take days; a new personal account must run a closed test with a minimum number of testers for about two weeks before production (verify the current number).
  Start both now: they gate everything else.
- Pick the wrap: Android first as a Play Store web app (Bubblewrap/TWA), then an iOS wrapper (Capacitor) with real native extras (push, in-app purchase) because Apple can
  reject thin web wrappers. A full native rewrite is not recommended.
- In-app purchase: Apple and Google require their own billing for digital subscriptions bought inside the app, so Stripe links cannot be used there (RevenueCat can unify
  Stripe, Apple and Google). Re-check the current external-payment rules at submission.
- Native permission texts, privacy manifest, background audio and location behaviour, store assets and screenshots, a demo login for App Review.

## Not store work
Voices (another chat), the Home layout, loops batch 2, 2027 retention batches (see RETENTION-PLAN.md), the 3 held library moves (exercise-loops/PENDING.md).

## Store paperwork pass (2026-12-14, branch `claude/store-paperwork-*`, PR into `app`, not merged)
Privacy page now covers the public score board and the free first-day rename (`public/privacy.html`, `#boards`); `docs/store/DATA-SAFETY.md` is new
(each Data safety answer, per data type, from the code); `docs/store/LISTING.md` rewritten as the final Google Play text (free app, no Pro wording,
held features not mentioned, counts verified: 434 active exercises, 430 animated); `docs/store/icon-512.png` is the 32-bit RGBA store icon;
`docs/store/screenshots/` holds 8 phone shots at 1080x2160; `docs/store/feature-graphic-1024x500.png` (RGB, no alpha); `docs/store/ART-REVIEW.md`
lists the art files for the owner's look-alike review. Still open: `public/support.html` and `public/terms.html` still talk about Pro and
subscriptions; contact email and Play Console fields are the owner's.

## Play prep pass (2026-12-20, branch `claude/play-prep-20261221`, PR into `app`, not merged)
Privacy page: the backup paragraph now names the profile details, weight log, device code and device kind it holds (`public/privacy.html`, dated 2026-12-20).
`docs/store/LISTING.md`: counts re-checked (434 active exercises, 433 animated; title 29, short 79, full 1,759) and the age-rating line about ghosts corrected;
Pro is not decided, so a FREE-ONLY (recommended) and a WITH PRO variant are written out at the end. `docs/store/DATA-SAFETY.md`: two rows added (Other info, Device IDs) and an open question on run map tiles.
New: `docs/store/PLAY-FORMS-DRAFT.md` (Console App content answers, each with its file), `docs/store/CLOSED-TEST-KIT.md` (tester message, checklist, form).
Web manifest: `id`, `scope`, `categories`, four `screenshots` (`public/static/store/`). The 512 px Play icon was already a 32-bit RGBA PNG (checked, unchanged).
Package name decided (2026-12-22): `trainingmodeco.app`.
Still open for the owner: the contact email on the listing, the Pro decision, a report-a-name button, the map tiles variable, `l6-dormant`, `l5-web`.
