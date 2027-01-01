import { useState, useEffect } from 'react';
import { Share2, X, QrCode, Copy } from 'lucide-react';
import { C } from './Styles';
import { buildShareText, copyShareText } from './data/shareUtils';
import SafeImage from './SafeImage';
import QRCode from './shared/QRCode';
import { SHARE_URL } from './data/links';
import ShareCardSheet from './ShareCardSheet';
import { loadStats, getStreak, getLevel } from './data/userStats';
import { getCurrentTier, tierImage } from './data/tiers';
import { loadProfile } from './data/userProfile';
import { retentionOn } from './data/retentionFlags';
import { weekStreakCount } from './data/weekStreakStore';

export default function SharePromptModal({ shareData, delayMs = 2500, placement = 'fixed' }) {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  // The week streak switch (retention feature 1): the card's streak is the
  // week streak (WEEK STREAK), from the end screen or read here.
  const [weeksOn] = useState(() => retentionOn('weeks'));

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), delayMs);
    return () => clearTimeout(timer);
  }, [delayMs]);

  if (!visible || dismissed || (shareData?.xpEarned ?? 0) === 0) return null;

  // 'row' (the fight end screens, one screen with every switch on): the inline card as one row,
  // SHARE YOUR WIN on its button, COPY, QR and the close beside it.
  const isRow = placement === 'row';
  const isInline = placement === 'inline' || isRow;

  // LT-4 — everything the rendered card needs, read at share time so it always
  // reflects the stats the athlete just earned.
  const buildCardData = () => {
    const stats = loadStats();
    const tier = getCurrentTier(stats);
    const sex = String(loadProfile()?.sex || 'male').toLowerCase() === 'female' ? 'female' : 'male';
    return {
      eyebrow: shareData?.eyebrow || 'MISSION COMPLETE',
      title: shareData?.workoutName || null,
      subtitle: [shareData?.mode, shareData?.style, shareData?.difficulty].filter(Boolean).join(' · '),
      xp: shareData?.xpEarned ?? 0,
      level: shareData?.level ?? getLevel(stats.xp),
      tierLabel: tier.label,
      tierImg: tierImage(tier.id, sex),
      ...(weeksOn
        ? { streak: shareData?.streakUnit === 'week' ? shareData.streak : weekStreakCount(Date.now(), stats.sessions), streakLabel: 'WEEK STREAK' }
        : { streak: shareData?.streak ?? getStreak(stats) }),
      sessions: Array.isArray(stats.sessions) ? stats.sessions.length : (stats.totalSessions ?? 0),
      verified: shareData?.verified !== false,
    };
  };

  // Inline placement lives on the outcome screen, which has to fit in one
  // viewport (LT-5) — so it runs tighter than the floating prompt.
  // No maxWidth inline: the outcome screens' other cards (YOUR PROGRESS, the
  // CTA stack) run the column's full width, and capping this one at 360 left
  // it visibly short of the right edge on wider phones on EVERY summary
  // screen. The parent column is the width authority.
  const containerStyle = isInline ? {
    width: '100%', boxSizing: 'border-box',
    borderRadius: 11, padding: isRow ? '6px 8px' : '9px 12px',
    background: 'rgba(12,2,24,0.97)',
    border: '1.5px solid rgba(253,224,71,0.3)',
    boxShadow: '0 0 30px rgba(253,224,71,0.12), 0 8px 30px rgba(0,0,0,0.6)',
    animation: 'share-prompt-in 0.35s ease forwards',
    position: 'relative',
  } : {
    position: 'fixed', bottom: 160, left: '50%', transform: 'translateX(-50%)',
    width: 'calc(100% - 40px)', maxWidth: 360, zIndex: 250,
    borderRadius: 14, padding: '16px 18px',
    background: 'rgba(12,2,24,0.97)',
    border: '1.5px solid rgba(253,224,71,0.3)',
    boxShadow: '0 0 30px rgba(253,224,71,0.12), 0 8px 30px rgba(0,0,0,0.6)',
    animation: 'share-prompt-in 0.35s ease forwards',
  };

  const animKeyframes = isInline
    ? `@keyframes share-prompt-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }`
    : `@keyframes share-prompt-in { from { opacity: 0; transform: translateX(-50%) translateY(12px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }`;

  return (
    <div className={isRow ? 'mc-card mc-share-row' : isInline ? 'mc-card' : undefined} style={containerStyle}>
      <style dangerouslySetInnerHTML={{ __html: animKeyframes }}/>

      {!isRow && <button aria-label="Dismiss" onClick={() => setDismissed(true)} style={{
        position: 'absolute', top: 10, right: 10,
        background: 'transparent', border: 'none', cursor: 'pointer',
        color: 'rgba(255,255,255,0.6)', padding: 4,
      }}>
        <X size={14}/>
      </button>}

      {!isRow && <div style={{ display: 'flex', alignItems: 'center', gap: isInline ? 8 : 10 }}>
        <div style={{
          width: isInline ? 28 : 36, height: isInline ? 28 : 36, borderRadius: 8, flexShrink: 0,
          background: 'rgba(253,224,71,0.08)', border: '1px solid rgba(253,224,71,0.2)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Share2 size={isInline ? 15 : 18} color={C.yellow}/>
        </div>
        <div style={{ flex: 1 }}>
          <div style={{
            fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 11,
            color: '#fff', letterSpacing: '0.08em',
          }}>SHARE YOUR WIN</div>
          {!isInline && (
            <div style={{
              fontFamily: "'Rajdhani',sans-serif", fontSize: 10.5, fontWeight: 500,
              color: C.muted, marginTop: 1,
            }}>Let your crew know you showed up today.</div>
          )}
        </div>
      </div>}

      <div style={{ display: 'flex', alignItems: 'center', gap: isRow ? 6 : 8, marginTop: isRow ? 0 : isInline ? 6 : 12 }}>
        {isRow && (
          <div aria-hidden style={{ width: 28, height: 28, borderRadius: 8, flexShrink: 0, background: 'rgba(253,224,71,0.08)', border: '1px solid rgba(253,224,71,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Share2 size={15} color={C.yellow}/>
          </div>
        )}
        <button onClick={() => setCardOpen(true)} style={{
          flex: 1, minWidth: 0, ...(isRow ? { height: 40, whiteSpace: 'nowrap' } : {}), padding: isInline ? '8px 0' : '10px 0', borderRadius: 8, border: 'none',
          background: `linear-gradient(135deg, ${C.yellow}, ${C.yellow})`,
          color: C.bg, fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 10,
          letterSpacing: '0.1em', cursor: 'pointer',
          boxShadow: '0 0 14px rgba(253,224,71,0.3)',
        }}>{isRow ? 'SHARE YOUR WIN' : 'SHARE'}</button>
        <button onClick={() => { copyShareText(buildShareText(shareData)); }} style={{
          ...(isRow ? { height: 40, width: 44, justifyContent: 'center' } : {}), padding: isRow ? 0 : isInline ? '8px 10px' : '10px 12px', borderRadius: 8,
          background: 'rgba(168,85,247,0.08)',
          border: '1px solid rgba(168,85,247,0.25)',
          color: C.neon, fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 9,
          letterSpacing: '0.06em', cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: 4,
        }} aria-label={isRow ? 'Copy' : undefined}><Copy size={isRow ? 14 : 12}/>{isRow ? null : ' COPY'}</button>
        <button onClick={() => setShowQr(!showQr)} style={{
          ...(isRow ? { height: 40, width: 44, justifyContent: 'center' } : {}), padding: isRow ? 0 : isInline ? '8px 10px' : '10px 12px', borderRadius: 8,
          background: showQr ? 'rgba(253,224,71,0.1)' : 'transparent',
          border: '1px solid rgba(253,224,71,0.2)',
          color: C.yellow, fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 9,
          letterSpacing: '0.06em', cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: 4,
        }} aria-label={isRow ? 'QR code' : undefined}><QrCode size={isRow ? 14 : 12}/>{isRow ? null : ' QR'}</button>
        {isRow && (
          <button aria-label="Dismiss share" onClick={() => setDismissed(true)} style={{
            width: 32, height: 40, flexShrink: 0, background: 'transparent', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.6)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0,
          }}><X size={14}/></button>
        )}
      </div>

      {showQr && (
        <div style={{
          marginTop: 12, padding: '10px', borderRadius: 10,
          background: 'rgba(10,0,20,0.6)', border: '1px solid rgba(253,224,71,0.1)',
          textAlign: 'center',
        }}>
          {/* The poster art is the frame; the QR itself is drawn live from
              SHARE_URL so it always scans and always points where we choose.
              (The baked-in QR in the art was decorative and did not scan.) */}
          <div style={{ position: 'relative', width: '100%', maxWidth: 300, margin: '0 auto', aspectRatio: '1 / 1' }}>
            <SafeImage src="/social/qr-code-poster.png" fallbackSrc="/social/qr-code-poster.svg" alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', borderRadius: 8, objectFit: 'cover' }}/>
            <div data-testid="share-qr" style={{ position: 'absolute', left: '31.5%', top: '37%', width: '37%', height: '37%', background: '#fff', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <QRCode value={SHARE_URL} size={200} quiet={2} label="Scan to join Training Mode" style={{ width: '94%', height: '94%' }} />
            </div>
          </div>
          <div style={{
            fontFamily: "'Rajdhani',sans-serif", fontSize: 9, color: C.muted, marginTop: 6,
          }}>Scan to join Training Mode · {SHARE_URL.replace(/^https:\/\//, '').replace(/\/\?.*$/, '')}</div>
        </div>
      )}

      {cardOpen && (
        <ShareCardSheet
          shareData={shareData}
          cardData={buildCardData()}
          onClose={() => setCardOpen(false)}
        />
      )}
    </div>
  );
}
