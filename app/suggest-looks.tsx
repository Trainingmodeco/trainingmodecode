import Head from 'expo-router/head';
import { useLocalSearchParams } from 'expo-router';
import SuggestLooks from '@/components/training-mode/suggest-looks/SuggestLooks';

// The after-workout suggestion concept (docs/retention/SUGGESTION-CONCEPT.md), as looks only: sample
// sessions through the real rule module (data/suggestions), nothing wired into a session, nothing
// started or saved. Hidden: not linked from the app's menus, not indexed. ?s=<look>-<sample> draws
// one state full screen; no state lists them.
export default function SuggestLooksRoute() {
  const { s } = useLocalSearchParams<{ s?: string }>();
  return (
    <>
      <Head>
        <title>Suggestion looks · Training Mode</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <SuggestLooks s={typeof s === 'string' ? s : undefined} />
    </>
  );
}
