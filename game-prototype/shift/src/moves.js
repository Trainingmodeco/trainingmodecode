// Every strike in the game, as data. 60 ticks = 1 second. Distances are world pixels.
// hits: when each hit lands (t = tick in the move, len = how long it stays live).
// cells: [frame in the strip, ticks shown, other strip if not the move's own].
// The hero leads with his LEFT hand and LEFT foot (the far side, facing right). Jab and hook use that hand.
// tall: how much higher or lower the other fighter can be and still get hit (default 100).
// y: where the spark shows, above the attacker's own feet.
// air: only while jumping. leap: a ground strike that leaves the floor. dive: turns the jump into a fast drop.
// lag: ticks to recover after landing. needsWind: not while out of stamina.
// A new strike = a new entry here plus its strip. Strip files: assets/<fighter>_<strip>_<frames>f.webp
export const STRIPS = { jab: 3, 'lead-hook': 3, roundhouse: 6, block: 3, step: 6, 'dash-forward': 3, 'dash-back': 3,
  cross: 3, uppercut: 3, teep: 2, 'spinning-back-kick': 3, jump: 3, air: 4, superman: 2, 'dive-kick': 1 };
export const CELL = { w: 620, h: 390, x: 250, y: 382 }; // one cell, and the point between the feet that never moves
export const MOVES = {
  jab: {
    strip: 'jab', cost: 5, meter: 9,
    hits: [{ t: 6, len: 3, dmg: 5, reach: 188, stun: 16, guard: 7, push: 5 }],
    cells: [[0, 2], [1, 4], [2, 6], [1, 3], [0, 3]], chain: ['jab', 'cross', 'hook', 'uppercut', 'kick', 'teep', 'rush'],
  },
  hook: { // short range: it steps in, so it still connects behind a jab
    strip: 'lead-hook', cost: 10, meter: 12, step: { from: 1, to: 9, v: 6 },
    hits: [{ t: 9, len: 3, dmg: 9, reach: 160, stun: 25, guard: 15, push: 6, heavy: true }],
    cells: [[0, 2], [1, 7], [2, 9], [1, 4], [0, 4]], chain: ['uppercut', 'kick', 'spin', 'rush'],
  },
  kick: { // rear-leg roundhouse: longest reach, slowest, and it needs stamina
    strip: 'roundhouse', cost: 18, meter: 16, needsWind: true,
    hits: [{ t: 12, len: 4, dmg: 15, reach: 228, stun: 26, guard: 27, push: 14, heavy: true }],
    cells: [[1, 6], [2, 6], [3, 10], [4, 7], [5, 5]], chain: ['spin', 'rush'],
  },
  cross: { // the back hand
    strip: 'cross', cost: 9, meter: 12,
    hits: [{ t: 8, len: 3, dmg: 9, reach: 205, stun: 22, guard: 13, push: 8, heavy: true }],
    cells: [[0, 5], [1, 3], [2, 8], [1, 4], [0, 4, 'jab']], chain: ['hook', 'uppercut', 'kick', 'rush'],
  },
  uppercut: { // rear hand, close range, catches jumpers
    strip: 'uppercut', cost: 13, meter: 14, step: { from: 1, to: 8, v: 5 },
    hits: [{ t: 9, len: 6, dmg: 13, reach: 155, tall: 200, y: 225, stun: 28, guard: 18, push: 5, heavy: true }],
    cells: [[0, 6], [1, 3], [2, 11], [1, 4], [0, 4, 'jab']], chain: ['kick', 'rush'],
  },
  teep: { // front-leg push kick: little damage, makes room
    strip: 'teep', cost: 10, meter: 10,
    hits: [{ t: 9, len: 4, dmg: 7, reach: 235, stun: 17, guard: 14, push: 21 }],
    cells: [[0, 9], [1, 9], [0, 6], [0, 4, 'jab']], chain: ['rush'],
  },
  spin: { // spinning back kick: slow, big, knocks down
    strip: 'spinning-back-kick', cost: 20, meter: 18, needsWind: true, step: { from: 3, to: 14, v: 10 }, // wins back the ground of the back step
    hits: [{ t: 15, len: 4, dmg: 18, reach: 228, stun: 30, guard: 34, push: 17, heavy: true, down: true }],
    cells: [[0, 8], [1, 7], [2, 12], [1, 6], [0, 7], [0, 3, 'jab']], chain: [],
  },
  superman: {
    strip: 'superman', cost: 16, meter: 16, leap: { t: 6, vy: 9, v: 8 }, lag: 13,
    hits: [{ t: 13, len: 12, dmg: 14, reach: 195, tall: 150, y: 190, stun: 26, guard: 22, push: 13, heavy: true, down: true }],
    cells: [[0, 6, 'jump'], [0, 7], [1, 40]], chain: [],
  },
  dive: { // hops up, then drops in foot first
    strip: 'dive-kick', cost: 14, meter: 13, leap: { t: 4, vy: 13, v: 3 }, dive: { t: 14, v: 11, vy: -10 }, lag: 11,
    hits: [{ t: 15, len: 14, dmg: 11, reach: 165, tall: 120, y: 80, stun: 25, guard: 16, push: 8, heavy: true }],
    cells: [[0, 4, 'jump'], [1, 10, 'jump'], [0, 40]], chain: [],
  },
  airDive: {
    strip: 'dive-kick', cost: 12, meter: 13, air: true, dive: { t: 3, v: 11, vy: -11 }, lag: 11,
    hits: [{ t: 4, len: 30, dmg: 11, reach: 165, tall: 120, y: 80, stun: 25, guard: 16, push: 8, heavy: true }],
    cells: [[1, 3, 'jump'], [0, 60]], chain: [],
  },
  airJab: {
    strip: 'air', cost: 4, meter: 8, air: true,
    hits: [{ t: 3, len: 24, dmg: 5, reach: 175, tall: 80, y: 200, stun: 18, guard: 7, push: 4 }],
    cells: [[2, 3, 'jump'], [0, 26], [2, 40, 'jump']], chain: [],
  },
  airCross: {
    strip: 'air', cost: 8, meter: 11, air: true,
    hits: [{ t: 5, len: 20, dmg: 9, reach: 180, tall: 125, y: 135, stun: 24, guard: 13, push: 7, heavy: true }],
    cells: [[2, 5, 'jump'], [1, 22], [2, 40, 'jump']], chain: [],
  },
  airKick: {
    strip: 'air', cost: 11, meter: 13, air: true,
    hits: [{ t: 6, len: 20, dmg: 12, reach: 210, tall: 125, y: 140, stun: 26, guard: 17, push: 9, heavy: true }],
    cells: [[1, 6, 'jump'], [2, 22], [2, 40, 'jump']], chain: [],
  },
  airKnee: {
    strip: 'air', cost: 10, meter: 12, air: true,
    hits: [{ t: 4, len: 22, dmg: 11, reach: 150, tall: 95, y: 175, stun: 26, guard: 16, push: 8, heavy: true }],
    cells: [[1, 4, 'jump'], [3, 24], [2, 40, 'jump']], chain: [],
  },
  rush: { // the opponent's super, side view: jab, jab, hook, jab, roundhouse. The player's super is POV below
    strip: 'jab', cost: 0, meter: 0, spend: 100, flash: 26, step: { from: 6, to: 40, v: 4.2 }, armor: 12,
    hits: [12, 19, 26, 33, 42].map((t, i) => ({ t, len: 3, dmg: i === 4 ? 12 : 5, reach: i === 4 ? 228 : 200, stun: 26, guard: 8, push: i === 4 ? 16 : 1.5, heavy: i === 4, down: i === 4 })),
    cells: [[0, 8], [1, 4], [2, 4], [1, 3], [2, 4], [1, 3, 'lead-hook'], [2, 4, 'lead-hook'], [1, 3], [2, 4], [2, 5, 'roundhouse'], [3, 13, 'roundhouse'], [4, 7, 'roundhouse'], [5, 5, 'roundhouse']], chain: [],
  },
};
export const KICKS = new Set(['kick', 'teep', 'spin', 'dive', 'airDive', 'airKick', 'airKnee']); // blocked and parried with the knee up
// The super in first person. at: tick the strike lands, len: ticks it lasts. A new press can take over 4 ticks after it lands.
// react: how the opponent takes it (cells of the front view: 1 head to the left of the screen, 2 to the right, 3 chin up, 4 body, 5 dazed).
export const POV = {
  jab: { at: 5, len: 13, react: 2 }, cross: { at: 7, len: 17, react: 1 }, hook: { at: 8, len: 19, react: 2 }, uppercut: { at: 9, len: 21, react: 3 },
  kick: { at: 11, len: 25, react: 1 }, teep: { at: 9, len: 22, react: 4 }, spin: { at: 20, len: 36, react: 4 }, superman: { at: 15, len: 31, react: 5 }, dive: { at: 15, len: 30, react: 4 },
  airJab: { at: 13, len: 27, react: 2 }, airCross: { at: 14, len: 28, react: 1 }, airKick: { at: 15, len: 30, react: 5 },
};
export const SUPER = { charge: 62, time: 240, call: 34, slow: .25, hold: 58, rate: .1, finish: 14 }; // time: about four seconds of free strikes. call: when the next strike becomes the burning one
export const lengthOf = m => m.cells.reduce((n, c) => n + c[1], 0);
export const cellAt = (m, t) => { for (const [cell, n, strip = m.strip] of m.cells) { if (t < n) return { strip, cell }; t -= n; } return { strip: m.strip, cell: 0 }; };

// Buttons -> strikes. Directions are relative to the way the fighter faces. One table for controller, touch and keys.
export const BUTTONS = { sq: '□', x: '✕', o: '○', tri: '△' };
export const LABELS = { jab: 'JAB', cross: 'CROSS', hook: 'LEAD HOOK', uppercut: 'REAR UPPERCUT', kick: 'ROUNDHOUSE', teep: 'FRONT TEEP', spin: 'SPINNING BACK KICK', superman: 'SUPERMAN PUNCH', dive: 'DIVE KICK',
  airDive: 'DIVE KICK', airJab: 'AIR JAB', airCross: 'AIR CROSS', airKick: 'FLYING KICK', airKnee: 'FLYING KNEE', rush: 'SUPER' };
export const COMMANDS = {
  stand: { sq: 'jab', x: 'cross', o: 'kick', tri: 'rush' },
  forward: { sq: 'hook', x: 'uppercut', o: 'teep' },
  downForward: { x: 'superman', o: 'dive' },
  afterBackStep: { o: 'spin' }, // back, back, then the button
  air: { sq: 'airJab', x: 'airCross', o: 'airKick', tri: 'airKnee' },
  airDown: { o: 'airDive' },
};
