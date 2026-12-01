import React from 'react';

// The Quick Mission badge: a ring with the timer's lightning bolt inside it (the
// same polygon shared/RunRing.jsx draws behind its arc), for the left of the
// Quick Mission banners (Fit hub card, review screen). Decorative, no tap.
export default function QuickBolt({ size = 48, color = '#F2BE45', style }) {
  return (
    <div aria-hidden="true" style={{
      position: 'absolute', pointerEvents: 'none', width: size, height: size, borderRadius: '50%', boxSizing: 'border-box',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'radial-gradient(circle at 50% 40%, rgba(242,190,69,0.22), rgba(13,10,24,0.85) 72%)',
      border: `2px solid ${color}`, boxShadow: `0 0 14px ${color}66, inset 0 0 10px ${color}33`, ...style,
    }}>
      <svg viewBox="0 0 100 160" style={{ height: '62%', width: 'auto', overflow: 'visible', filter: `drop-shadow(0 0 5px ${color})` }}>
        <polygon points="62,2 16,92 47,92 32,158 88,60 56,60 78,2" fill={color} fillOpacity="0.55" stroke={color} strokeWidth="5" strokeLinejoin="round"/>
      </svg>
    </div>
  );
}
