/** Kleine Zeichen in derselben Tuschelinie wie die Spielfiguren */

interface IconProps {
  size?: number;
  className?: string;
}

export function CheckIcon({ size = 22, className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="var(--mint)" stroke="var(--ink)" strokeWidth="2.5" />
      <path d="M7 12.5l3.5 3.5L17 8.5" fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CrossIcon({ size = 20, className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true">
      <path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function CrownIcon({ size = 26, className }: IconProps) {
  return (
    <svg viewBox="0 0 32 26" width={size} height={(size * 26) / 32} className={className} aria-hidden="true">
      <path d="M3 7l7 6 6-10 6 10 7-6-3 16H6z" fill="var(--mustard)" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

/** Gezackter Knall für Countdown und Sieger */
export function Burst({ color = 'var(--mustard)' }: { color?: string }) {
  const points = Array.from({ length: 28 }, (_, i) => {
    const radius = i % 2 ? 72 : i % 4 ? 96 : 88;
    const angle = (i / 28) * Math.PI * 2 - Math.PI / 2;
    return `${(100 + radius * Math.cos(angle)).toFixed(1)},${(100 + radius * Math.sin(angle)).toFixed(1)}`;
  }).join(' ');

  return (
    <svg viewBox="0 0 200 200" className="art" aria-hidden="true">
      <polygon points={points} fill={color} stroke="var(--ink)" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}
