# Pro: suggestions, and a free trial (owner's decision, 2026-12-18)

## What the owner decided

- **Suggestions after a workout are Pro only, and stay locked.** There is no free suggestion card. The card
  (`data/suggestCard.js`, `SUGGEST_CARD = false`; the Pro lines of PR #110) stays off for everyone and is seen only
  in the owner preview until it is opened.
- **Pro is about how this athlete actually trains.** It looks at their own sessions and fills the gaps so the
  training is complete: what they keep missing (no cardio this week, no conditioning, one discipline only),
  stretching and mobility after a break, an easier way back after time off. "Complete training" is the idea.
- **No free extras that make Pro, or Cardio Mode, pointless.** A free "stretch and cardio" suggestion was
  considered and dropped: it would give away Pro's reason to exist, and a free cardio suggestion overlaps
  Cardio Mode.
- **Instead, every finished workout gets a free coach cheer**, audio only: a short recorded line ("Good job.",
  "Job well done.", "Strong finish."...), a different one each time (`data/coachCheer.js`,
  `shared/useEndScreenCheer.js`).
- **The plan for getting athletes into Pro: a free trial of about one month,** so they can try the real thing.
  The mechanism is decided in January.

## What is in the code today about a trial

Nothing. There is no trial anywhere in the app:

- `data/entitlements.js`: Pro comes from the signed-in user's Supabase `entitlements` row (written by the Stripe
  webhook on payment), cached on the phone. `PAYWALL_ENABLED = false`, so `isPro()` is true for everyone and no
  gate applies; `?paywall=preview` turns the free-tier gates on in one browser for testing. No trial field, no
  trial end date, no "trial" plan.
- `Paywall.jsx` and `ManageSubscription.jsx` show Stripe plans and prices; no trial wording.
- `docs/store/LAUNCH-ROADMAP.md`: notes that Google (and Apple) require their own billing for a digital
  subscription bought inside the app, so the Stripe links cannot be used in the Play build (RevenueCat can join
  Stripe, Google and Apple). The Play listing (`docs/store/LISTING.md`) is a free app with no Pro wording.

## What a one-month trial would need (not built)

1. **Google Play Billing.** A Play subscription product for Pro, with a **free-trial offer** on its base plan
   (Play supports free trials as an offer phase; one trial per account per subscription by Play's own rules).
   This is the standard way and the one review expects for a digital subscription in an Android app.
   Check Google's current rules before building: the trial length options, "free trial" listing wording, and
   that the trial's end and price are stated before purchase.
2. **A way for the app to read it.** The Play build has to get the purchase from Play (a billing library in the
   wrapper, or RevenueCat) and turn it into the same `tm_entitlement_cache` the gates already read, with the
   plan and an end date, so a lapsed trial falls back to free on its own.
3. **The server record.** Play's real-time notifications (or RevenueCat's webhook) writing the `entitlements` row,
   like the Stripe webhook does now, so Pro follows the account across devices.
4. **Screens.** The paywall offering "Try Pro free for a month", the trial's end date in Manage Subscription, and
   one reminder before the trial ends.
5. **Pro itself.** The trial is only worth offering once Pro has its oriented features (the suggestions, the
   gap-filling); today Pro is the free-tier limits lifted.

A trial run only on the app's side (a date saved on the phone) is possible but weaker: it resets with the
app's data, is not tied to the account, and is not how Play expects a subscription trial to work.

To decide in January: Play Billing directly or RevenueCat, the trial length (about a month), and which Pro
features are ready for it.
