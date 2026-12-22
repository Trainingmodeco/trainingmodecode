# Play Console "App content": ready-to-type answers (draft, 2026-12-20)

**Drafted from the code. The owner or a lawyer must confirm every answer before it is saved.** This is not legal advice and no
answer here is a claim that the app complies with any law or Google rule.
I could not open Google's pages (support.google.com and play.google.com are not reachable from the build environment), so
every wording of a Console question below is **to verify at upload**: the answer comes from the code, the question text from memory.
Free app, Google Play only. Apple is a 2027 job and is not covered.

Other pages that must match this one: `public/privacy.html` (the policy), `docs/store/DATA-SAFETY.md` (the long Data safety table),
`docs/store/LISTING.md` (the listing text and the review notes).

## Questions for you (short)

1. **Package name: DECIDED (owner, 2026-12-22): `trainingmodeco.app`.** It is permanent once uploaded. Use it in the Console and the Android build (`app.json` `android.package`). The signing fingerprint for `assetlinks.json` is not known yet: take it from the Play Console after the first upload.
2. **Run map tiles.** Is `EXPO_PUBLIC_MAP_TILES_URL` set in Netlify? If yes, the run map asks a map company (Geoapify) for squares of map, and the policy and Data safety must say so. If no, nothing to do. (`data/mapTiles.js`)
3. **Reporting names.** The score board shows other players' names. Google's rules for user content ask, as far as I know (to verify), for a way to report it inside the app. The app has none, only the support email. Do you want a report button before launch?
4. **Pro.** Free-only or with Pro? This page is written for FREE-ONLY (see `LISTING.md`, last section). With Pro, Ads/Data safety/in-app purchase answers change.
5. **Permissions in the Android build.** Which ones will the wrapper declare? See "Permissions" below. Camera must NOT be declared unless Pad Work ships.
6. **Contact email on the listing.** The privacy page already shows `trainingmode.co@gmail.com`. Is that the one you want public on Google Play too?
7. **The Pad Work pages are reachable by URL.** The held feature lives as plain files under `public/pad-work/` (66 MB). The app hides the button, but anyone who types `/pad-work/` gets the page, and it asks for the camera. Do you want them kept off the public site until Pad Work ships? (Not changed here.)

## 1. Privacy policy URL

`https://apptrainingmode.com/privacy`
(Also works: `https://apptrainingmode.com/privacy.html`, the link the app uses: `data/links.js`. `netlify.toml` serves both.)
Last updated on the page: December 20, 2026. It must be a public page with no login and no PDF: it is.

## 2. App access

- Answer: **All functionality is available without special access** (no login needed).
- If the form asks for instructions: "Training Mode works fully without an account. Signing in with Google is optional. It only adds a cloud backup of progress and the option to join the public score board. No test login is needed."
- Where: `data/authClient.js` (Google sign-in only, optional), `data/cloudSync.js` ("the app runs fully local without it").

## 3. Ads

- Does the app contain ads? **No.**
- Where: no ad code or ad SDK in `package.json` or `components/`; `public/privacy.html`: "we do not show third-party advertising".

## 4. Target audience and content

- Target age groups: **13-15, 16-17 and 18 and over.** Not 5-12. Not children.
- "Does the app appeal to children?" **No.** (Fitness and fight training; the Terms and the policy say 13+: `public/terms.html`, `public/privacy.html` "Children".)
- No age gate in the app: Onboarding asks for an age number only to set up training (`Onboarding.jsx`), and does not block under-13s. **Question: is that fine for you?** If Google reviews the app as possibly child-directed it asks for more, so keep the store art and words adult-sporty.

## 5. Content rating questionnaire (IARC)

Category: choose the one for fitness / reference / utility apps, not "Game" (to verify at upload). Answer from the code:

| Question | Answer | Why / where |
| --- | --- | --- |
| Violence | Mild, cartoon or fantasy only | Shadowboxing, drills, fight-themed Arcade art (`public/static/series/`). No blood, no realistic harm. Look at the art once yourself: `docs/store/ART-REVIEW.md`. |
| Sexual content, nudity | None | |
| Profanity or crude humour | None | The coach lines are recorded clips (`public/voice/`). |
| Controlled substances (drugs, alcohol, tobacco) | None | |
| Gambling or simulated gambling | None | |
| Fear or horror | None | |
| **Users can interact or exchange content** | **Yes, limited** | World score board: other players see a display name the athlete picks (3 to 12 characters, filtered), an optional country, a level and a score. No chat, no messages, no photos, no free text beyond that name (`data/scoreBoardCloud.js`, `supabase/migrations/20261123120000_create_score_boards.sql`). A friend link or code opens a recorded session (`GhostChallenge.jsx`, `data/ghostCloud.js`). |
| Shares the user's location with others | **No** | Location is read during a GPS run and the route stays on the phone (`RunPlayer.jsx`, `CardioMode.jsx`, `privacy.html`). |
| Digital purchases | **No** (free-only) | `PAYWALL_ENABLED = false` in `data/entitlements.js`. |
| Does the app share personal info or allow unrestricted internet | No / No | No browser inside the app; external links open outside. (Check the Android wrapper does the same.) |

