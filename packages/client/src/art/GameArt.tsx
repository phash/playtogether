/**
 * Die Besetzung: jedes Spiel hat eine eigene Figur.
 * Gleiche Linie (4 Einheiten), gleiche Augen, flächige Farben.
 */

import type { ReactNode } from 'react';
import type { GameType, RPSChoice } from '@playtogether/shared';

const INK = 'var(--ink)';
const line = { stroke: INK, strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

function Eyes({ x, y, gap = 14 }: { x: number; y: number; gap?: number }) {
  return (
    <>
      {[x - gap / 2, x + gap / 2].map((cx) => (
        <g key={cx}>
          <ellipse cx={cx} cy={y} rx="5.5" ry="7" fill="var(--paper)" stroke={INK} strokeWidth="2.5" />
          <circle cx={cx + 1.5} cy={y + 1.5} r="2.8" fill={INK} />
        </g>
      ))}
    </>
  );
}

function Smile({ x, y, w = 12 }: { x: number; y: number; w?: number }) {
  return <path d={`M${x - w / 2} ${y}q${w / 2} ${w * 0.7} ${w} 0`} fill="none" {...line} strokeWidth="3" />;
}

function Legs({ x, y, gap = 16 }: { x: number; y: number; gap?: number }) {
  return (
    <path
      d={`M${x - gap / 2} ${y}V95h-7M${x + gap / 2} ${y}V95h7`}
      fill="none"
      {...line}
    />
  );
}

const ART: Record<GameType, ReactNode> = {
  quiz_champ: (
    <>
      <Legs x={50} y={72} />
      <path
        d="M30 74C14 76 6 62 14 52C6 38 18 24 30 27C35 13 53 12 58 21C71 14 86 24 83 37C96 44 94 62 82 65C80 77 66 80 58 73C50 81 36 81 30 74Z"
        fill="#ff7f9f"
        {...line}
      />
      <path d="M58 21c-6 5-6 12-1 16M30 27c5 2 8 6 8 11M83 37c-6-1-11 2-13 6M14 52c4-3 9-3 12-1" fill="none" {...line} strokeWidth="3" />
      <Eyes x={50} y={50} />
      <Smile x={50} y={62} />
    </>
  ),
  tic_tac_toe: (
    <>
      <g strokeLinecap="round">
        <path d="M12 30L46 76M46 30L12 76" stroke={INK} strokeWidth="21" />
        <path d="M12 30L46 76M46 30L12 76" stroke="var(--tomato)" strokeWidth="13" />
      </g>
      <circle cx="72" cy="58" r="19" fill="none" stroke={INK} strokeWidth="21" />
      <circle cx="72" cy="58" r="19" fill="none" stroke="var(--mustard)" strokeWidth="13" />
      <Eyes x={29} y={50} gap={12} />
      <Eyes x={72} y={39} gap={12} />
    </>
  ),
  rock_paper_scissors: (
    <>
      <path d="M36 74V95H66V74" fill="var(--paper)" {...line} />
      <path d="M22 40Q22 28 32 28Q34 20 44 22Q50 15 58 22Q67 19 70 28Q82 28 82 42V60Q82 78 62 78H42Q22 78 22 58Z" fill="#ffd9b8" {...line} />
      <path d="M36 29v15M52 25v18M68 30v13" fill="none" {...line} strokeWidth="3" />
      <path d="M22 58Q12 50 20 44Q30 42 46 50Q52 56 44 60Q34 61 28 58" fill="#ffd9b8" {...line} />
      <Eyes x={64} y={54} />
      <Smile x={64} y={66} />
    </>
  ),
  entweder_oder: (
    <>
      <path d="M46 20h8V95h-8z" fill="#c98a55" {...line} />
      <path d="M50 14H22L8 27l14 13h28z" fill="var(--tomato)" {...line} />
      <path d="M50 44h28l14 13-14 13H50z" fill="var(--sky)" {...line} />
      <path d="M44 44v26M56 14v26" stroke="none" />
      <Eyes x={33} y={26} gap={13} />
      <Eyes x={66} y={55} gap={13} />
      <path d="M34 95h32" {...line} />
    </>
  ),
  gluecksrad: (
    <>
      <path d="M32 95L50 60L68 95" fill="none" {...line} strokeWidth="6" />
      <circle cx="50" cy="48" r="35" fill="var(--paper)" {...line} />
      {['var(--tomato)', 'var(--mustard)', 'var(--mint)', 'var(--paper)', 'var(--tomato)', 'var(--mustard)', 'var(--mint)', 'var(--paper)'].map(
        (color, i) => (
          <path key={i} d="M50 48V13A35 35 0 0 1 74.75 23.25Z" fill={color} {...line} strokeWidth="2.5" transform={`rotate(${i * 45} 50 48)`} />
        )
      )}
      <circle cx="50" cy="48" r="17" fill="var(--paper)" {...line} />
      <Eyes x={50} y={45} gap={13} />
      <Smile x={50} y={55} w={10} />
      <path d="M42 4h16l-8 15z" fill="var(--ink)" {...line} />
    </>
  ),
  anagramme: (
    <>
      <g fontFamily="var(--font-display)" fontWeight="900" fontSize="26" textAnchor="middle" fill={INK} stroke="none">
        <rect x="8" y="14" width="36" height="36" rx="4" fill="var(--mint)" {...line} transform="rotate(-10 26 32)" />
        <text x="26" y="41" transform="rotate(-10 26 32)">B</text>
        <rect x="56" y="10" width="36" height="36" rx="4" fill="var(--sky)" {...line} transform="rotate(12 74 28)" />
        <text x="74" y="37" transform="rotate(12 74 28)">A</text>
      </g>
      <Legs x={50} y={88} gap={20} />
      <rect x="28" y="48" width="44" height="40" rx="4" fill="var(--mustard)" {...line} />
      <Eyes x={50} y={64} />
      <Smile x={50} y={76} />
    </>
  ),
  hangman: (
    <>
      <path d="M12 95h36M24 95V10h42v10" fill="none" {...line} strokeWidth="6" />
      <path d="M24 28L42 10" fill="none" {...line} />
      {/* Hält sich selbst am Balken fest */}
      <path d="M66 20L56 30M66 20L78 30M56 30L62 50M78 30L72 50" fill="none" {...line} />
      <path d="M67 60v18M67 78l-9 13M67 78l11 11" fill="none" {...line} />
      <circle cx="67" cy="46" r="15" fill="var(--mustard)" {...line} />
      <Eyes x={67} y={43} gap={13} />
      <Smile x={67} y={52} w={9} />
    </>
  ),
  reaction_test: (
    <>
      <path d="M58 5L20 52h22L32 95L80 40H56z" fill="var(--tomato)" {...line} />
      <Eyes x={48} y={42} />
      <Smile x={48} y={54} w={10} />
    </>
  ),
  word_guess: (
    <>
      <path d="M20 12h60a12 12 0 0 1 12 12v34a12 12 0 0 1-12 12H48L28 92V70h-8A12 12 0 0 1 8 58V24a12 12 0 0 1 12-12z" fill="var(--mint)" {...line} />
      <Eyes x={50} y={32} gap={16} />
      <path d="M36 46h28q-2 15-14 15T36 46z" fill="var(--tomato)" {...line} strokeWidth="3" />
    </>
  ),
  emoji_draw: (
    <>
      <path d="M50 14C24 14 6 32 8 54C10 76 32 88 46 84C56 81 46 70 54 65C64 59 90 72 92 48C94 28 74 14 50 14Z" fill="#c98a55" {...line} />
      <circle cx="26" cy="38" r="7" fill="var(--tomato)" {...line} strokeWidth="3" />
      <circle cx="76" cy="34" r="7" fill="var(--sky)" {...line} strokeWidth="3" />
      <circle cx="22" cy="62" r="7" fill="var(--mustard)" {...line} strokeWidth="3" />
      <circle cx="78" cy="53" r="6" fill="var(--mint)" {...line} strokeWidth="3" />
      <Eyes x={50} y={36} />
      <Smile x={50} y={50} />
    </>
  ),
};

interface ArtProps {
  size?: number;
  className?: string;
}

/** Schmuck neben dem Namen des Spiels, deshalb für Screenreader verborgen */
export default function GameArt({ type, size = 88, className = '' }: ArtProps & { type: GameType }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={`art ${className}`} aria-hidden="true">
      {ART[type]}
    </svg>
  );
}

