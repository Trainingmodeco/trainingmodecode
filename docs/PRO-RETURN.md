# Bringing Pro back

Since 2026-12-22 nothing about Pro is shown (owner: "hide the PRO badges until it's on Google Play, and we can
add it back"). Version 1.0 is free and sells nothing. The PRO workouts (`pro: true` in
`data/workoutLibrary.js`: 12 plans and 3 Quick Mission classics) are hidden too, except from the owner preview and
anyone who has bought Pro (`data/holdBacks.js`). The Paywall and subscription screens, the Stripe links and
server functions, the database and `hasProEntitlement()` are all unchanged.

## Show it again

1. `components/training-mode/data/proSwitch.js`: set `SHOW_PRO = true`. This brings back the PRO badges
   (Programs, the workout library, Quick Mission, the Concept Vault heading), the GO PRO and subscription rows in
   Profile and the Pro wording in the guides, and lists the PRO workouts for everyone again. Nothing gets locked by
   this.
2. Only when payments are meant to be enforced: `PAYWALL_ENABLED = true` in `data/entitlements.js`. On its own
   (with `SHOW_PRO` off) it does nothing.
3. Rewrite the pages the switch does not control: `public/terms.html` (plans, renewal, cancelling, refunds; the old
   text is in git, `git log -p -- public/terms.html`), `public/support.html` (manage or cancel; the renewing-plan
   line under Delete my account), `public/privacy.html` (payments), `docs/store/LISTING.md`, the Data safety
   answers and the website.

On Google Play, digital features have to be sold through Google Play Billing; the Stripe links in `data/stripe.js`
are for the web. Check Google's current payments policy before turning on any price inside the Android app.

## Test it first

`?paywall=preview` shows Pro (badges and locks) on one browser only; `?paywall=off` clears it.

Anyone who already holds Pro keeps their Profile rows while `SHOW_PRO` is off, so they can manage or cancel.

## Game Link

Hidden until the game demo is released (owner preview still sees it): set `SHOW_GAME_LINK = true` in
`components/training-mode/data/holdBacks.js`.
