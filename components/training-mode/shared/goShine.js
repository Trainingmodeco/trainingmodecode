// The white diagonal shine that sweeps across a gold START button: a skewed
// band (::after, no layout, no taps) runs left to right in 0.7 s, then rests
// until 3.5 s are up. Still under prefers-reduced-motion. `sel` is the button's
// class (.fhc-go on the Fight hub, .fm-go on the Fit hub).
export const goShineCss = (sel, name) => `
${sel} { position: relative; overflow: hidden; }
${sel}::after { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 34%; pointer-events: none;
  background: linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.75) 50%, rgba(255,255,255,0) 100%);
  transform: translateX(-160%) skewX(-20deg); animation: ${name} 3.5s ease-in-out infinite; }
@keyframes ${name} { 0% { transform: translateX(-160%) skewX(-20deg); } 20%, 100% { transform: translateX(420%) skewX(-20deg); } }
@media (prefers-reduced-motion: reduce) { ${sel}::after { animation: none; opacity: 0; } }
`;
