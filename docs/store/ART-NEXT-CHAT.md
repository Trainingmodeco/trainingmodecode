# Art hand-off: finish the replacement art and keep the new look (2026-12-04)

> **Status 2026-12-04 (later):** the owner decided no more new images are needed: they like the current ones, and the only thing that had to change was a name on a picture (DEMON BACK -> DEMON'S HEIR, done by compositing). Keep this file only as a reference if that changes.

## Paste this into the new chat

> Read CLAUDE.md, then docs/store/ART-NEXT-CHAT.md, and do the job it describes.
> Short version: the owner keeps the OLD One Hundred, The Destroyer, Flow State and Shoto designs (only their banner lettering was fixed). Do not touch those four. My original versions of them are alternates, usable as a look reference only.
> Replace the rest of the franchise-like art (list B and C in the file) in the same purple-and-gold look, with the owner's Higgsfield GPT Image 2.
> Start from branch `claude/fight-mode-improvements-se9gas` (it has the new art; use `app` instead once the "Names and art" PR has merged).
> Cheapest model that does each job (Sonnet to judge images, scripts for the rest), stop at 20 credits left, show me a contact sheet before anything ships, and do not open a PR until I say so.

## The four kept designs, and my original alternates (look reference only, not installed)

The app keeps the OLD art for these four (restored from git; see `docs/store/ART-REPLACED.md`). The rows below are my original alternates, made with `gpt_image_2_6`, quality high, 1k. Pass a job id as a reference to keep a character:
`medias: [{ value: '<job id>', role: 'image_references' }]` (if a job id no longer resolves, upload the file from `public/` with `media_upload`).

| Design | What it is | Job ids (Higgsfield) |
|---|---|---|
| **One Hundred** | Athlete, short dark hair, sleeveless dark teal top with gold trim, wrapped fists, gold shockwave ring. Not bald, no cape. | banner `de10b0a7-0e1c-4249-ad4b-bc829cbe63eb`, poster `56286823-df18-4e4a-81cd-cd6fa410a141`, wide `4b960512-d843-443e-ba4b-04b11922511c`, silhouette `c7faaf2a-5b14-4960-8651-5f558063bd78` |
| **The Destroyer** | Hulking bruiser, short cropped dark hair, bare muscular torso, heavy dark armoured gauntlets, cracked ground, violet and magenta energy. No spiky hair. | banner `72ff3a49-a9ba-4ab9-9262-c05207551ce3`, poster `28da50e7-ecdb-45fd-934b-ad39999f7dc4`, wide `974c9448-ba9e-4afc-b821-c2acac91894d`, silhouette `c22c606a-3a70-4ada-af4d-92071d72542f` |
| **Flow State** | Martial artist, dark training clothes, short dark hair, ghosted motion echoes, ribbons of violet light and gold sparks. | banner 21:9 `d8ada2f9-6a4a-490d-bdeb-ddcd41d8a804`, banner 16:9 `b87b9c8e-2fbe-418f-8bad-f1be65cacfbd`, silhouette `d79c8fb2-c278-4874-a901-82d7f1ec8c5d` |
| **Shoto** | Martial artist, dark navy uniform with gold trim, black belt, barefoot, short hair, kata stance, cyan and violet wind. The tall card is three original fighters. No headband, no red gloves, no white gi. | poster `3d69994e-dc9d-4e86-a4db-8ea81779f9ce`, wide `aa4a4260-6647-4dc0-88be-89665401fa8c`, tall card `5f1a70a0-9558-441b-a3eb-3c6334c445ec`, silhouette `0c3de735-452f-4abf-9d71-7f1c977d20e9` |

Also done and installed (do not redo): the five arcade banners, the four series banners, and the Blue Blur (speed `95d050f8-dbb1-4ee7-b8d8-26781213571d`), Hyperbolic Gravity
(`96b5ab55-b389-47c4-995b-0eadf4619652`), Dark Knight, Struggler (`de6975bf-210c-4f18-b80f-ed17929e153e`), One Punch, Ultra Instinct and Ultra Ego posters, (the new Warrior Queen set was not installed: the owner keeps the old one).
`docs/store/ART-REPLACED.md` lists every file.

**Style anchor (reuse word for word):** "Illustrated video-game key art, near-black violet background, glowing neon purple energy, polished metallic gold highlights, high contrast, dramatic rim lighting.
Original anonymous character, not any existing character, no words." Silhouette posters add "A dark silhouette of ..." and "thin gold circuit-line frame edges"; banners put the title in
"huge bold italic metallic-gold block lettering, beveled with glossy highlights" on the right half and say "reading exactly: ... Only this text, spelled exactly".
Every new character must read as clearly different from the four finals (hair, build, outfit colour), and must not copy a known character: no spiky hair, headband, bat or spider emblem, oversized black sword, wonder-style bracers and tiara.

## B. In-app silhouette posters still to judge (768x1152, `public/static/series/posters/`, png and webp)

Look at each at full size. **Replace it if** it shows a known look (spiky hair, a headband, a spider or web suit, a giant sword, a bat shape, a star, a shield and bracers) **or** a franchise word.
**Keep it** if it is an abstract silhouette. Say which and why in one line each.

| File | Campaign (in `TrainingArcade.jsx` POSTER_MAP) | First guess |
|---|---|---|
| `the-wall-crawler` | Web Climber | likely replace (hooded figure, web background) |
| `the-dragon` | Dragon | likely replace (headband figure with a dragon) |
| `grappler-protocol` | The Grappler | probably keep |
| `hero-hunter` | Martial Monster | probably keep |
| `the-contender` | The Contender | probably keep |
| `demon-back` | Demon's Heir | probably keep (abstract muscular back) |
| `night-vigilante` | The Vigilante (webp only) | probably keep |
| `warrior-queen` | Warrior Queen concept (webp only) | keep: the owner keeps the old Warrior Queen |

## C. The marketing website's saga cards (`website/assets/arcade/sagas/`, webp, 13 cards x 2 sizes: `name.webp` 560x840 and `name-sm.webp` 380x570)

They are the old silhouettes inside a thick gold frame with a "TRAINING ARCADE" badge, and several are spiky-haired look-alikes (destroyer, flow-state, speed-demon, gravity-chamber, struggler).
`website/index.html` and `website/features.html` use them.

Recommended: **reuse the app posters** (new and kept) resized into the two card sizes, so the site and the app match and nothing is generated twice:

| Website card | App poster |
|---|---|
| `one-hundred` | keep as is (old design) |
| `destroyer` | keep as is (old design) |
| `flow-state` | keep as is (old design) |
| `speed-demon` | `blue-blur` (new) |
| `gravity-chamber` | `hyperbolic-gravity` (new) |
| `struggler` | `struggler-protocol` (new) |
| `vigilante` | `night-vigilante` |
| `demons-son` | `demon-back` (rename the files to `demons-heir`, change the two html references) |
| `grappler` | `grappler-protocol` |
| `martial-monster` | `hero-hunter` |
| `contender` | `the-contender` |
| `web-climber` | `the-wall-crawler` (or its replacement) |
| `dragon` | `the-dragon` (or its replacement) |

Use `node scripts/art-install.mjs <image.png> assets/arcade/sagas/<name> --root website` (it crops to the old size and keeps webp as webp). Photograph the site's saga strip before and after.
Also read the website text for old names ("Demon's Son", "Speed Demon" is fine, "The Struggler", "The Gravity Chamber", "The Dragon") and fix the display text. Do not rename any app id.

## Rules from CLAUDE.md that bite here

- Display text only, never ids. A spoken name needs coach clips in both voices (`npm run voice:coverage -- --strict`, `npm run -s test:spoken`); art needs none.
- Everything fits 360, 390 and 430 wide: photograph the Training Arcade and the website at those widths.
- Cheapest model per step: Sonnet to judge images, plain scripts for resizing, no agent panel. Never run past the plan's usage; stop and say so if a limit stops a call.
- Credits: the Higgsfield balance was about 65 on 2026-12-04; a high-quality 1k image costs about 1.25. Ask `estimate_image_cost` first; stop at 20 left.
- Ship only by a PR into `app` with green CI (about an hour). Leave the remote `button-looks` branch alone. Do not touch the live database. Keep the owner's email out of any request.

## Steps

1. Read `docs/store/ART-REPLACED.md` and look at the four finals so the new art matches. 2. Judge list B, write the verdict table, generate only what needs replacing (batch of at most 8, `gpt_image_2_6`, 2:3, quality high, 1k, a finals job id as a style reference is optional).
3. Contact sheet, then install with `scripts/art-install.mjs`. 4. Do list C. 5. `npm run lock:assets`, `npm run check:assets`, `npm run build:web`, photos at three widths, send them to the owner.
6. Update `docs/store/ART-REPLACED.md` and the "Still open" lines of `docs/store/LAUNCH-ROADMAP.md`. 7. Commit; open the PR only when the owner says.
