// The end screen's cheer (components/training-mode/data/coachCheer.js, said by
// shared/useEndScreenCheer.js): every line of the pool, each one recording in both voices.
export default async () => {
  const { CHEER_LINES } = await import('../../components/training-mode/data/coachCheer.js');
  return [{ feature: 'End screens', name: 'the coach\'s cheer on a finished workout', lines: CHEER_LINES }];
};
