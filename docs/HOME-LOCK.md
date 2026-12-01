# Home hub: locked to one screen (2026-11-24, layout B3 2026-11-30, one Arcade banner 2026-12-01)

The owner asked for the Home hub to fit the phone and never slide, like the
Fit Mode and Fight Mode hubs. This is how it now works.

## Layout B3, "Joined Tabs" (2026-11-30)

Top to bottom, every block set apart by the same gap (`--hm-gap`: 20px on a
screen 800px tall or more, 14px from 700px, 6 to 12px under that):

1. The header (level, week chip, ?).
2. The top card (TODAY'S BOUT, or CONTINUE / RESUME), tighter: about 152px
   at 390x844 (9px padding, 22px title, no forced height). Its gold START is
   44px tall, about 148px wide, from the left, with +25 XP beside it.
   The SURPRISE ME / ADJUST row is gone. "Also paused" stays. The separate
   NEXT UP row is gone too (2026-12-01): it lives in the Arcade banner.
3. The mode picker (`shared/HomeModePicker.jsx`): the FIT MODE | FIGHT MODE
   tabs of the Fit and Fight pages (ModeTabs' classes, 50px tall) sitting on
   one art block cut by a slanted diagonal with a 16px gap. The picked side is
   wider (60/40), shows its reveal art, its edge and glow and TAP TO GO, and
   its tab runs into it. A tab only moves the highlight (kept on the phone,
   FIT by default); a card, either side, lights up for half a second and opens
   that mode. This is the block that gives height back.
4. One Arcade banner. Everything Arcade on Home lives in it (owner,
   2026-12-01), in priority order (`data/concepts` `arcadeBannerState`):
   - NEW CAMPAIGN while a concept drop is new and untouched (its first 7
     days, until a first workout in it counts: `newCampaignEntry`): 74px, a
     pulsing orange edge and a slow sheen (none under reduced motion), the
     drop's title and "Fit · Fight · Arcade · N of 3 done"; it opens the drop.
   - COMING SOON in the 14 days before the next drop starts: 64px, the same
     shape, calm (a dim edge, no pulse, no sheen), "◆ COMING SOON", the drop's
     title and "Starts Jan 26 · 6 days" ("Starts tomorrow · Jan 26" the day
     before). A tap opens the drop's announcement poster (below); closing it
     opens the Training Arcade (only the owner preview, who can play an
     unreleased drop, gets the drop's own page).
   - TRAINING ARCADE, 56px. With the path switch on and a next node the top
     card does not already open (the old NEXT UP row's rule: not folded into
     the card, not under a paused session), it carries a second line, "Next:
     One Hundred · Stage 6 · The Standard Hundred" (cut with an ellipsis,
     never wrapped), and a ▶, and opens that node (the saga's pop-up or the
     camp's level card); else it opens the Training Arcade.
   The drop has no card of its own on Home any more (the Fit and Fight hubs
   keep theirs).
5. Quick Access: QUICK MISSION, JUST TRAIN, COMBAT CONDITIONING, 48px, no
   heading.

Every tap on the hub is at least 44px high. If the hub does not fit (a short
phone or a busy day), Home takes tighter steps, one at a time, only as many as
it needs (`hm-l1`..`hm-l3`); it also takes one while the mode cards are
thinner than 96px:

- step 1: smaller gaps (10px at most); the Arcade banner 50px (NEW 66px,
  COMING SOON 58px), Quick Access 44px;
- step 2: the card at its tightest (title 20px, 7px padding), gaps 6px at
  most, the tabs 44px;
- step 3: the Arcade banner 44px in every state (its lines closer), 4px
  gaps, the card's padding 5px; on cards under 84px the TAP TO GO tag gives
  way to the name.

Any change to what is on the hub, or to the screen size, starts again from
the roomiest look. If the content truly cannot fit after step 3 (a very large
phone font), the column scrolls inside itself rather than hide anything.

On a wide screen the hub stays a 440px phone column in the middle.

## The 1UP and POWER notices: a pop-up over the hub (2026-12-01)

The four Home notices (1UP earned, 1UP saved the streak, POWER low, revived)
are no longer a toast in the hub: each opens as a pop-up in the middle of the
screen, the hub dimmed and blurred behind it (`shared/HomeNoticeModal.jsx`,
the "neon ticket": a tag, the owner's art from `public/static/home-popups/`,
the same words as before, a 1UP or POWER meter and GOT IT). It is an overlay
(a portal to `document.body`, 440px column, z-index 900 like the concept-drop
poster), so it never changes the hub's layout or its tight steps. Still one a
visit, a 1UP notice first; X, GOT IT and the dimmed area close it (each 44px
or more). It waits while the guide, the RUSTY pop-up or an App pop-up is up.

## COMING SOON's announcement poster (2026-12-01)

A tap on the COMING SOON banner opens a poster over the dimmed hub
(`shared/ComingSoonPoster.jsx`, a thin wrapper over the reusable
`shared/AnnouncementPoster.jsx`, the concept-drop poster's layout): "◆ COMING
SOON", the drop's poster art, a date block ("DROPS / JAN 26 / IN 6 DAYS",
"TOMORROW" the day before), "NEW CAMPAIGN · LIMITED TITLE", the drop's title
and tagline, its FIT / FIGHT / ARCADE tiles with real counts, GOT IT, and
"Opens Jan 26. Finish all three to earn the DESTROYER title." Every word comes
from the schedule (`data/concepts` `comingSoonText`, `conceptPartsText`).
The X, GOT IT, the dimmed area and Esc close it (each 44px or more); closing
opens what the banner opened before (the Training Arcade; the drop's page for
the owner preview). Same layer as the notices (z-index 900, a portal), so the
hub's lock is unchanged; it waits while the guide, RUSTY or an App pop-up is
up. It shows on every tap; `comingSoonPosterDue` is the one place to make it
once per drop. On a short screen the art gets shorter so the card still fits.

## How to check it

Start the web dev server, then:

    CHROME_PATH=/opt/pw-browsers/chromium npm run preview:home-lock -- <photo folder> --base http://localhost:8081

It opens 24 Home states (owner preview on and off: CONTINUE, paused, also
paused, before any drop, the NEW CAMPAIGN banner (SHOTO's first week, not
started) and the same once a workout in it counts, the catch-up on
2027-01-10 (SHOTO free, nothing featured, Ultra Ego 16 days out: the regular
banner, no COMING SOON), COMING SOON on 2027-01-20 (Ultra Ego in 6 days),
ghost, toast, reminder, TODAY'S BOUT fresh, repeat and done, the 1UP pop-up,
POWER draining, the POWER low and revive pop-ups, NEXT UP in the Arcade banner, RUSTY, and the
fullest of all, with the next-up banner and with the NEW CAMPAIGN banner) at 320x568, 360x640, 360x696, 375x667,
360x780, 390x844, 412x915, 430x932, 600x960 and 768x1024. For each it checks
that nothing scrolls (also after a mouse wheel and a finger swipe), every
block (header, top card, the mode picker, the Arcade banner, the Quick
Access tiles) is whole, the Arcade banner is in the state expected and its
lines are neither wrapped nor cut, there is no separate NEXT UP row, and above the BETA row and tab bar, no two
blocks overlap, the tabs sit on the cards and a tap on each slanted side
lands on its own card, every tap is at least 44px, and START is never
covered. The hub is measured as it lies under a notice pop-up (the pop-up set
aside for the hit tests). In the states that bring a notice (`notice:` in the
state list) the pop-up must be open, of the kind expected, its card centred in
the screen (within 2px across, and in the middle unless the screen is too
short for it) and wholly inside it, and its X and GOT IT at least 44px; in
every other state no pop-up may be open. In the two COMING SOON states
(`poster:`) it then taps the banner: the poster must open as an aria-modal
dialog, centred and wholly inside the screen, with the schedule's date block,
title and footer, no text cut or running past its box, the date block clear
of the title, and X and GOT IT at least 44px; it is photographed
(`<state>-poster-<size>.png`), GOT IT closes it, and the Training Arcade (or,
for the owner preview, the drop's own page) must be showing. It saves a photo of each and exits with an error when anything
fails. `--only <regex>` and `--sizes 360x780,...` narrow it.
