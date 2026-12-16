# The share card: STAGE CLEAR and a scoreboard poster per feature (concept, 2026-12-15)

Status: **concept and looks only.** Nothing live changes: no recording, no end screen, no share call.
The looks (on the owner's art since 2026-12-16) are at the hidden page `/share-looks` (noindex, not linked); `node scripts/share-looks-preview.mjs <dir>`
(after `npm run -s build:web`) photographs every state at 390 x 844 and 360 x 740 (device scale 2) and each poster
at its export size (1080 wide). Code: `components/training-mode/share-looks/`.

The owner's ask (2026-12-15): the share card must show exactly what the athlete did, look like the scoreboard,
one card per feature, keep the two characters (smaller), let the athlete share their score board place too, and
arrive through a retro "STAGE CLEAR" moment: stats, a score drum-roll, then the card ready to post.

## 1. The concept in four lines

1. Every finished session ends in **STAGE CLEAR**: the session's lines land one by one, the STAGE SCORE (this
   session's XP, tallied like an arcade bonus count) rolls up, then the card slides in with SHARE. Under 5 s, skippable.
2. The card is a **scoreboard poster**: the two characters small at the top corners, STAGE CLEAR, then a big
   SCOREBOARD panel with the feature's own rows, a score line (STAGE SCORE, level, world place) and a footer that sells
   the app (a QR that scans, the name, the site, the card's own code).
3. **One template per feature**, filled only with numbers the session recorded. A row the app does not record is not
   drawn (the gap list in section 4 says what to record first).
4. A second card, **HIGH SCORES**, shares a world board place (top three, your neighbours, your row), with opt-in
   board names only.

## 2. What is wrong with today's card

- The art bakes in numbers that are not the athlete's: `LVL 01`, `EXP 100 / 500` (twice), `JOIN BETA WAVE 01`, and a
  QR that does not scan (`public/social/training_mode_share_story_1.webp`, `_post_2.webp`).
- The text panel (`data/shareCard.js drawPanel`) shows XP, level, streak and the lifetime session count, so a
  30-minute Just Train and a 5-minute lesson look the same. Nothing about the workout itself is on the card.
- The two characters take about 35% of the poster; the panel left for data is 17% (story) and 16% (post) of it.
- `CompletedWorkoutShareCard` (an older card) falls back to "Streak: 1 day" when it has none, and the share text
  picks a random motivational line. Both go once the new card is in.

## 3. Audit: what the app has at the end of each session

"End screen" is what the result screen holds in memory (props / App state); "row" is what `tm_user_stats.sessions`
keeps for good (`data/userStats.js`). The card is drawn at the end of the session, so the end screen is what counts;
the row matters only for sharing an old session later (History).

| Feature | End screen has (where) | Saved row has | Missing for the owner's card |
| --- | --- | --- | --- |
| **Just Train / Fight Focus** | `cfg` (rounds, roundMin, restSec, warmupMin, difficulty, mode), the discipline, rounds done, round titles, motion strikes `thrown` + `motionUsed`, rush log, clean rounds, strong finish, settled XP and verdict (`settleFightXp`), board finish (`App.goSummary` → `SessionSummary`) | done/total, XP, justTrain/arcade flags | **warm-up done or skipped** (WithWarmup keeps it local); **real elapsed time** (MINUTES is computed from the plan; pauses and a part round are invisible); discipline, round length and rest on the row |
| **Combo Coach** | rounds done/total, strikes called, best streak, motion strikes, rush, clean rounds, XP, board finish (`App.goComboEnd`) | done/total, XP | **rest**: the end screen hardcodes `restSec: 60` and drops the set rest; cadence, MODE and warm-up not passed on; **combos called** is not counted (only the strikes in them); elapsed time |
| **Fit workout (Workout Builder / Programs)** | `cfg` (muscleGroups, equipment, difficulty, the planned exercise list), exercises done/total (`App.goFitComplete`) | done/total, difficulty, XP | **which exercises were done** (only a count comes back from `FitBuilderWorkout onDone(done, total)`); sets/reps per move; elapsed time; warm-up |
| **Quick Mission** (guided, AT YOUR PACE, MAX OUT) | mission (name, moves, format, level), rounds, reps, score, `elapsedSec`, `pausedSec`, round splits, swaps, verdict, XP, board finish (`App.goQuickMissionComplete`) | most of it (SOLO rows keep score, elapsed, splits, card fields) | nothing for the card. The richest feature today |
| **Combat Conditioning** | mission (name, style, difficulty, estimatedMinutes, warmupMin), rounds done/total, drills done/total, clean rounds, XP | done/total drills, rounds, XP | elapsed time (only the estimate); warm-up done |
| **Cardio** (run, intervals, finisher) | cardio session (method, target, `completedTimeSeconds`, `completedDistance`, unit, intervals cfg), GPS run log (`avgPaceSec`, km/mile `splits`, route), XP (`data/cardioSessions.js`, `data/runLog.js`) | time, distance, method, type | nothing for the card. **Never draw the route** (it shows where the athlete lives) |
| **Arcade stage** | stage (title, number, tasks), `elapsedSeconds`, stars, rank (benchmark), `newBest`, XP, points (`ArcadeStageClearOverlay`) | Fit/Fight row with `arcade: true` | saga name on the overlay is in `series`; nothing missing |
| **Training Camp / arcade v2 stage** | level/stage, rounds done/total, XP, plate, cleared, stars, unlocked stage (`App.goCampComplete` → `campResult`) | campLevel, done/total, XP, camp meta | warm-up; elapsed time |
| **Ghost battle** | the battle: outcome, margin, your run and the ghost's (`getLastBattle`) | via the Fight row | nothing |
| **Practice round** | focus, rounds, XP | focus, rounds, XP | nothing |
| **Everywhere** | level (`getLevel`), tier, week streak (`weekStreakCount`), lifetime XP before/after | | nothing |

### The gap list (smallest change that would record each; none made in this task)

1. **Warm-up** (Just Train, Fight Focus, Combo Coach, Combat Conditioning, Camp): `WithWarmup` takes an
   `onEnd({ plannedSec, doneSec, skipped })`; ScreenRouter keeps it in a ref and the `go*End` handlers add
   `warmup` to the session state (and the row as three scalars). About 1.5 h.
2. **Real elapsed time** (fight timers, Combo Coach, Fit, Combat Conditioning): each player already has a clock;
   pass `{ activeSec, pausedSec }` in its end stats like Quick Mission SOLO does. About 2 h. Until then the card
   says WORK TIME from the plan (rounds x length, which is exact for a finished card) and leaves TOTAL TIME off.
3. **Combo Coach rest, cadence, MODE**: carry `comboCfg.restSec`, `cadenceSec`, `mode` into the session `cfg`
   instead of the hardcoded 60 (`App.goComboEnd`). 0.5 h. This is a display bug today too.
4. **Combos called** (Combo Coach): count the calls next to the strikes in `sessionStats()`. 0.5 h.
5. **Which Fit exercises were done**: `onDone(done, total, doneIds)` from `FitBuilderWorkout`; the card lists
   names from the plan with the skipped ones left off. 1 h.
6. **A row snapshot for re-sharing from History** (later): the scalars above plus discipline, round length and
   rest on the saved row. 1.5 h. Not needed for sharing at the end of a session.

## 4. STAGE CLEAR, the sequence

Storyboard (looks `flow-1` to `flow-4`, `flow-live` plays it):

| Frame | Time | What happens |
| --- | --- | --- |
| 1 · Banner | 0.0 s | STAGE CLEAR slams in (Press Start 2P, gold), the two characters small at the sides, the feature and what was trained under it. One arcade blip |
| 2 · Stats | 0.6 s | The SCOREBOARD lines land one by one, 0.22 s apart (8 lines = 1.8 s): WARM-UP 5:00, ROUNDS 6/6, ROUND LENGTH 3:00, REST 1:00, ... |
| 3 · Score | 2.4 s | The tally lines (6 ROUNDS x 10 +60, FULL CARD +25), then STAGE SCORE drum-rolls 000000 to 000085 (0.8 s, a tick per step, a pop at the end) and TOTAL XP ticks 12,480 to 12,565 with LV 26 |
| 4 · Card | 4.3 s | The card slides up, ready: STORY / POST, ROWS, SHARE, SAVE IMAGE, COPY LINK, CONTINUE |

- **Skippable**: a tap anywhere jumps to frame 4. CONTINUE goes to today's end screen (YOUR PROGRESS, near-miss,
  boards), so nothing the end screen does is lost.
- **Reduced motion** (`prefers-reduced-motion`): frame 4 at once, every number final, no slam, no count.
- **Under 5 s** of motion in all (4.7 s with a full 8-line board).
- **Which sessions get it**: a passed, finished session only. A partial session goes straight to its end screen
  ("GOOD EFFORT"), where its share row still opens the card, headed SESSION DONE and showing what was done, never
  "STAGE CLEAR". A session the integrity check refused gets no card at all (never share a result the app would not
  bank). The arcade's own overlay keeps its STAGE CLEARED / BOSS DEFEATED and opens this card from its SHARE.
- **One screen**: a full-screen layer like the arcade overlay (no tab bar), nothing scrolls at 360 x 740.
- **Sound**: the arcade's synth blips only (`ArcadeStageClearOverlay playTone`). **No spoken line is added.**
  If the owner wants the coach to say it, these would need clips in both voices first (CLAUDE.md voice rule):
  "Stage clear." (closing), "New best." (closing), "Boss defeated." (closing). None exists in either bank today
  ("Mission complete" does). Not added.

## 5. The card

Formats: **STORY 1080 x 1920 (9:16)** and **POST 1080 x 1350 (4:5)**, as `data/shareCard.js FORMATS` exports today.
The preview in the app is the export itself, scaled (`FitPoster`), so what you see is what posts.

Layout, top to bottom (story; post is the same, tighter):

1. The owner's art (2026-12-16, `public/social/share-v2/`): the two characters (thumbs-up left, fist right) and the
   wordmark baked into the top 29% (story) / 27% (post), the frame round the edge. Fight features use the blue frame
   (`*-fight.webp`), Fit features the violet (`*-fit.webp`).
2. **STAGE CLEAR** (HIGH SCORES on the board card), pixel type, gold.
3. The feature and the date, then what was trained ("JUST TRAIN · MON 14 DEC 2026" / "BOXING · BAG WORK").
4. **SCOREBOARD** panel: the feature's rows, label left, value right in gold, dashed lines between, like the arcade
   board. Lists (moves) in two columns.
5. **Score line**: STAGE SCORE as six digits (000085), LV and tier, and the world place with the board name when the
   session posted to one, else the week streak.
6. **Footer**: a QR that scans (drawn live, `?src=card&c=<code>`), TRAINING MODE, "Fight and fitness training built
   like a game.", TRAININGMODE.CO and the card's code (`#TM-7F3K`, from the session row's random id: unique per card,
   no user id in it).

