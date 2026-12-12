import { useState } from 'react';
import QuickMissionSetup from '../QuickMissionSetup';
import FitCardSetup from './FitCardSetup';
import { retentionOn, simplifyOn } from '../data/retentionFlags';

// The Quick Mission page: with the workout card switch on (data/retentionFlags
// 'fitCard', the owner's preview), the card page (FitCardSetup); off, today's
// page (QuickMissionSetup), unchanged. The switch is read once per mount.
// The simplified app (simplify.qm) draws the card page as sliders and chips,
// with the full card in a CUSTOM modal (FitCardSetup's `simple`).
export default function QuickMissionScreen(props) {
  const [card] = useState(() => retentionOn('fitCard'));
  const [simple] = useState(() => simplifyOn('qm'));
  return card ? <FitCardSetup {...props} simple={simple}/> : <QuickMissionSetup {...props}/>;
}
