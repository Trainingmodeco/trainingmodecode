import AnnouncementPoster from './AnnouncementPoster';
import { comingSoonText, conceptPartsText } from '../data/concepts';

// Home's COMING SOON banner, tapped (owner, 2026-12-01): the next drop's
// announcement, the shared poster filled from the schedule (data/concepts
// comingSoonText, conceptPartsText). No campaign name is written here.
// Closing it (X, GOT IT, the dimmed area, Esc) calls onClose; Home then
// opens what the banner opened before.
const PART_COLORS = { FIT: '#b58cff', FIGHT: '#60a5fa', ARCADE: '#fde047' };

export default function ComingSoonPoster({ entry, now = Date.now(), onClose }) {
  const c = entry?.concept;
  if (!c) return null;
  const t = comingSoonText(entry, now);
  const parts = conceptPartsText(c).map(p => ({ ...p, color: PART_COLORS[p.label] }));
  const reward = t?.reward || c.reward?.title;
  return (
    <AnnouncementPoster
      name="coming-soon"
      ariaLabel={`Coming soon: ${c.title}`}
      tag="◆ COMING SOON"
      art={c.art?.poster}
      dateBlock={t?.dateBlock}
      kicker="NEW CAMPAIGN · LIMITED TITLE"
      title={c.title}
      tagline={c.tagline}
      parts={parts}
      cta="GOT IT"
      accent={c.accent}
      footer={<>{t?.opens ? `${t.opens} ` : ''}Finish all three to earn the {reward ? <b style={{ color: c.accent }}>{reward}</b> : 'limited'} title.</>}
      onClose={onClose}
    />
  );
}