Nothing is drawn over the art: the headline starts at art end + 0.01, the footer ends by y 0.945 (the frame's bottom
brackets sit at 0.95-0.98). The footer of a story sits partly under Instagram's bottom bar (about the last 220 px);
it is branding, so that is accepted. The web address (footer text and QR link) is one constant, `CARD_SITE` in
`components/training-mode/share-looks/SharePoster.jsx`.

The Just Train story keeps all seven rows (warm-up, rounds, round length, rest, work time, total time, strikes) at
full size in the shorter panel; the post keeps all seven at a 50 px row. A panel with a list (Fit, Quick Mission)
shrinks its rows to fit, and the post lists moves in three columns.

### Rows per feature (what each template draws)

| Feature | Rows (in count-up order) | Score line |
| --- | --- | --- |
| Just Train | WARM-UP\*, ROUNDS, ROUND LENGTH, REST, WORK TIME, TOTAL TIME\*, STRIKES ✓ (when the phone counted) | XP; world place on a preset board |
| Fight Focus | the same, plus FOCUS (the archetype) and DIFFICULTY | XP; world place at a board setting |
| Combo Coach | WARM-UP\*, ROUNDS, ROUND LENGTH, REST\*, CADENCE\*, STRIKES CALLED (or STRIKES ✓), BEST STREAK | XP; world place when it posted |
| Fit workout | EXERCISES, MUSCLES, LEVEL, MOVES (names\*), TOTAL TIME\* | XP |
| Quick Mission | ROUNDS, REPS (or the format's score: TIME, ROUNDS + REPS, SETS HELD), TIME, FASTEST ROUND, LEVEL, MOVES | XP; world place (SOLO, MAX OUT) |
| Combat Conditioning | WARM-UP\*, ROUNDS, DRILLS, CLEAN ROUNDS, STYLE, TOTAL TIME\* | XP |
| Cardio | DISTANCE, TIME, AVG PACE, FASTEST KM/MI, SPLITS (never the map) | XP; world place on a distance board |
| Arcade stage | STAGE TIME, STARS, PERSONAL BEST, TASKS, SIDE | XP; world place on the stage board |
| Camp stage | STAGE, ROUNDS, STARS, PLATE | XP |
| Ghost battle | YOUR TIME, GHOST'S TIME, MARGIN, RESULT | XP |

\* needs the gap fix above; until then the row is not drawn (never estimated).

### Privacy and the ROWS switch

- ROWS opens "WHAT THE CARD SHOWS": every row with a switch, plus LEVEL and WORLD PLACE. Choices are kept per feature
  on the phone, so the next card looks the same.
- Never on a card: the name (profile or Google), photo, email, body weight, height, heart rate, calories, the GPS
  route or start point, the exact time of day. The date is the day only.
- The code in the link is the session row's random id, not the user id; the link opens the public site, which reads
  only `src` and `c` for attribution.

### Google Play review

No health or results claims ("burns", "lose", "get fit in"); the line is "Fight and fitness training built like a
game." STRIKES ✓ means the phone counted them; the card says STRIKES ✓ only when it did (else STRIKES CALLED). The QR
and the site are the app's own. No "Get it on Google Play" badge until the listing is live (then Google's badge
rules apply). The card does not use other platforms' logos.

