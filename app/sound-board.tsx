import Head from 'expo-router/head';
import SoundBoard from '@/components/training-mode/sound/SoundBoard';

// The UI sound board (docs/sound/SOUND-BOARD.md): real controls (tabs, keys, select, a pop-up and
// its X, a back arrow) each with a drop-down to choose its sound. Concept only: no real screen
// plays these yet. Hidden: not linked from the app's menus, not indexed.
export default function SoundBoardRoute() {
  return (
    <>
      <Head>
        <title>Sound board · Training Mode</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <SoundBoard />
    </>
  );
}