## 6. Data safety

Full table with notes: `docs/store/DATA-SAFETY.md`. This is the short version to type in.

**Top questions**

| Question | Answer |
| --- | --- |
| Does the app collect or share user data? | Yes (only when signed in, except usage counts) |
| Is all data encrypted in transit? | Yes (HTTPS everywhere: Supabase, Netlify, Plausible) |
| Can users ask for their data to be deleted? | Yes. In the app: Profile > account card > DELETE ACCOUNT. Web: `https://apptrainingmode.com/support.html#delete`. Code: `netlify/functions/delete-account.js`, `data/accountDeletion.js` |
| Account creation | Sign in with Google (optional) |
| Does the app follow Families policy | Not applicable (not for children) |
| Independent security review | No (do not claim it) |

**Data types.** "Shared" = No for all of them: providers only process the data for us (Supabase, Netlify, Plausible). To verify at upload how Google counts service providers.

| Play category > type | Collected | Required? | Purpose | Where in the code |
| --- | --- | --- | --- | --- |
| Personal info > Name | Yes, if signed in | Optional | App functionality, Account management | Google name arrives at sign-in: `authClient.js` `userProfile`. Board display name: `scoreBoardCloud.js`, table `board_players`. |
| Personal info > Email address | Yes, if signed in | Optional | App functionality, Account management | `authClient.js`. Never shown to others (`get_board` returns name, country, level, value only). |
| Personal info > User IDs | Yes, if signed in | Optional | App functionality, Account management | Supabase user id. Never shown on a board. |
| Personal info > Other info | Yes, if signed in | Optional | App functionality | Age number, sex, goal and experience from the profile, inside the backup: `tm_user_profile` in `cloudSync.js` `SYNC_KEYS`. |
| Health and fitness > Fitness info | Yes, if signed in | Optional | App functionality | Workouts, XP, levels, run summaries (not routes), session results, board scores: `cloudSync.js` (`tm_cardio_sessions`, `tm_user_stats`, ...), `board_scores`. |
| Health and fitness > Health info | Yes, if signed in | Optional | App functionality | Height, weight, weight log, camp readiness answer: `tm_user_profile`, `tm_weight_log`, `tm_camp_parq` in `SYNC_KEYS`. |
| App activity > Other actions | Yes, if signed in | Optional | App functionality | Ghost recordings (strike counts by time) shared to the anonymous pool or sent by code: `ghostCloud.js`, tables `ghost_pool`, `ghost_haunts`. |
| App activity > App interactions | Yes | Required (no opt-out) | Analytics | Plausible, no cookie, no user id: `data/analytics.js`, `scripts/copy-public-assets.mjs`. Feature and session counts, and the goal and experience picked at onboarding. |
| App info and performance > Crash logs | Yes | Required | Analytics | `analytics.js` `reportError`: message (links removed, 150 characters), screen, app version. Sentry only if the build sets `SENTRY_DSN`: check. |
| App info and performance > Diagnostics | Yes | Required | Analytics | Whether browser storage works, opened inside another app, installed: `storage_check` event. |
| Device or other IDs | Yes, if signed in (cautious) | Optional | App functionality | A random code the app makes for the phone and a label like "Android", stored with the backup: `cloudSync.js` `pushRow`. Not an advertising id. |
| Location (approximate or precise) | **No** | | | GPS is read only during a GPS run and never sent: `RunPlayer.jsx`, `CardioProtocolPlayer.jsx`, `data/gpsLock.js`. The route is not in `SYNC_KEYS` (it is in `ACCOUNT_LOCAL_KEYS`: `tm_run_log_v1`). **Unless run map tiles are on: see question 2.** |
| Audio (voice or sound recordings) | **No** | | | Only `StrikeLab.jsx` opens the microphone. It is an owner-only test screen (opened by a lab code, `App.jsx` `consumeLabCode`), counts sounds on the phone and stores nothing. |
| Photos and videos / Contacts / Messages / Files | No | | | The Google profile picture link is in the sign-in record (`avatar_url`). If the form insists it counts, answer Photos: Yes, optional, App functionality. |
| Financial info (purchases, payment) | **No** (free-only) | | | Stripe code exists but is off: `data/entitlements.js`, `netlify/functions/stripe-webhook.js`. |
| Advertising ID / Web browsing / Calendar | No | | | |

