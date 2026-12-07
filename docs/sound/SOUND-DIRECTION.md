# Sound direction (owner's reference, 2026-12-05)

The owner, about how Training Mode should sound "for the most part" (reference only, not a build order): the way the
menu buttons, tab switches and selects sound in **Streets of Rage 2 and 3** and **Metal Gear Solid 2**. Street
Fighter's menu sounds are a welcome secondary reference.

We make **original** synthesised sounds in that spirit. Never use, sample or imitate a recognisable piece of any game's
audio (see "Avoid"), and never say in the app, the store listing or a doc that a sound "is" a game's sound.

## What the research established, and what it did not

Five Sonnet researchers (one per game) plus a critic, from web-search snippets only (the pages could not be opened).

- **Established (hardware):** Street Fighter II's character-select cursor is a YM2151 FM instrument, while its voices
  and most effects are 4-bit ADPCM samples at about 7.6 kHz, so they are dull, grainy and band-limited under about
  3.8 kHz. The Mega Drive makes sound with a YM2612 FM chip, an SN76489 PSG and a PCM sample channel. The PS2 plays
  recorded samples, not a tone generator.
- **Not established:** the actual pitch, length and envelope of any menu, cursor, select or tab sound in any of the five
  games. Nearly every such figure came back as "general knowledge, unverified" (low confidence).
- So the numbers below are **design targets** derived from those hardware limits and from genre convention. They are
  not measurements of any game. A real calibration needs someone to listen (see "Calibration").

## The character they share

1. **Dry.** Mono, centred, no reverb, no echo, no stereo width. The end is a hard cut or a very short decay.
2. **Instant attack, no sustain.** 0.5 to 3 ms, then an exponential (or stair-stepped) fall: "a click with a pitch".
3. **A narrow band around 1 to 4 kHz.** That is all the chips allowed cheaply, and it suits a phone speaker.
4. **Non-melodic and consistent.** One fixed pitch for a cursor or tab, a small two-step rise (a fourth or fifth) for a
   confirm, a falling shape for back or close.
5. **Quiet and repeatable.** The tick is the smallest sound, the select bigger, the page-open the longest and most
   expressive. Players hear the tick thousands of times.

## Three voices: every sound gets options in each

| Voice | Leans on | Character |
|---|---|---|
| **arcade** | Streets of Rage 2/3, Street Fighter 2 samples | Thin, bright, slightly metallic FM or pulse blip, stair-stepped decay, light lo-fi (7 to 8 bit, 16 kHz or more) |
| **punch** | Streets of Rage drum samples, Street Fighter 3 | A 3 to 5 ms noise click over a short body at 600 to 1300 Hz: tactile, a little like a glove tap |
| **clean** | Metal Gear Solid 2, Street Fighter 2's FM cursor | Near-sine pip with a faint noise tick, no lo-fi: the quietest, sits best under the coach's voice |

Lo-fi only in the arcade voice. Never bit-crush the whole set.

## Numeric targets (T-40 = ms from the first audible sample to the last moment the 2 ms RMS is within 40 dB of its peak)

| | **Tab / cursor tick** | **Button / card select** | **Page or pop-up open** (the "sparkle") |
|---|---|---|---|
| Fires | every tap, maybe 5 to 10 a second | about once a second | rarely |
| T-40 | 25 to 70 ms (clean 25-45, arcade 35-70, punch 30-60); audible at most 100 ms | 90 to 260 ms (clean 90-140, arcade 130-240, punch 140-260); at most 300 | 100 to 280 ms (clean 100-170, arcade 150-260, punch 160-280); at most 350 |
| Pitch / contour | one fixed pitch, at most a 1 to 2 semitone chirp in the first 8 ms; clean 2.0 to 2.8 kHz; arcade 1.3 to 2.4 kHz; punch noise click centred 2.5 to 4 kHz over a 800 to 1300 Hz body | a two-step rise: note 1 at 0.8 to 1.6 kHz for 30 to 60 ms, note 2 at ratio 1.33 to 1.5; or one note gliding up 3 to 5 semitones in 20 to 40 ms | a rising sweep (600 to 1000 Hz up to 2.2 to 3.6 kHz in 60 to 110 ms) or a 3-note up arpeggio, plus 2 to 4 short glints at 3 to 6.5 kHz, 14 to 22 dB down; never a harp gliss |
| Centroid | 2.0 to 4.5 kHz | 1.2 to 3.4 kHz | 2.4 to 4.8 kHz (brightest of the three) |
| Energy above 9 kHz | at least 30 dB down | at least 35 dB down | at least 30 dB down |
| Energy low | nothing below 350 Hz | nothing below about 200 Hz | nothing below about 400 Hz (a swoosh start excepted) |
| Attack | 0.5 to 2 ms linear, never 0 ms | 0.5 to 3 ms, plus an 8 to 15 ms click 20 to 26 dB down | 3 to 12 ms (reads as an opening, not a tap) |
| Peak | -16 to -12 dBFS | -12 to -8 dBFS | -14 to -10 dBFS |
| Playback | monophonic, 40 ms debounce, +/-1.5% pitch jitter, trigger on pointer-down | no jitter (it is an identity sound), monophonic, 150 ms debounce | no jitter beyond 1%, monophonic, skip or duck if a coach clip starts at the same moment |

The three must be told apart by **contour**, not only loudness: tick flat, select two-step rise, open sweep with glints.
A hard exact-zero end on all three (nothing above -60 dBFS after the nominal length). Short WAV or Web Audio, not MP3
(encoder padding adds 20 to 50 ms and pre-echo to a 40 ms sound).

## Avoid

- Anything recognisable: no sampled game audio, no codec-ring pattern (six chirps in two groups), no 1UP arpeggio, no coin
  ding, no voice sting, no game names in code, ids, docs or the store listing. Google Play review and trademark risk.
- Toy sounds: cartoon glides over an octave in under 50 ms, glockenspiel or music-box tones, major-triad jingles on every
  tap, bubbly pure-sine pings above 3 kHz with no body, a rising pitch ladder per tap.
- Long tails, reverb, echo, stereo width, sustained notes, slow fades.
- Piercing 3 to 5 kHz at tap rate; a sub-300 Hz thump (phone speakers drop it: get punch from the transient and a 250 to
  1300 Hz body).
- Lo-fi that sounds broken: more than 8-bit crush across the whole set, quantising a tail to 6 bits or less.
- Identical repeats with no variation (tick only); clicks and pops (0 ms attack, DC offset, cut tails).
- A UI sound landing on top of a starting coach clip at full level. No UI voice stings: the voice rule in CLAUDE.md would
  need recorded clips in both voices for each.

## Defaults for the critic's open questions (change them if the owner says otherwise)

- Listening: a phone speaker first, earbuds second.
- Coach: a UI sound is skipped or ducked when a coach clip starts (decide when it is wired into the app).
- One default set for now; a choosable set (arcade / punch / clean), a UI-sound mute and a haptic tick are later ideas.
- Close or back sound: the open reversed, 80 to 150 ms, 3 dB quieter. Not built yet.

## Calibration

If the owner records a few seconds of those menus (from their own copy or an emulator, kept private and never shipped),
a script can measure the real length, pitch and brightness and replace the guessed figures above. One word also settles
the biggest open question: is the Streets of Rage select a bright "ding" (FM), a crunchy "thud or crack" (sample), or a
plain beep?
