# Google Play Data safety: answers for each question (2026-12-14, updated 2026-12-20)

Matches `public/privacy.html` (updated 2026-12-20). The ready-to-type version of this page, with the other Play Console forms, is `docs/store/PLAY-FORMS-DRAFT.md`.
Drafted from the code: the owner or a lawyer must confirm it. Built from the code (`data/authClient.js`, `data/cloudSync.js`, `data/analytics.js`,
`data/scoreBoardCloud.js`, `data/ghostCloud.js`, `netlify/functions/delete-account.js`, `StrikeLab.jsx`, `CardioMode.jsx`) and the
migrations in `supabase/migrations/`. The Play Console form's exact wording and categories could not be opened from here: every
"form says" below is **to verify at upload**. Where a choice is a judgement call it says so.

## Top-level questions

| Question | Answer | Why |
| --- | --- | --- |
| Does the app collect or share any of the required user data types? | Yes | Signed-in accounts, the score board and cloud backup send data to our servers (Supabase). |
| Is all of the user data collected by your app encrypted in transit? | Yes | Every call goes over HTTPS (Supabase, Netlify, Plausible). |
| Do you provide a way for users to request that their data be deleted? | Yes | In the app: Profile > DELETE ACCOUNT. Web page: https://apptrainingmode.com/support.html#delete. Email also works. |
| Does the app contain ads / sell data / track across apps? | No ads, nothing sold, no cross-app tracking | `privacy.html`: "We do not sell your personal information, and we do not show third-party advertising." |
| Account creation methods (Play's "app access"/account section) | Sign in with Google (optional) | The whole app works without an account. |
| Independent security review (optional badge) | Not done | Do not claim it. |

## Data types, one by one

"Collected" = leaves the device to us (or a provider on our behalf). "Shared" = sent to a third party for their own use (service providers
that only process it for us do not count as sharing under Google's definition, to verify at upload). We share nothing with third parties for their own purposes.
"Optional" = the user can use the app without it.

| Data type (Play category) | Collected? | Shared? | Required or optional | Purpose (Play list) | Notes |
| --- | --- | --- | --- | --- | --- |
| **Personal info: Name** | Yes, only if signed in | No | Optional | App functionality, Account management | Google name arrives with sign-in. Also the board **display name** (user-chosen, public on the score board, 3 to 12 characters) if the athlete joins the boards. Treat both as "Name". |
| **Personal info: Email address** | Yes, only if signed in | No | Optional | App functionality, Account management | From Google sign-in. Never shown to other players. |
| **Personal info: User IDs** | Yes, only if signed in | No | Optional | App functionality, Account management | The account id (Supabase). Used for the backup and the boards; never shown on a board. |
| **Personal info: Other info** | Yes, only if signed in | No | Optional | App functionality | Profile details typed in the app (age as a number, sex for the avatar, goal, experience) are in the progress backup (`tm_user_profile` in `SYNC_KEYS`, `cloudSync.js`). Added 2026-12-20: the first version of this page missed it. |
| Personal info: Address, phone, race, religion, orientation | No | | | | |
| Photos and videos | No (not as content) | | | | Google sends a profile picture link at sign-in (`authClient.js` reads `avatar_url`); the auth record holds that link and the app shows it to the athlete. No photos or videos are uploaded. If the form insists the link counts, answer Photos: Yes, optional, App functionality, not shared (to verify at upload). |
| **Health and fitness: Fitness info** | Yes, only if signed in | No | Optional | App functionality | Workouts, XP, levels, saved routines, session results: the cloud backup (`progress_snapshots`), and scores on the boards. Not signed in: stays on the device. |
| **Health and fitness: Health info** | Yes, only if signed in | No | Optional | App functionality | The Training Camp readiness screening result (`tm_camp_parq`: done, and whether any answer was yes), and the height, weight and weight log (`tm_user_profile`, `tm_weight_log`) are in the progress backup list in `cloudSync.js`. Declare it. Whether Google files height and weight under Health info or Fitness info is a form choice to verify at upload; Health info is the cautious pick. |
| **Location: Approximate / precise** | No (see note) | No | n/a | n/a | GPS is read on the device during a GPS run only; the route is saved on the device, is not in the backup and is not uploaded (`privacy.html`). The form's definition of "collect" is data sent off the device, so the answer is No. Declare the location permission in the Console's permissions form if Google asks (to verify at upload). |
| **Audio: Voice or sound recordings** | No | | | | The only microphone code is Strike Lab (`StrikeLab.jsx`), a private test screen opened with the owner's code, never offered to athletes. It counts sounds on the device; nothing is recorded, saved or sent. Check the shipped TWA does not declare RECORD_AUDIO unless Strike Lab ships (to verify at upload). |
| Camera: photos and videos (Pad Work camera round) | No | | | | Pad Work's camera round is optional (touch works without it) and asks for consent first. Frames are processed on the device by the bundled pose model (`public/pad-work/`); no frame, picture or landmark is stored or sent; only the round's counts (cues called and landed, seconds, `input: 'camera'`) go to the app, which treats them like any other workout. **Pad Work is held**: `PAD_WORK = false` in `PracticeMode.jsx`, only the owner preview shows it, and `/pad-work/` answers 404 on the public site. If Pad Work ships, the shipped TWA's camera permission declaration needs checking (to verify at upload). |
| **App activity: App interactions** | Yes | No | Required (no opt-out, cookieless) | Analytics | Plausible: page views and feature counts, anonymous, no cookie, no device id, not linked to the user. |
| App activity: In-app search history, installed apps, other user-generated content | No | | | | The score board name is covered under Name. Ghosts shared with other players or by link are strike-count recordings with no name for the anonymous pool; they are app activity "Other actions". Answer: App activity > Other actions: Yes, only if signed in, optional, App functionality. |
| **App info and performance: Crash logs** | Yes | No | Required | Analytics | Plausible "App Error" events: the error message (URLs removed, 150 characters), the screen, the app version. Not linked to a person. Sentry is only switched on for some releases: check `app.json` / the build before answering; if on, it is still crash logs only. |
| App info and performance: Diagnostics, other performance data | Yes (limited) | No | Required | Analytics | Whether the browser could save data (yes/no), whether opened inside another app's browser, whether installed to the Home Screen. Aggregate, no identity. |
| **Financial info: Purchase history, payment info** | No | | | | Free app, no purchases. No card details are collected. (Stripe code exists for a later paid plan but is switched off: `PAYWALL_ENABLED = false`.) |
| Messages (emails, SMS, in-app), Contacts, Calendar, Files and docs | No | | | | No chat or messaging. |
| Web browsing, advertising ID | No | | | | No advertising id. The one cookie `tm_seen` holds the number 1 and is functional. |
| **Device or other IDs** | Yes (cautious answer), only if signed in | No | Optional | App functionality | The progress backup row stores a random code the app makes for the phone (`device_id`) and a device kind label such as "Android" (`device_label`): `cloudSync.js` `pushRow`, table `progress_snapshots`. It is not an advertising id or a hardware id, but Google's examples include app-made instance ids, so Yes is the safe answer. Changed 2026-12-20 (it said No). |

## Per data type: what happens to it

| Data | Where it goes | Encrypted in transit | Deletion route |
| --- | --- | --- | --- |
| Account (email, name, id) | Supabase auth | Yes | DELETE ACCOUNT (removes the account and every row for it at once) |
| Progress backup | Supabase `progress_snapshots` | Yes | DELETE ACCOUNT |
| Board profile and scores (display name, optional country, level, scores) | Supabase `board_*` tables; public through the board lists (name, country, level, score only) | Yes | LEAVE BOARDS (Profile > SCORE BOARD) removes the profile and every score at once; DELETE ACCOUNT also removes it. Kept after leaving only what the rules need (first-join time, rename wait, moderation holds), removed on account deletion. Start tickets purge after 2 days. |
| Shared ghosts, haunt codes | Supabase | Yes | Turn off "Let others race my ghosts" (deletes them); haunt codes expire after 7 days; DELETE ACCOUNT |
| Usage and crash counts | Plausible, cookieless | Yes | Not linked to a person, so nothing to delete |
| GPS route, workouts when signed out | Device only | n/a | Clear app data / delete account on the device |
| Map squares for the run map (only if a map provider is set at build time) | OPEN QUESTION: see the note below | | |
| Microphone (Strike Lab, owner-only test screen) | Not stored | n/a | n/a |
| Camera frames (Pad Work camera round, held, owner preview only) | Not stored, not sent: processed on the device; only counts reach the app | n/a | n/a |

## Consistency checks before submitting

1. `public/privacy.html` says the same things: yes, as of 2026-12-14 (board section `#boards`, free first-day rename, LEAVE BOARDS).
2. Account deletion URL answers: https://apptrainingmode.com/support.html#delete.
3. The items marked "verify" above (Google profile picture link, Sentry on, TWA permissions) are read-from-build questions the owner or a later session
   should settle before the form is saved; the safe default is to answer **Yes** if unsure, because Google compares the form with what the app does.
4. "Coming to Google Play, January 2027": the form is filled in the Console when the app record exists. Nothing here touches the Console.
5. **Open question (2026-12-20): run map tiles.** `data/mapTiles.js` and `shared/RouteMap.jsx` show street tiles under a run's route only when the
   build variable `EXPO_PUBLIC_MAP_TILES_URL` is set (Geoapify is the recommended provider in the code). I cannot see Netlify's variables.
   If it is set, the phone asks that provider for map squares around the route, which tells the provider the rough area and the phone's IP address,
   and the privacy page and this table must say so (Location: approximate area, shared with a service provider, to verify at upload). If it is not set,
   nothing changes. The page does not mention a map provider today.
