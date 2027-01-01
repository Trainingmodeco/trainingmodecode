import { pressable } from './press';

// With no onToggle it is only the picture of a switch: the control around it says on or off.
export default function Toggle({ on, onToggle, label, style = {} }) {
  return (
    <div
      className={`tm-toggle${on ? ' on' : ''}`}
      {...(onToggle ? { ...pressable(onToggle, label), role: 'switch', 'aria-checked': on } : { 'aria-hidden': true })}
      style={{ cursor: 'pointer', ...style }}
    >
      <div className="tm-toggle-knob" />
    </div>
  );
}