## 6. The SCORE BOARD card

`board-story` / `board-post`: HIGH SCORES, the board's name and unit, the top three, `···`, your neighbours and
your row (YOU, gold, NEW BEST when it is), MY PLACE 6TH, 1,284 STRIKES ✓ OF 214 PLAYERS, the same footer.

- Other players show their **opt-in board display names** (SCOREBOARD-DESIGN.md: filtered on the server, never an
  email, photo or Google name). CPU house rows say CPU. Your row says **YOU** unless you turn on your board name.
- Countries are left off the card (the board shows one only if the player chose to; a card travels further).
- Offered where a board place is shown: the GAME OVER board, the end screen's HIGH SCORES card (VIEW BOARD's page),
  and Profile's SCORE BOARD page, one SHARE per board you are on. Only once the board server is live (switch `scores`).

## 7. Where Share lives and how it works

**Places:** (1) frame 4 of STAGE CLEAR, the main one; (2) the end screen's SHARE YOUR WIN row (SharePromptModal),
which now opens the same card for that session; (3) the arcade overlay's SHARE; (4) the score board places above;
(5) later, History rows (needs gap 6).

**Actions:**

| Action | Web app (Chrome, Android) | Google Play app (TWA, Chrome inside) | Desktop browser |
| --- | --- | --- | --- |
| SHARE | `navigator.share({ files: [png], text })`: the phone's share sheet lists Instagram, TikTok, WhatsApp, X... | the same: a TWA is Chrome, Web Share with files works as on the web | no file share in most browsers: SAVE IMAGE instead (today's fallback) |
| SAVE IMAGE | download (Files / Downloads; Google Photos picks it up) | the same | download |
| COPY LINK | `trainingmode.co/?src=card&c=<code>` to the clipboard, with a one-line caption | the same | the same |

