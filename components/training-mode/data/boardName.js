// The arcade name on the world board's end-of-session screen (retention/ui/
// ArcadeBoard): five letter boxes, like a cabinet's ENTER YOUR NAME. Pure, so
// the tests read the same rule the screen uses.
//
//   A to Z and 0 to 9 only, upper case, at most 5; at least 3 to save. The
//   server takes more (up to 12, spaces, dots, dashes, underscores: its own
//   check in the score board migration), so every box name passes its shape
//   and is still checked by its name filter (reserved, blocked, taken).

export const BOX_COUNT = 5;
export const BOX_MIN = 3;
export const BOX_HINT = '3 TO 5 LETTERS OR NUMBERS';

// What the boxes hold for any text typed or handed in.
export const boxName = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, BOX_COUNT);

// Whether OK may save it.
export const boxNameOk = (s) => typeof s === 'string' && new RegExp(`^[A-Z0-9]{${BOX_MIN},${BOX_COUNT}}$`).test(s);

// The boxes' first fill from the profile's name: cut to five; under three
// letters or numbers they start empty (and OK waits for the athlete).
export function startBoxName(profileName) {
  const n = boxName(profileName);
  return n.length >= BOX_MIN ? n : '';
}
