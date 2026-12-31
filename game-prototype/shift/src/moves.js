// Every strike in the game, as data. 60 ticks = 1 second. Distances are world pixels.
// hits: when each hit lands (t = tick in the move, len = how long it stays live).
// cells: [frame in the strip, ticks shown, other strip if not the move's own].
// The hero leads with his LEFT hand and LEFT foot (the far side, facing right). Jab and hook use that hand.
// A new strike = a new entry here plus its strip. Strip files: assets/<fighter>_<strip>_<frames>f.webp
export const STRIPS = { jab: 3, 'lead-hook': 3, roundhouse: 6, block: 3, step: 6, 'dash-forward': 3, 'dash-back': 3 };
export const CELL = { w: 620, h: 390, x: 250, y: 382 }; // one cell, and the point between the feet that never moves
export const MOVES = {
  jab: {
    strip: 'jab', cost: 5, meter: 9,
    hits: [{ t: 6, len: 3, dmg: 5, reach: 188, stun: 16, guard: 7, push: 5 }],
    cells: [[0, 2], [1, 4], [2, 6], [1, 3], [0, 3]], chain: ['jab', 'hook', 'kick', 'rush'],
  },
  hook: { // short range: it steps in, so it still connects behind a jab
    strip: 'lead-hook', cost: 10, meter: 12, step: { from: 1, to: 9, v: 6 },
    hits: [{ t: 9, len: 3, dmg: 9, reach: 160, stun: 25, guard: 15, push: 6, heavy: true }],
    cells: [[0, 2], [1, 7], [2, 9], [1, 4], [0, 4]], chain: ['kick', 'rush'],
  },
  kick: { // rear-leg roundhouse: longest reach, slowest, and it needs stamina
    strip: 'roundhouse', cost: 18, meter: 16,
    hits: [{ t: 12, len: 4, dmg: 15, reach: 228, stun: 26, guard: 27, push: 14, heavy: true }],
    cells: [[1, 6], [2, 6], [3, 10], [4, 7], [5, 5]], chain: ['rush'],
  },
  rush: { // super: costs the whole meter. Jab, jab, hook, jab, roundhouse
    strip: 'jab', cost: 0, meter: 0, spend: 100, flash: 26, step: { from: 6, to: 40, v: 4.2 }, armor: 12,
    hits: [12, 19, 26, 33, 42].map((t, i) => ({ t, len: 3, dmg: i === 4 ? 12 : 5, reach: i === 4 ? 228 : 200, stun: 26, guard: 8, push: i === 4 ? 16 : 1.5, heavy: i === 4, down: i === 4 })),
    cells: [[0, 8], [1, 4], [2, 4], [1, 3], [2, 4], [1, 3, 'lead-hook'], [2, 4, 'lead-hook'], [1, 3], [2, 4], [2, 5, 'roundhouse'], [3, 13, 'roundhouse'], [4, 7, 'roundhouse'], [5, 5, 'roundhouse']], chain: [],
  },
};
export const lengthOf = m => m.cells.reduce((n, c) => n + c[1], 0);
export const cellAt = (m, t) => { for (const [cell, n, strip = m.strip] of m.cells) { if (t < n) return { strip, cell }; t -= n; } return { strip: m.strip, cell: 0 }; };