- Instagram's "Share to Stories" with a sticker needs native code (an Android intent); a TWA cannot call it. The
  share sheet path posts the PNG as a story or a post, which is enough. A native Stories button can come with the
  Apple effort in 2027 (Capacitor) if wanted; nothing in this design changes for it.
- The caption keeps today's `buildShareText` shape but loses the random motivational line: "Stage clear: Just
  Train, 6 rounds x 3:00. #TrainingMode trainingmode.co".

## 8. Build estimate (plain hours)

| Piece | Hours |
| --- | --- |
| Gap fixes 1 to 5 (warm-up, elapsed time, Combo rest/cadence/MODE, combos called, Fit done list) | 5.5 |
| Card builders: one pure function per feature from the session to rows + tally + score, with tests | 5 |
| Canvas renderer for the new layout, both formats (fonts, QR on canvas, the owner's art), replacing `drawPanel` | 6 |
| STAGE CLEAR layer: sequence, skip, reduced motion, blips, wiring after each finished session (8 end screens) | 7 |
| Share sheet: SHARE / SAVE / COPY LINK / ROWS (kept per feature), caption, analytics | 3 |
| SCORE BOARD card + SHARE on the board places (after the board server is live) | 3 |
| Art: placed and measured (done, owner's files); later a 1080-native story export (the story art is 941 wide, scaled ~1.15x) | 0.5 |
| Tests: one-screen audit, poster edge checks, the looks preview kept as a test | 3 |
| Remove the old `CompletedWorkoutShareCard` / modal and the baked-in-number art | 1 |
| **Total** | **34** |

## 9. Art (prompts 1 to 6 done by the owner, 2026-12-16)

**Done.** The owner made the art as four full posters instead of cut-outs plus backgrounds (characters and wordmark
baked into the top, everything below plain dark with the faint grid, the frame included):
`public/social/share-v2/story-fight.webp` (941 x 1672, blue), `story-fit.webp` (violet), `post-fight.webp`
(1122 x 1402, blue), `post-fit.webp` (violet). The looks draw on them (`SharePoster.jsx ART`). Later nice-to-have: a
1080-native story export (today's is scaled up about 1.15x).

Measured bounds of the owner's art (normalised, y from the top):

| Format | Art ends (characters, wordmark, skyline) | Free for drawing | Frame |
| --- | --- | --- | --- |
| Story 1080 x 1920 | fight 0.288, fit 0.240: **0.29** used for both | y 0.30 to 0.945 | about 2% in from each edge; bottom brackets at y 0.95-0.98 |
| Post 1080 x 1350 | fight 0.266, fit 0.252: **0.27** used for both | y 0.28 to 0.945 | the same |

Where the looks draw (export pixels): story headline 576, title 664, panel 790-1442, score line 1458-1606, footer
1624-1774; post headline 382, title 446, panel 548-980, score line 990-1102, footer 1116-1234.

The prompts below are kept for the record (and for prompt 7, still optional). Their bounds were the concept's
guesses and are superseded by the table above.

(Original plan, before the owner's posters.) The new art was to be **two transparent character cut-outs and two
clean backgrounds per format**, so the canvas places the characters and every pixel of the middle is the
app's own drawing (no number is ever baked into art again). One background per side (Fight blue, Fit violet) is
enough; a background per feature adds nothing the rows do not say.

Bounds are normalised (x, y from the top-left, 0 to 1). "Keep empty" means plain dark violet with the faint grid
only: no text, no frames, no UI, no QR, no numbers.

**Story 1080 x 1920:** character boxes left `x 0.00–0.22, y 0.06–0.27`, right `x 0.78–1.00, y 0.06–0.27`; wordmark
`x 0.25–0.75, y 0.075–0.19`; headline `y 0.28–0.33`; title `y 0.335–0.40`; scoreboard panel `x 0.05–0.95,
y 0.41–0.72`; score line `x 0.05–0.95, y 0.73–0.82`; footer `x 0.05–0.95, y 0.83–0.92`. Keep `y 0.28–0.93` empty.

**Post 1080 x 1350:** characters left `x 0.00–0.17, y 0.02–0.24`, right `x 0.83–1.00, y 0.02–0.24`; wordmark
`x 0.30–0.70, y 0.03–0.19`; headline `y 0.22–0.27`; title `y 0.28–0.36`; panel `x 0.04–0.96, y 0.36–0.74`; score
line `y 0.75–0.85`; footer `y 0.865–0.975`. Keep `y 0.21–0.98` empty.

Style line for every prompt (paste first): *Anime-inspired cel-shaded fighting game key art, neon synthwave palette:
deep violet-black #080012, electric purple #a855f7, gold #fde047 rim light, crisp line art, high detail, same
character design as the Training Mode poster (reference image attached).* Attach
`public/social/training_mode_share_story_1.webp` as the character reference.

1. *(done)* **Character, thumbs-up (left)** — PNG, transparent background, 1024 x 1400 (portrait):
   > [style line] Waist-up portrait of the same young Black male fighter from the reference: short twisted hair with
   > a fade, glowing violet eyes, confident grin, purple sleeveless hoodie with a gold "TM" mark, black-and-gold wrist
   > wraps, giving a big thumbs-up toward the viewer with his right hand, body turned slightly to the right (toward
   > the centre of a poster). Clean cut-out on a fully transparent background, no scenery, no text, no frame, soft
   > violet rim light on the left edge, gold rim light on the right. Full head and hand inside the frame with 4%
   > margin.
2. *(done)* **Character, fist (right)** — PNG, transparent, 1024 x 1400:
   > [style line] Waist-up portrait of the same young Black female fighter from the reference: long high ponytail
   > with loose strands, glowing violet eyes, focused look, purple sports crop top with a gold stripe, black MMA
   > glove, throwing a straight punch toward the viewer with her right fist, body turned slightly to the left (toward
   > the centre of a poster). Clean cut-out on a fully transparent background, no scenery, no text, no frame,
   > violet rim light on the right edge, gold on the left. Full head and fist inside the frame with 4% margin.
3. *(done)* **Background, story, Fight (blue accent)** — 1080 x 1920 (9:16), no characters:
   > [style line] Vertical poster background, no characters and no text. A night city skyline in deep violet and
   > blue silhouettes only along the top 26% of the image, fading to near-black below. Thin neon rounded-rectangle
   > frame in electric blue #3D7BFF inset 2% from every edge. Below y 28% the image is plain very dark violet
   > #080012 with a faint square grid (72 px cells, 7% opacity purple) and a soft magenta glow at the bottom centre;
   > nothing else there: no panels, no UI, no icons, no text, no numbers, no QR code. Leave the top-left and
   > top-right corners (x 0–22% and 78–100%, y 6–27%) as dark city so cut-out characters can sit there, and the top
   > centre (x 25–75%, y 7–19%) dark for a logo.
4. *(done)* **Background, story, Fit (violet accent)** — as 3 with the frame in violet #9D6CFF and a violet top glow.
5. *(done)* **Background, post, Fight** — 1080 x 1350 (4:5):
   > [style line] Square-ish 4:5 poster background, no characters and no text. Night city skyline silhouettes only in
   > the top 20%, fading to near-black. Thin neon rounded frame in electric blue #3D7BFF inset 2%. Below y 21% plain
   > very dark violet #080012 with a faint square grid and a soft magenta glow at the bottom centre; no panels, no UI,
   > no icons, no text, no numbers, no QR. Top corners (x 0–17% and 83–100%, y 2–24%) dark for cut-out characters, top
   > centre (x 30–70%, y 3–19%) dark for a logo.
6. *(done)* **Background, post, Fit** — as 5 with violet #9D6CFF.

The wordmark is the existing `public/static/logo-title-full.webp` (or the poster's flame wordmark cut out once from
the reference: prompt 7 if wanted):

7. **Wordmark cut-out (optional)** — PNG, transparent, 1200 x 500:
   > Recreate exactly the "TRAINING MODE" flame wordmark from the reference image (gold brush-stroke TRAINING over
   > violet MODE, gold TM emblem above, five small gold stars), on a fully transparent background, nothing else.

After generating: check the transparent edges (no halo), place them at the boxes above, and re-measure the bounds
in `SharePoster.jsx M` (the measures the canvas uses) before switching the art.
