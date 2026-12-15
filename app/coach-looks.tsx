import Head from 'expo-router/head';
import { useLocalSearchParams } from 'expo-router';
import CoachLooks from '@/components/training-mode/coach-looks/CoachLooks';

// The Fight Rounds coach box, as looks only (sample data, not wired into the
// app, nothing spoken, nothing saved). Hidden: not linked from the app's menus,
// not indexed. ?s=<state> draws one state full screen; no state lists them.
export default function CoachLooksRoute() {
  const { s } = useLocalSearchParams<{ s?: string }>();
  return (
    <>
      <Head>
        <title>Coach looks · Training Mode</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <CoachLooks s={typeof s === 'string' ? s : undefined} />
    </>
  );
}
