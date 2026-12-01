import React from 'react';

// The Quick Mission lightning bolt: the same polygon the timer ring draws behind
// its arc (shared/RunRing.jsx), as a soft gold backdrop for the Quick Mission
// banners (Fit hub card, review screen). Decorative, never takes a tap.
export default function QuickBolt({ color = '#F2BE45', opacity = 0.5, style }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 160" style={{
      position: 'absolute', pointerEvents: 'none', overflow: 'visible', opacity,
      filter: `drop-shadow(0 0 8px ${color})`, ...style,
    }}>
      <polygon points="62,2 16,92 47,92 32,158 88,60 56,60 78,2" fill={color} fillOpacity="0.35" stroke={color} strokeWidth="4" strokeLinejoin="round"/>
    </svg>
  );
}
