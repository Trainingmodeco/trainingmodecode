import { C } from '../Styles';
import { pressable } from './press';

export default function Card({ children, style = {}, className = '', onClick }) {
  return (
    <div
      className={`tm-hud-card ${className}`}
      {...pressable(onClick)}
      style={{
        background: C.cardBg,
        border: `1px solid ${C.cardBorder}`,
        borderRadius: 12,
        padding: 16,
        ...style,
      }}
    >
      {children}
    </div>
  );
}