const HANDS: Record<RPSChoice | 'hidden', ReactNode> = {
  rock: (
    <>
      <path d="M14 66L22 36L46 18L74 26L90 54L82 80L50 88L24 84Z" fill="var(--slate)" {...line} />
      <path d="M46 18l-4 18-20 0M42 36l22 8 26 10" fill="none" {...line} strokeWidth="3" />
      <Eyes x={48} y={58} />
      <Smile x={48} y={71} />
    </>
  ),
  paper: (
    <>
      <path d="M22 10h40l18 18v62H22z" fill="var(--paper)" {...line} />
      <path d="M62 10v18h18" fill="var(--sky)" {...line} />
      <path d="M32 76h38" {...line} strokeWidth="3" />
      <Eyes x={50} y={46} />
      <Smile x={50} y={60} />
    </>
  ),
  scissors: (
    <>
      <path d="M58 60L32 8q-8 6-4 16l22 40zM42 60L68 8q8 6 4 16L50 64z" fill="var(--paper-shade)" {...line} />
      <circle cx="30" cy="76" r="13" fill="var(--paper)" stroke={INK} strokeWidth="13" />
      <circle cx="30" cy="76" r="13" fill="none" stroke="var(--tomato)" strokeWidth="6" />
      <circle cx="70" cy="76" r="13" fill="var(--paper)" stroke={INK} strokeWidth="13" />
      <circle cx="70" cy="76" r="13" fill="none" stroke="var(--tomato)" strokeWidth="6" />
      <Eyes x={50} y={50} gap={13} />
    </>
  ),
  hidden: (
    <>
      <rect x="20" y="12" width="60" height="76" rx="5" fill="var(--lilac)" {...line} />
      <path d="M39 40q0-13 12-13t11 11q0 8-11 12v8M51 70v1" fill="none" {...line} strokeWidth="7" />
    </>
  ),
};

