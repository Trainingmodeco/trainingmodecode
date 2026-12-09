import { createContext } from 'react';

// A running player tells an open loop how-to (shared/LoopHowTo.jsx) what to keep live while it is open (owner, 2026-12-09:
// "keep the workout running"). The how-to opens over the top of the screen, down to the player's controls, so the timer
// ring is covered: it shows this strip in its place, the same clock, ticking.
//
//   <LoopHowToHost.Provider value={{ strip: { label: 'WORK', value: '0:32', right: 'ROUND 2/4' } }}>
//
// The controls (PAUSE, SKIP...) carry data-howto-keep="bottom": the how-to ends above them, so they stay in reach.
// Outside a player there is no host: the how-to sits in the middle of the screen, above the tab bar.
export const LoopHowToHost = createContext(null);
