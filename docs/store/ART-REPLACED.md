# Replacement art (2026-12-04, updated the same day)

Why: the first banners, series images and concept posters had franchise names baked into the picture (ULTRA EGO STYLE, ONE PUNCH REGIMENT, ULTRA INSTINCT, DARK KNIGHT PROTOCOL,
DEMON BACK PROTOCOL) or showed recognisable characters. App stores reject that, and it is not ours to ship.

How: GPT Image 2 (`gpt_image_2_6`, high quality) through Higgsfield, original characters, the same near-black violet, neon purple and polished gold look. Files keep their names, sizes and
formats, so no code changed; `assets.lock.json` was refreshed with `npm run lock:assets`. Each banner's title matches the campaign's display name.

| File (under `public/`) | Size | Now shows |
|---|---|---|
| `banners/arcade/one-punch-regiment` (.webp .png) | 800x350 | the OLD artwork, lettering only changed: ONE PUNCH REGIMENT -> ONE HUNDRED (kept by the owner's choice) |
| `banners/arcade/vigilante-protocol` | 800x350 | THE VIGILANTE, a hooded figure on a gothic rooftop under a violet moon |
| `banners/arcade/demon-back-protocol` | 800x350 | DEMON'S HEIR, an athlete seen from behind, horns of purple smoke |
| `banners/arcade/destroyer-protocol` | 800x350 | the OLD artwork, lettering only changed: ULTRA EGO STYLE -> THE DESTROYER |
| `banners/arcade/ultra-instinct-banner` | 800x450 | the OLD artwork, lettering only changed: ULTRA INSTINCT -> FLOW STATE |
| `static/series/{one-punch,ultra-instinct}` | 760x332, 760x428 | the OLD artwork with the lettering fixed (ONE HUNDRED, FLOW STATE) |
| `static/series/{dark-knight,demon-back}` | 760x332 | THE VIGILANTE, DEMON'S HEIR (new art, same as the banners) |
| `static/series/posters/blue-blur` | 768x1152 | a sprinter in speed rings (the Speed campaign) |
| `static/series/posters/hyperbolic-gravity` | 768x1152 | an athlete squatting under a gravity beam and floating plates |
| `static/series/posters/dark-knight` | 407x760 | THE VIGILANTE |
| `static/series/posters/struggler-protocol` | 768x1152 | a lone warrior dragging an iron slab-sword |

## Kept on purpose: the old One Hundred, The Destroyer, Flow State, Shoto and Warrior Queen designs (owner's decision, 2026-12-04)

Restored from git: the four concept sets One Hundred, Shoto, The Destroyer and Warrior Queen (poster, card, wide), and the One Punch, Ultra Instinct, Ultra Ego and Shoto posters in `static/series/posters/`.
Flow State's concept set was never replaced. The Warrior Queen look-alike (gold ring, shield and bracers) is kept too, so this round's new Warrior Queen set stays in git history only. On the four banners and two series images that had franchise words baked in, only the lettering was edited (GPT Image 2 edit, artwork unchanged).
**Risk, said once:** those old designs still look like Saitama, Vegeta, Goku (Ultra Instinct) and Ryu / Ken / Akuma. An app-store reviewer or the rights holders can still object to them; removing the
baked-in franchise words only removes the most obvious part. My original versions of these sets stay in git history (commit `df9b7063`) and in Higgsfield (job ids in `docs/store/ART-NEXT-CHAT.md`),
so they can be swapped in any time: `git checkout df9b7063 -- public/static/concepts/one-hundred` (and the same for the others).

## Wide announcement images for the five gated campaigns (2026-12-04)

`public/static/series/wide/<campaign id>.webp`, 1200x802 (the size of a concept's `art.wide`), one per gated campaign. Nothing in the app reads them yet: the Home banner and the Fit tab only take the wide image of a
concept drop, so they are stored for the day a campaign is announced (wire them then). Layout they were drawn for: the Home banner is a short strip with the title on the left under a dark fade, the picture cropped
`cover` at 60% / 30%, so the subject sits in the right 55% with its head about a third of the way down and the left 40% is dark space.

| File | Look |
|---|---|
| `struggler-protocol.webp` | the lone slab-sword warrior walking under a violet moon (matches the new Struggler poster) |
| `vigilante-protocol.webp` | the hooded cloaked figure on a gothic parapet, skyline and violet moon (matches the Vigilante banner and Dark Knight poster; made at medium quality, the last credit) |
| `demon-back-protocol.webp` | the muscular athlete from behind on a pull-up bar, horns of violet smoke (matches the Demon's Heir banner) |
| `blue-blur-protocol.webp` | the ponytailed sprinter in speed rings (Speed Demon, matches its new poster) |
| `flow-state-protocol.webp` | a copy of the Flow State concept's own wide image (the old design the owner kept): it already had one, so nothing new was drawn |

Not replaced yet: see `docs/store/LAUNCH-ROADMAP.md`, Tier 1 item 3 ("Still open").
The owner listens and looks before this ships: it goes to `app` only by PR with green CI.