export function HandArt({ choice, size = 96 }: { choice: RPSChoice | 'hidden'; size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className="art" aria-hidden="true">
      {HANDS[choice]}
    </svg>
  );
}

/** X und O auf dem Tic-Tac-Toe-Brett */
export function MarkArt({ mark, size = 64 }: { mark: 'X' | 'O'; size?: number }) {
  const shape = mark === 'X' ? <path d="M24 24L76 76M76 24L24 76" /> : <circle cx="50" cy="50" r="27" />;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className="art" fill="none" strokeLinecap="round" aria-hidden="true">
      <g stroke={INK} strokeWidth="24">{shape}</g>
      <g stroke={mark === 'X' ? 'var(--tomato)' : 'var(--sky)'} strokeWidth="13">{shape}</g>
    </svg>
  );
}

/** Der Galgen wächst mit jedem der acht Fehler */
export function GallowsArt({ mistakes }: { mistakes: number }) {
  const parts = [
    <path key="1" d="M14 112h72" strokeWidth="7" />,
    <path key="2" d="M32 112V12" strokeWidth="7" />,
    <path key="3" d="M32 12h62M32 34L54 12" strokeWidth="7" />,
    <path key="4" d="M94 12v16" />,
    <g key="5">
      <circle cx="94" cy="43" r="15" fill="var(--mustard)" />
      <Eyes x={94} y={40} gap={13} />
      <path d="M89 51q5-4 10 0" strokeWidth="3" />
    </g>,
    <path key="6" d="M94 58v26" />,
    <path key="7" d="M94 64L78 76M94 64l16 12" />,
    <path key="8" d="M94 84L82 102M94 84l12 18" />,
  ];

  return (
    <svg viewBox="0 0 130 118" width="180" className="art" fill="none" {...line} style={{ marginInline: 'auto' }} aria-hidden="true">
      {parts.slice(0, mistakes)}
    </svg>
  );
}
