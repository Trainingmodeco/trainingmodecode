import Head from 'expo-router/head';
import GateLooks from '@/components/training-mode/gate-looks/GateLooks';

// The "elevator door" gate transition concept (docs/retention/GATE-TRANSITION-CONCEPT.md), as a look
// only: a stand-in hub plays it into stand-in screens; nothing in the real app's navigation uses it.
// Hidden: not linked from the app's menus, not indexed.
export default function GateLooksRoute() {
  return (
    <>
      <Head>
        <title>Gate transition · Training Mode</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <GateLooks />
    </>
  );
}
