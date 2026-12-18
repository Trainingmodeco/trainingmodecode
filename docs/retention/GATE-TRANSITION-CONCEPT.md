# Gate transition concept ("elevator door")

The owner's idea (2026-12-17, hand-drawn storyboard of 9 panels): entering a big area should feel like a
stage gate in a fighting or Mega Man game. Two thin gold lines drop through the middle, glow while the
screen dims, the Training Mode logo lights up between them, the lines split like elevator doors (the logo
splits with them) onto a hazy warm white, then a TV-style flash and the next screen.

**Status: concept only.** `components/training-mode/transitions/GateTransition.jsx` (`GateTransition`,
`useGate`) and the hidden page `/gate-looks` (noindex, not linked). Nothing in the real navigation plays it.

## Timeline (default 1.1 s)

| ms | step | what moves |
| --- | --- | --- |
| 0-250 | drop | two 2 px gold lines, 10 px apart, fall from the top to full height (ease-in) |
| 250-450 | glow + dim | a 20 px gold glow fades in round each line; the screen dims to 74 % black |
| 450-600 | logo | the logo mark (`/static/logo-mark`, the splash's), 54 % of the screen width up to 220 px, scales 0.86 to 1 and lights up |
| 600-850 | split | the lines slide to just past the screen edges; each logo half rides with its line; the light opens between them (warm dim white by default, or the white look) (90 % opaque, then 100 % at 850) |
| 850-950 | haze | the dim white covers the whole screen, fully opaque; **the navigation runs at 880 ms**, unseen under it |
| 950-1065 | spark | the white folds to a thin horizontal TV line (950-1010), the line pinches to a point (1010-1060) and a small white four-point star (56 px, 22 % opacity at most) shows for 55 ms, barely visible; the new screen is already there |

Every step is a fraction of the duration, so the 0.8 s and 1.4 s presets on `/gate-looks` scale it whole.
Transform and opacity only (WAAPI, no library), one fixed layer with `contain: strict`.

**Reduced motion** (`prefers-reduced-motion`, or `reduced: true`): a 200 ms dim and back, navigation at 100 ms.

**Never traps the user:** input is held only while the layer is up (measured 1.17-1.19 s at 1.1 s in
headless Chromium; 0.25 s reduced). It removes itself at the duration and again at duration + 300 ms
whatever happens; a navigation that throws is swallowed; a browser with no WAAPI navigates at once; a
second tap while it plays is ignored.

## Where it plays (and where not)

Only on entering a big area, at most **once per area per session** (the default in `useGate`: pass `{ area }` to `gate()`; an area already entered goes straight in; `oncePerArea: false` or `always: true` turns that off, `resetGateSession()` forgets them). On `/gate-looks` a seen area shows NO GATE, and NEW SESSION resets:

- Hub to Fight Mode or Fit Mode
- Hub to Training Camp, and starting a camp campaign
- Hub to Training Arcade, and starting an arcade campaign (series)

Not on: tabs of the bottom bar, BACK (the gate is for going in, not out), sheets and dialogs, the same
area a second time in a session, starting a single workout inside an area, deep links and the boot (the
splash already does that job). An area entered again in the same session goes straight in.

## Wiring it for real

1. Render `gateNode` from `useGate()` once at the app root (`App.jsx`) and hand `gate` down by context.
2. At the area entries above, `gate(() => setView('fight'), { area: 'fight' })` (or `router.push`) in place of the
   direct call (the hook already keeps the per-session list), behind a simplify-style switch to turn it off.
3. Settings: a "Gate animation" switch under Sound & motion; reduced motion already respected.
4. Sounds (when the owner has picked them; none made here): a short thud or low whoosh on the drop (0 ms,
   lands at 250), a rising shimmer on the logo (450), the "open" sound on the split (600-850), a soft
   CRT click or spark ting on the fold (950-1010). Under the UI sounds' own volume and mute.

Size of the job: about half a day (provider, five entry points, the session flag, the switch, the
sound hooks), plus a pass of the no-scroll and tap audits, which ignore a layer that is gone.

## Cost

- Bundle: about 12 KB of source, roughly 4 KB minified and under 2 KB gzipped. The logo `.webp` (8 KB)
  already ships with the splash; `useGate` warms it on mount.
- Runtime: 9 WAAPI animations on composited properties (transform, opacity); no layout or paint per
  frame except the first. The capture renders cleanly at 60 fps steps. Not measured on a real mid phone.

## Risks

- **Google Play review:** none. A decorative in-app transition; no policy touches it.
- **Flash safety** (WCAG 2.x 2.3.1, three flashes or below the threshold): the gate is **one** flash
  (one rise and one fall of more than 10 % relative luminance) per play, so at most 0.9 flashes a
  second; two gates cannot run within a second of each other. Measured from the 60 fps frames at
  394x716 (`scripts/gate-looks-capture.mjs`): mean relative luminance of the screen 0.014 at its
  darkest (dimmed hub), **0.44 at the peak** (850-950 ms, none of the screen above 0.8); the rise
  is gradual (0.06 at 600 ms, 0.26 at 700, 0.37 at 800, 0.44 at 850), the fall takes 100 ms
  (0.24 at 1000, 0.02 at 1050). The light is a dim warm white (#E2DAC6 at the centre to #8E8470 at
  the edges), opaque at the cover so the swap is hidden; no saturated red. The spark is a 56 px white
  point at 22 % opacity for 55 ms. (The first cut peaked at 0.74 with a brighter gold-white.)
- **White light (second look, `light: 'white'`, LIGHT: WHITE on `/gate-looks`):** a clean white haze,
  #FFFFFF at the centre to #CCCCCC at 45 % and #7C7C7C at the edges, no warm tint; lines and logo stay
  gold, opaque at the cover. Peak mean relative luminance **0.50** (6 % of the screen above 0.8),
  same single rise (0.06 at 600 ms, 0.29 at 700, 0.43 at 800, 0.50 at 850) and fall (0.28 at 1000,
  0.03 at 1050): one flash per play. A first try with lighter edges (#D6D6D6 / #8A8A8A) peaked at
  0.56, so the edges were softened rather than the hold shortened; the timing is unchanged. Users who ask for reduced motion never see the white.
- **Frequency fatigue:** a 1.1 s gate on every entry would get old; hence once per area per session.

## Checking it

    npm run -s build:web
    node scripts/gate-looks-capture.mjs <out-dir> [--sizes 394x716,360x640,390x844] [--d 1100]

It writes a 12-frame filmstrip per size (frames at 0, 120, 250, 350, 450, 525, 600, 725, 850, 950,
1030, 1100 ms), a 60 fps MP4 at the first size, the light per frame, and fails on a gate that stays up,
a next screen that is missing, input held past the duration + 400 ms, or a page that scrolls.
