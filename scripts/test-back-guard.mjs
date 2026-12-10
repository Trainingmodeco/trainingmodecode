#!/usr/bin/env node
// Android back in a session (owner, 2026-12-09: "End session?" prompt) and one screen's crash staying on that
// screen (owner: "per screen, yes"). The back guard runs on a fake window and history; the wiring is checked in the source.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'components', 'training-mode');
let pass = 0; let fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error('FAIL', m); } };
const tick = () => new Promise((r) => setTimeout(r, 5));

// A history that behaves like the browser's: entries, a current index, popstate after back().
const listeners = [];
const entries = [{ state: null }];
let idx = 0;
globalThis.window = {
  addEventListener: (t, f) => { if (t === 'popstate') listeners.push(f); },
  removeEventListener: () => {},
  history: {
    pushState: (state) => { entries.length = idx + 1; entries.push({ state }); idx += 1; },
    back: () => { if (idx > 0) { idx -= 1; setTimeout(() => listeners.forEach((f) => f({})), 0); } },
    get state() { return entries[idx].state; },
  },
};
const { armBackGuard, backGuardCount } = await import('../components/training-mode/hooks/useBackGuard.js');

let opened = 0;
const a = { current: () => { opened++; } };
const off = armBackGuard(a);
ok(entries.length === 2 && window.history.state?.tmBackGuard, 'a player holds one history entry');
window.history.back(); await tick();
ok(opened === 1, 'back opens the End session prompt');
ok(window.history.state?.tmBackGuard && idx === 1, 'the guard entry is put back, so the next back asks again');
window.history.back(); await tick();
ok(opened === 2 && idx === 1, 'a second back reaches the prompt again (it closes it)');

// A hand-over from one player to the next keeps the one entry and sends back to the new player.
let second = 0;
const b = { current: () => { second++; } };
const off2 = armBackGuard(b);
off(); await tick();
ok(entries.length === 2 && idx === 1, 'a hand-over does not stack entries');
window.history.back(); await tick();
ok(second === 1 && opened === 2, 'back goes to the player on screen');

off2(); await tick(); await tick();
ok(idx === 0 && backGuardCount() === 0, 'the last player to leave removes the entry');
window.history.back(); await tick();
ok(second === 1 && idx === 0, 'with no player, back is the browser\'s own');

// The wiring.
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
for (const f of ['FightFocusTimer.jsx', 'ComboCoachActive.jsx', 'CombatConditioningActive.jsx', 'QuickMissionActive.jsx', 'QuickMissionSolo.jsx', 'CampFitRunner.jsx', 'CampFitSetRunner.jsx', 'FitBuilderGuidedPlayer.jsx', 'ArcadeCardioPlayer.jsx', 'ArcadeCadenceRepPlayer.jsx', 'ArcadeBenchmarkPlayer.jsx']) {
  ok(/useBackGuard\(/.test(read(f)), `${f} asks "End session?" on back`);
}
ok(/useBackGuard\(onClose\)/.test(read('shared/LoopHowTo.jsx')), 'the loop how-to panel takes Back first (it closes before a player\'s End prompt opens)');
const router = read('ScreenRouter.jsx');
ok(/<ScreenBoundary name=\{screenName\}/.test(router), 'every screen in the tab bar sits in its own error boundary');
ok(/<ScreenBoundary name=\{name\} onHome=\{props\.actions\?\.goHome\}>/.test(router), 'the router as a whole is inside one too');
const bnd = read('shared/ScreenBoundary.jsx');
ok(/componentDidUpdate\(prev\)[\s\S]*prev\.name !== this\.props\.name/.test(bnd), 'the error card clears when the screen changes');
ok(/STALE_BUNDLE\.test\(error\?\.message \|\| ''\)\) throw error/.test(bnd), 'a stale bundle goes to the root boundary, which reloads');
ok(/TRY AGAIN/.test(bnd) && /HOME/.test(bnd) && /role="alert"/.test(bnd), 'the card has TRY AGAIN and HOME');
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
