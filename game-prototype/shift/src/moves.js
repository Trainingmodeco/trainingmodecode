// Every strike in the game, as data. 60 ticks = 1 second. Distances are world pixels.
// hits: when each hit lands (t = tick in the move, len = how long it stays live).
// cells: [frame in the strip, ticks shown]. A new strike = a new entry here plus its strip.
export const MOVES = {
  jab: {
    strip: 'jab', cost: 5, meter: 9,
    hits: [{ t: 6, len: 3, dmg: 5, reach: 188, stun: 16, guard: 7, push: 5 }],
    cells: [[1, 3], [2, 3], [3, 5], [4, 4], [5, 3]], chain: ['jab', 'power', 'rush'],
  },
  power: { // the same lead hand with a full step behind it
    strip: 'jab', cost: 17, meter: 15, step: { from: 5, to: 15, v: 6 },
    hits: [{ t: 15, len: 4, dmg: 13, reach: 192, stun: 24, guard: 26, push: 13, heavy: true }],
    cells: [[0, 5], [1, 7], [2, 3], [3, 12], [4, 7], [5, 5]], chain: ['rush'],
  },
  rush: { // super: costs the whole meter
    strip: 'jab', cost: 0, meter: 0, spend: 100, flash: 26, step: { from: 6, to: 40, v: 4.2 }, armor: 12,
    hits: [12, 19, 26, 33, 42].map((t, i) => ({ t, len: 3, dmg: i === 4 ? 12 : 5, reach: 200, stun: 26, guard: 8, push: i === 4 ? 16 : 1.5, heavy: i === 4, down: i === 4 })),
    cells: [[0, 6], [1, 4], [2, 2], [3, 4], [1, 3], [3, 4], [1, 3], [3, 4], [1, 3], [3, 4], [1, 5], [3, 12], [4, 7], [5, 5]], chain: [],
  },
};
export const lengthOf = m => m.cells.reduce((n, c) => n + c[1], 0);
export const cellAt = (m, t) => { for (const [cell, n] of m.cells) { if (t < n) return cell; t -= n; } return 0; };
