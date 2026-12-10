// The boot glitch on the splash (the owner, 2026-12-10: "most of the B design
// with a bit of A", design D on the boot-glitch canvas): the pure part, the
// cue sheet and when it plays. The overlay that draws it is
// shared/BootGlitch.jsx.
//
// It plays over the splash while the app loads, like a game console booting:
// a CRT line, a white panel that opens the screen, a brief Training Arcade
// mosaic (the tap effect's purple/yellow tint, 13 px then 7 px blocks, with its
// scanlines: data/tapFxSettings.json `arcade`, pictures made ahead of time by
// scripts/boot-glitch/make-mosaic.mjs), then the real splash with two torn
// slices of the wordmark, a bright band sweeping down and the RGB-split jolt.
//
// There is no "tap to enter" (the owner, 2026-12-10): when the boot ends the
// splash holds HOLD_MS, then goes in, to Home or the welcome pages (App
// goAfterSplash). With no boot (reduced motion, a quick re-open) it goes in at once.
//
// Rules (the owner's): never slows the app. It is an overlay with no pointer
// events, so the splash under it is live: a tap during it skips it and enters
// at once. It ends by END_MS (1.2 s) whatever happens. Transforms and opacity
// only. Reduced motion: no boot, the still splash. A quick re-open (it played
// a few minutes ago and the splash art is already in memory) skips it, and so
// does a second splash in the same page load.

export const END_MS = 1200;
// After the glitch the finished splash holds this long before the app goes in
// (the owner, 2026-12-10: "a bit too fast for the eye to register after the
// glitch effect, hold for about 2 seconds"). Only when the boot played: no
// boot (reduced motion, a quick re-open) goes straight in. A tap skips it.
export const HOLD_MS = 2000;

// The cue sheet in ms from mount, as the canvas's design D.
export const CUES = {
  line: [0, 140],        // a white line opens across the middle (scaleX)
  panel: [140, 300],     // it opens into a white panel (scaleY)
  black: [0, 300],       // the screen is black until the panel is full
  flash: [300, 400],     // the panel fades: the Arcade's flash
  mosaic13: [300, 430],  // the Arcade mosaic, 13 px blocks
  mosaic7: [430, 600],   // 7 px blocks, then a hard cut to the real splash
  scan: [300, 600],      // the Arcade's scanlines over the mosaic
  band: [560, 1060],     // a bright band sweeps down the screen
  tearA: [620, 860],     // the upper slice of the wordmark jumps sideways
  tearB: [660, 820],     // the lower slice
  jolt: [1060, 1180],    // the wordmark's RGB split, the splash's own glitch
};

// The mosaic pictures are the splash at 390 x 844 (make-mosaic.mjs), where
// the wordmark's middle is at markY. The splash's spacing stretches with the
// screen's height, so on another phone the picture is scaled to the width and
// moved to put its wordmark on the real one (read once, at mount). Above and
// below it, its own edge colour.
export const MOSAIC = { w: 390, h: 844, markY: 472.7, edge: '#3f0b6b' };
export function mosaicPlacement(screenW, markCenterY, m = MOSAIC) {
  const scale = screenW > 0 ? screenW / m.w : 1;
  const ty = Number.isFinite(markCenterY) ? markCenterY - m.markY * scale : 0;
  return { width: m.w * scale, height: m.h * scale, ty };
}

// While the slices are torn, the real wordmark has holes where they were
// (a clip-path, set once), so the text is never doubled. Each slice is
// [top, bottom] as a share of the wordmark's height.
export const TEARS = { a: [0.18, 0.38], b: [0.64, 0.86] };
export const tearHoles = (t = TEARS) => {
  const band = ([y0, y1]) => `0% ${y0 * 100}%, 100% ${y0 * 100}%, 100% ${y1 * 100}%, 0% ${y1 * 100}%, 0% ${y0 * 100}%`;
  // Even-odd: the outer box, then each band (each path returns to 0% 0%).
  return `polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, ${band(t.a)}, 0% 0%, ${band(t.b)}, 0% 0%)`;
};
export const tearClip = ([y0, y1]) => `inset(${y0 * 100}% 0 ${(1 - y1) * 100}% 0)`;

// Within this long of the last boot, a re-open goes straight in (the app and
// its art are already on the phone: the service worker holds them).
export const QUICK_REOPEN_MS = 10 * 60 * 1000;
export const LAST_KEY = 'tm_boot_glitch_at';
// Set by the test scripts so a screen check never waits on it; nothing in the
// app writes it.
export const OFF_KEY = 'tm_boot_glitch_off';

// Should the boot play? Every input is passed in, so it is testable.
export function shouldBoot({ reduced = false, off = false, seenThisPage = false, now = 0, lastAt = null } = {}) {
  if (reduced || off || seenThisPage) return false;
  const last = Number(lastAt);
  if (Number.isFinite(last) && last > 0 && now - last >= 0 && now - last < QUICK_REOPEN_MS) return false;
  return true;
}

// The keyframe percentage of t ms on the END_MS clock.
export const pct = (ms) => `${+((ms / END_MS) * 100).toFixed(3)}%`;
