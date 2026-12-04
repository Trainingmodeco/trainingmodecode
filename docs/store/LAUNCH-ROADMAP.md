# Road to the stores: what is done, what is left (2026-12-04)

Order the owner chose: Tier 1 items 1 to 3 first, then payments, then the wrap for mobile (web, Android, Apple) as the final boss.
Use the cheapest model that does each job (CLAUDE.md). Ship only by PR into `app` with green CI.

## Tier 1
1. **Store paperwork: DONE in PR (2026-12-04).** `public/privacy.html` updated, `public/terms.html` and `public/support.html` new (clean
   addresses /privacy /terms /support in `netlify.toml`), linked in Profile > Settings > LEGAL. Listing copy, age-rating and privacy-label answers,
   review notes: `docs/store/LISTING.md`. The Terms need a lawyer's eye (governing law, refunds, liability cap, entity name).
2. **Delete my account: DONE in PR.** Profile > account card > DELETE ACCOUNT. `netlify/functions/delete-account.js` (service-role delete, cascades every table;
   a renewing subscription must be cancelled first), `data/accountDeletion.js`, `DeleteAccountSheet.jsx`, `npm run test:account` (29 checks, fake Supabase).
   It has NOT been run against the live database (no test account was deleted): do one real delete with a throwaway Google account after the deploy.
   Needs the two Netlify variables the Stripe webhook already uses (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY).
3. **Names and art (IP): DONE for the names and the art the owner named (2026-12-04), one list still open.**
   Names (display strings only, ids unchanged so saved progress still matches): "The Demon's Son" -> **Demon's Heir** (title, badge, description),
   "The Gravity Chamber" -> **Gravity Chamber**, "The Struggler" -> **Struggler**, "The Dragon" -> **Dragon**; the Speed campaign (Sonic-like) lost its
   zone names and catchphrase: Rolling Hills -> Open Fields, Loop-de-Loop -> The Loop Track, Final Zone - The Blue Blur -> Final Stretch - Full Speed,
   SUPERSONIC / The Blue Blur / Supersonic -> TOP SPEED / Full Speed / Top Speed, "gotta go fast" -> "full speed ahead", campaign name -> SPEED DEMON - SPEED PROTOCOL.
   "Gravity Chamber" is spoken (the Gravity campaign is open), so it got a new plain clip in both voices (bank v34).
   Art (original, purple and gold, made with GPT Image 2, `docs/store/ART-REPLACED.md` lists every file): the Demon's Heir and Vigilante banners, the Blue Blur,
   Hyperbolic Gravity, Dark Knight and Struggler posters. **The owner chose to keep the OLD One Hundred, The Destroyer, Flow State, Shoto and Warrior Queen designs** (they look like
   Saitama, Vegeta, Goku, Ryu/Ken/Akuma and Wonder Woman): their banners were edited for the lettering only (ONE HUNDRED, THE DESTROYER, FLOW STATE), the artwork is unchanged. Residual risk with stores and rights holders is theirs;
   my original replacements are kept in git history (`df9b7063`) if they change their mind.
   Wide announcement images for the five gated campaigns are in `public/static/series/wide/` (stored, not wired: only concept drops announce today).
   **Still open (the owner has not asked for them yet):** the marketing website's saga cards (`website/assets/arcade/sagas/*.webp`, spiky-haired silhouettes in the same gold
   frame as the old posters), the remaining silhouette posters (`the-wall-crawler`, `the-dragon`, `grappler-protocol`, `hero-hunter`, `the-contender`, `demon-back`, `warrior-queen`,
   `night-vigilante`), stage names that echo franchises in the Grappler (Underground Arena, The Ogre, Strongest Teen, One-Punch Power), Destroyer (Ego Unleashed), Vigilante, Struggler
   (The Sword Bigger Than Himself, Trial of the Fury Armor) and Martial Monster ("one-punch" in a reward line), and the code comments that name the franchises (not shown to athletes).
   Stage names of OPEN campaigns are spoken: renaming them needs new coach clips in both voices (CLAUDE.md).

## Tier 2 (days)
Payments live on the web (SETUP-MONETIZATION.md steps, then flip `PAYWALL_ENABLED`); Sign in with Apple or email sign-in (Apple requires it next to Google sign-in);
unlock the 5 gated campaigns (playtest, sign-off, badge art); bundle size and self-hosted fonts; the 3 held library moves; remove the unused CAMERA permission from `app.json`.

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
