// Surprise Rush bursts (components/training-mode/data/surpriseRushLines.js): every call of
// every discipline's pool, said as written. Each is one sentence, recorded as one take.
export default async () => {
  const { SURPRISE_RUSH_LINES } = await import('../../components/training-mode/data/surpriseRushLines.js');
  return Object.entries(SURPRISE_RUSH_LINES).map(([discipline, lines]) => ({
    feature: 'Surprise Rush', name: `${discipline} burst calls`, lines,
  }));
};
