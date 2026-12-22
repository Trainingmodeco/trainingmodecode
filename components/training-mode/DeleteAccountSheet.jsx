import { useState } from 'react';
import BottomSheet from './shared/BottomSheet';
import { C } from './Styles';
import { deleteMyAccount } from './data/accountDeletion';
import { getCachedEntitlement, hasProEntitlement, proShown } from './data/entitlements';
import { STRIPE_PORTAL_URL } from './data/stripe';
import { openExternalUrl } from './data/links';

// "Delete my account" sheet (Profile > account card). Apple and Google both require that an athlete who can
// create an account can also delete it from inside the app. The server side is netlify/functions/delete-account.js.
//
//   onClose     the athlete backed out (nothing was deleted)
//   onDeleted   the server has deleted the account (called at once, before the
//               "Account deleted" sheet, so a killed app still leaves nothing):
//               the caller erases the account's progress from this phone
//   onFinished  the athlete closed that sheet: the caller signs out and reloads to a clean first run
const RED = '#ef4444';

const body = { font: "500 13px/1.45 'Rajdhani',sans-serif", color: C.text, margin: 0 };
const btn = (bg, fg, border) => ({
  flex: 1, minHeight: 46, borderRadius: 11, border: `1px solid ${border}`, background: bg, color: fg,
  font: "800 11px 'Orbitron',sans-serif", letterSpacing: '0.06em', cursor: 'pointer', padding: '0 10px',
});

export default function DeleteAccountSheet({ onClose, onDeleted, onFinished }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // { code, message }
  const [done, setDone] = useState(false);
  const ent = getCachedEntitlement();
  const founder = !!ent && ent.plan === 'founder';

  const run = async () => {
    setBusy(true); setError(null);
    const r = await deleteMyAccount();
    setBusy(false);
    if (r.ok) {
      try { onDeleted?.(); } catch { /* never hide the result */ }
      setDone(true);
    } else setError(r);
  };

  if (done) {
    return (
      <BottomSheet title="Account deleted" accent={C.gold} onClose={onFinished}
        footer={<button onClick={onFinished} style={{ ...btn('rgba(253,224,71,0.1)', C.gold, 'rgba(253,224,71,0.5)'), width: '100%' }}>DONE</button>}>
        <p style={body}>Your account and the data we kept for it are deleted. Your training history is erased from this phone too.</p>
        <p style={{ ...body, color: C.muted }}>The app starts fresh.</p>
      </BottomSheet>
    );
  }

  const billingHelp = error && error.code === 'active_subscription';
  return (
    <BottomSheet title="Delete account" accent={RED} onClose={busy ? undefined : onClose}
      footer={(
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={onClose} disabled={busy} style={btn('rgba(168,85,247,0.1)', C.text, 'rgba(168,85,247,0.4)')}>KEEP ACCOUNT</button>
          {!billingHelp && (
            <button onClick={run} disabled={busy} aria-busy={busy} style={{ ...btn('rgba(239,68,68,0.16)', '#fecaca', 'rgba(239,68,68,0.6)'), opacity: busy ? 0.6 : 1 }}>
              {busy ? 'DELETING…' : 'DELETE'}
            </button>
          )}
        </div>
      )}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <p style={body}>This permanently deletes your Training Mode account and everything we keep for it: your cloud backup,{proShown() || hasProEntitlement() ? ' your Pro record,' : ''} the ghosts you shared and your world score board entries. It cannot be undone.</p>
        <p style={{ ...body, color: C.muted }}>Your training history on this phone is erased too: XP, sessions, runs and settings. The app starts fresh.</p>
        {founder && <p style={{ ...body, color: C.gold }}>You are a Founder member. Your lifetime access ends with the account.</p>}
        {error && (
          <div role="alert" style={{ ...body, color: '#fecaca', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 10, padding: '9px 11px' }}>
            {error.message}
            {error.detail ? <div style={{ marginTop: 4, color: C.faint || C.muted, font: "500 11px 'Chakra Petch',sans-serif", letterSpacing: '0.04em' }}>Server said: {error.detail}</div> : null}
          </div>
        )}
        {billingHelp && STRIPE_PORTAL_URL && (
          <button onClick={() => openExternalUrl(STRIPE_PORTAL_URL)} style={{ ...btn('rgba(253,224,71,0.08)', C.gold, 'rgba(253,224,71,0.5)'), flex: 'none', width: '100%' }}>MANAGE BILLING</button>
        )}
      </div>
    </BottomSheet>
  );
}
