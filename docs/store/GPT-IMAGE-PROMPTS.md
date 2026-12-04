# Prompts for GPT Image 2 (ChatGPT): finish the replacement art in the approved look (2026-12-04)

Use with ChatGPT's image generation (GPT Image 2). Attach both reference images in the first message:

- `docs/store/art-refs/ref-1-approved-characters.jpg`: the four original designs made earlier (top left One Hundred, top right The Destroyer, bottom left Flow State, bottom right Shoto).
  The app itself keeps the OLD One Hundred, Destroyer, Flow State and Shoto art; these are only a look reference. GPT must not redraw, change or copy them.
- `docs/store/art-refs/ref-2-silhouette-poster-style.jpg`: the approved silhouette-poster style (One Hundred, Destroyer, Flow State, Shoto, the speed runner and the gravity squat).

## 1. First message (paste this, with the two images attached)

```
I am attaching two reference images for my fitness app's arcade.
Image 1 shows four finished designs made earlier for this app: One Hundred (top left), The Destroyer (top right), Flow State (bottom left), Shoto (bottom right).
Do not redraw, change, copy or mirror those four characters. They are only my reference for the look.
Image 2 shows the approved silhouette-poster style.

Look to match: painterly semi-realistic illustrated game key art, near-black violet background, glowing neon purple energy, polished metallic gold
highlights, thin gold circuit-line frame around the edges, high contrast, dramatic rim lighting.

For every scene I send next: one image per message, portrait 2:3 (1024 x 1536), PNG. A dark silhouette figure (shape and rim light only, no face detail)
in the style of Image 2, with the thin gold circuit-line frame like Image 2. No text, no letters, no numbers, no logos, no watermark.
The character must be an original anonymous athlete who does not resemble any existing character from games, anime, comics or film,
and does not resemble the four reference characters either.
Avoid: spiky hair, headbands, red gloves, capes, bat shapes, spider shapes or webs, eye masks, giant black swords, tiaras, stars, shield-and-bracer outfits.

Reply "ready" and wait for the first scene.
```

## 2. Scenes (send one at a time; save each result under the file name shown)

| # | Save as (under `public/static/series/posters/`) | App campaign | Scene to paste |
|---|---|---|---|
| 1 | `the-wall-crawler.png` | Web Climber | `Scene: a hooded free-runner in a mid-air rooftop leap between two glass towers of a violet-lit night city, wrapped hands, glowing violet eyes, diagonal lines of light tracing the jump, drifting chalk dust. No spider, no web, no mask.` |
| 2 | `the-dragon.png` | Dragon | `Scene: a martial artist in a low flowing water stance, short plain hair, bare head, a long ribbon of violet water curling around the body and forming a serpent-like dragon head of light above, gold eyes, a moonlit lake below. No headband, no beard, no energy-blast pose.` |
| 3 | `warrior-queen.png` | Warrior Queen | (skip: the owner keeps the old Warrior Queen) |
| 4 | `grappler-protocol.png` | The Grappler | `Scene: a stocky wrestler in a low stance with open hands about to shoot for a takedown, mat lines glowing violet underfoot, gold chalk dust, a blurred second silhouette behind as the opponent.` |
| 5 | `hero-hunter.png` | Martial Monster | `Scene: a hulking athlete mid-evolution, shoulders and arms growing ridged plates of purple energy like armour, cracked evolution rings expanding around, glowing eyes. Not any recognisable creature.` |
| 6 | `the-contender.png` | The Contender | `Scene: a boxer in guard under a spotlight cone, violet ring ropes drawn as glowing lines, a bell spark at the top, a spray of sweat.` |
| 7 | `demon-back.png` | Demon's Heir | `Scene: a muscular athlete seen from behind, wide back, arms flared out, a crown of horn-shaped violet smoke behind the head, a pull-up bar overhead, gold chalk dust.` |
| 8 | `night-vigilante.png` | The Vigilante | `Scene: a hooded cloaked figure standing on a gothic rooftop seen from behind under a huge violet moon, drifting violet embers. No ears, no emblem.` |

Not on the list on purpose: One Hundred, The Destroyer, Flow State, Shoto and Warrior Queen stay as the owner has them (their old designs). Scenes 1 and 2 are the ones most likely to need replacing; 4 to 8 can stay
if the current silhouette is judged fine (the Claude chat that installs them can look first).

## 2b. Demon's Heir: go back to the old banner with new lettering (only if the owner picks the old look)

Attach `docs/store/art-refs/old-demon-back-banner.png` (the old banner, lettering DEMON BACK PROTOCOL) and send:

```
Edit the attached image. Keep the artwork exactly as it is: the same muscular back, the two glowing faces, the purple lightning, the colours and the composition,
in the same position and scale. Change ONLY the gold title lettering on the right: replace it with the words DEMON'S and HEIR on two lines (DEMON'S above HEIR),
in the same bold metallic-gold block lettering style, beveled with glossy highlights, same position, size and glow. Remove every other word or letter.
Do not add any other text, logos or watermarks. Keep the wide shape (about 2.3 to 1).
```

The same art then also serves as `static/series/demon-back` (760x332). The in-app poster (`posters/demon-back`) and the website card are the old demon-faces art already.

## 3. After the images come back

Hand the PNGs (named as above) to the Claude chat. It installs each with `node scripts/art-install.mjs <file.png> static/series/posters/<name>` (crops to the old size, keeps png and webp),
reuses the same image for the matching website card (`--root website`, `assets/arcade/sagas/<card>`, see `docs/store/ART-NEXT-CHAT.md`), runs `npm run lock:assets`, `npm run check:assets`,
photographs the Training Arcade at 360, 390 and 430 wide, and ships by PR only when the owner says so.
