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
3. **Names and art (IP): NOT DONE, waiting for the owner.** Text: the open campaigns "The Grappler" (Underground Arena, The Ogre, Strongest Teen, One-Punch Power),
   "The Gravity Chamber" (10x to 1000x Gravity), "The Destroyer" (Ego Unleashed) and the gated Vigilante, Demon's Son, Speed Demon (Sonic zone names, "gotta go fast"
   in `protocol/data/voice-packs.json`), Dragon (Bruce Lee) and Struggler (Berserk) campaigns echo franchises. Names also live in `protocol/data/campaigns/*`, `data/arcadeCampaignSeries.js`,
   `data/pathStars.js` and their tests. Stage names of OPEN campaigns are spoken: renaming them needs new coach clips in both voices (CLAUDE.md).
   **Art is the bigger risk:** the banners in `public/banners/arcade/` and `public/static/series/*.webp` have the franchise names baked into the picture
   ("ULTRA EGO STYLE", "ONE PUNCH REGIMENT", "ULTRA INSTINCT", "DARK KNIGHT PROTOCOL", "DEMON BACK PROTOCOL") and recognisable characters; the concept posters in
   `public/static/concepts/*/` show a Saitama-like (one-hundred), a Ryu-like (shoto), a Vegeta-like (ultra-ego) and a Wonder-Woman-like (warrior-queen) figure.
   The silhouette posters in `public/static/series/posters/` are less clear but `dark-knight`, `blue-blur` and `hyperbolic-gravity` need a look. Replace with original art and new names.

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
