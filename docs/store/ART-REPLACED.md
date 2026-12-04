# Replacement art (2026-12-04)

Why: the first banners, series images and concept posters had franchise names baked into the picture (ULTRA EGO STYLE, ONE PUNCH REGIMENT, ULTRA INSTINCT, DARK KNIGHT PROTOCOL,
DEMON BACK PROTOCOL) or showed recognisable characters. App stores reject that, and it is not ours to ship.

How: GPT Image 2 (`gpt_image_2_6`, high quality) through Higgsfield, original characters, the same near-black violet, neon purple and polished gold look. Files keep their names, sizes and
formats, so no code changed; `assets.lock.json` was refreshed with `npm run lock:assets`. Each banner's title matches the campaign's display name.

| File (under `public/`) | Size | Now shows |
|---|---|---|
| `banners/arcade/one-punch-regiment` (.webp .png) | 800x350 | ONE HUNDRED, an athlete with a wrapped fist in a gold shockwave ring |
| `banners/arcade/vigilante-protocol` | 800x350 | THE VIGILANTE, a hooded figure on a gothic rooftop under a violet moon |
| `banners/arcade/demon-back-protocol` | 800x350 | DEMON'S HEIR, an athlete seen from behind, horns of purple smoke |
| `banners/arcade/destroyer-protocol` | 800x350 | THE DESTROYER, a bruiser smashing the ground |
| `banners/arcade/ultra-instinct-banner` | 800x450 | FLOW STATE, a martial artist with ghosted motion echoes |
| `static/series/{one-punch,dark-knight,demon-back,ultra-instinct}` | 760x332 (ultra-instinct 760x428) | the same four titles as above |
| `static/series/posters/blue-blur` | 768x1152 | a sprinter in speed rings (the Speed campaign) |
| `static/series/posters/hyperbolic-gravity` | 768x1152 | an athlete squatting under a gravity beam and floating plates |
| `static/series/posters/dark-knight` | 407x760 | THE VIGILANTE |
| `static/series/posters/one-punch` | 768x1152 | a fist and shockwave rings (One Hundred) |
| `static/series/posters/ultra-instinct` | 768x1152 | a slipping, countering fighter (Flow State) |
| `static/series/posters/ultra-ego` | 768x1152 | a gauntlet bruiser (The Destroyer) |
| `static/series/posters/shoto` | 768x1152 | a kata stance in cyan and violet wind |
| `static/series/posters/struggler-protocol` | 768x1152 | a lone warrior dragging an iron slab-sword |
| `static/concepts/one-hundred/{poster,card,wide}` | 760x1140, 1200x802 | a teal-and-gold athlete mid punch |
| `static/concepts/shoto/{poster,card,wide}` | 760x1018, 400x1640, 1200x802 | a navy-and-gold martial artist; the card is three original fighters in a tall strip |
| `static/concepts/ultra-ego/{poster,card,wide}` | 900x1350, 1200x800 | The Destroyer in armoured gauntlets |
| `static/concepts/warrior-queen/{poster,card,wide}` | 760x1140, 1200x675 | a braided athlete in gold wraps on a sunset cliff |

Not replaced yet: see `docs/store/LAUNCH-ROADMAP.md`, Tier 1 item 3 ("Still open").
The owner listens and looks before this ships: it goes to `app` only by PR with green CI.