**Deletion per data type:** account data and the backup go with DELETE ACCOUNT; the board name, country and scores go with LEAVE BOARDS (Profile > Score board) or DELETE ACCOUNT; shared ghosts go when "Let others race my ghosts" is turned off, haunt codes expire after 7 days; usage and crash counts are not tied to a person.

## 7. Permissions (Android build: check before upload)

The app is a web app; the wrapper decides what Android permissions are declared. Nothing in the repo builds the Android app yet. From the web code, what the app can ask for, and my suggestion:

| Feature | Browser permission | Where | Declare in Android? |
| --- | --- | --- | --- |
| GPS runs (Cardio Mode) | Location, only when a GPS run starts | `RunPlayer.jsx`, `CardioProtocolPlayer.jsx`, `gpsLock.js` | Yes, fine location, when the run needs it. Say in the Console permissions form that it is only used during a run. (To verify: foreground only; the code does not ask for background location.) |
| Reminders | Notifications | `data/reminderEngine.js` | Only if the wrapper offers them. Local reminders, no push service in the repo. |
| Strike counter, cadence | Motion sensors (iOS only asks) | `hooks/useStrikeCounter.js`, `hooks/useCadence.js` | No Android permission needed. |
| Screen stays awake during a workout | Wake lock | `hooks/useWakeLock.js` | Normal permission, no form. |
| Strike Lab | Microphone | `StrikeLab.jsx` | **Do not declare** (owner-only screen). If the wrapper declares RECORD_AUDIO, Data safety "Audio" must be answered Yes. |
| **HELD: Pad Work** | **Camera** (`getUserMedia`, front camera, on the phone only, no upload) | `public/pad-work/*/index.html` | **Do not declare.** If the Android build ships ANY camera or microphone permission, Data safety and the policy must say so. Pad Work is held and visible only with the owner preview; it is not described as part of the app anywhere in the listing. |

**Held features and Google (task `l6-dormant`, still OPEN).** Pad Work and the other held features (weekly streak, Today's Bout, 1UPs, favorites, ghost stakes and sounds, Rush bursts, Coach's Tapes) are in the build but hidden. Google has a policy about hidden or dormant features and about turning features on later. I could not open Google's pages to read it, and you said "not yet" to allowing them. Until that task is done: **do not switch on, by remote switch, anything Google's reviewers did not see.** Ship each held feature in the update that turns it on, with its listing, Data safety and policy changes in the same update.

## 8. Health apps declaration (Health apps policy)

- Health features: **Activity and fitness** (workouts, GPS runs, strike counters, progress).
- Not claimed: medical device, disease diagnosis or treatment, clinical features, health data connected to Health Connect or Google Fit (none in the code).
- Disclaimer shown: the listing says "general fitness ideas, not medical advice". The app has a similar line in Profile (`Profile.jsx`: "...Not medical advice..."); the Training Camp readiness screening is `data/parq.js`.
- Sensor use: motion sensors on the phone for counting strikes, nothing sent.

## 9. Other declarations

| Declaration | Answer | Note |
| --- | --- | --- |
| Government app | No | |
| Financial features (loans, banking, crypto, trading) | None | |
| Advertising ID | **Not used** | No ad SDK. Answer "No" if the form asks. |
| News app | No | |
| COVID-19 contact tracing or status | No | |
| Social features / user-generated content | Limited: the board name only | See question 3 (reporting). |
| Data deletion | Yes, both in app and on the web | Section 6. |
| Content is "free of charge" | Yes (free-only) | |

## 10. What I could not check

- Google's current wording of every form and policy (pages not reachable). All Console wording above is from memory.
- Whether the live database matches the migrations in `supabase/migrations/` (I did not touch Supabase or Netlify).
- Whether the live `delete-account` function works against the live database (the roadmap says it has not been run for real: do one delete with a throwaway Google account).
- Which Android permissions the final wrapper declares.
- Whether `SENTRY_DSN` and `EXPO_PUBLIC_MAP_TILES_URL` are set in Netlify.
