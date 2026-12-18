// After-workout suggestion card, free picks (components/training-mode/data/suggestions.js, SAY): every spoken line
// the card can say, recorded 2026-12-18 in both voices (docs/retention/SUGGESTION-CONCEPT.md, section 7). The card is
// text only today (no code speaks it): this keeps the lines from drifting away from the bank until it is wired.
// The Pro lines (allProSpokenLines) are not in here: they are not recorded yet.
export default async () => {
  const { allSpokenLines } = await import('../../components/training-mode/data/suggestions.js');
  return [{ feature: 'After-workout card', name: 'free picks', lines: allSpokenLines() }];
};
