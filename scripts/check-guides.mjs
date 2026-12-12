// Every step of every guide — the intro tour and each screen's "?" guide —
// must land on something that exists: a routed screen (tour steps) and a
// data-guide anchor. A missing anchor stalls the guide ~6s then skips the
// step, and neither tsc nor lint can see it.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, routedScreens, guideAnchors } from './lib/guideAnchors.mjs';

const screens = routedScreens();
const anchors = guideAnchors();

const { SCREEN_GUIDES, FIRST_TIPS } = await import(pathToFileURL(path.join(ROOT, 'shared/screenGuides.js')).href);

let bad = 0, steps = 0;
for (const [key, list] of Object.entries(SCREEN_GUIDES)) {
  list.forEach((s, i) => {
    steps++;
    const missScreen = s.screen && !screens.has(s.screen);
    const missAnchor = s.target && !anchors.has(s.target);
    if (missScreen || missAnchor) {
      bad++;
      console.log(`BROKEN  ${key}[${i}] "${s.title}"${missScreen ? `  screen=${s.screen}?` : ''}${missAnchor ? `  target=${s.target}?` : ''}`);
    }
  });
}
// The first-visit tips (simplify.onboarding) are keyed by the screen they show on.
for (const k of Object.keys(FIRST_TIPS)) {
  steps++;
  if (!screens.has(k)) { bad++; console.log(`BROKEN  FIRST_TIPS.${k}  screen=${k}?`); }
}
console.log(`${Object.keys(SCREEN_GUIDES).length} guides, ${steps} steps — ${bad ? `${bad} BROKEN` : 'every screen and anchor resolves'}`);
process.exit(bad ? 1 : 0);
