import Head from 'expo-router/head';
import { useLocalSearchParams } from 'expo-router';
import ShareLooks from '@/components/training-mode/share-looks/ShareLooks';

// The share card concept (STAGE CLEAR, one card per feature, the SCORE BOARD card), as looks only
// (sample data, not wired into the app, nothing shared or sent). Hidden: not linked from the app's
// menus, not indexed. ?s=<state> draws one state full screen; no state lists them.
export default function ShareLooksRoute() {
  const { s, raw } = useLocalSearchParams<{ s?: string; raw?: string }>();
  return (
    <>
      <Head>
        <title>Share looks · Training Mode</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <ShareLooks s={typeof s === 'string' ? s : undefined} raw={raw === '1'} />
    </>
  );
}
