/**
 * Der Kakadu Zockadoo, das Maskottchen der App.
 * Linie, Augen und Farben wie bei den Figuren in GameArt.
 * Sein Kopf steckt auch in public/favicon.svg und public/icons, alles zusammen ändern.
 */

const line = { stroke: 'var(--ink)', strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export default function Mascot({ size = 150, className = '' }: { size?: number; className?: string }) {
  return (
    <svg viewBox="2 -4 108 129" width={size} height={(size * 129) / 108} className={`art ${className}`} aria-hidden="true">
      <path d="M6 5C4 -10 -4 -25 -21 -35C-25 -20 -20 -3 -8 7Z" transform="translate(36 46) rotate(-34) scale(0.8)" fill="var(--tangerine)" {...line}/>
      <path d="M6 5C4 -10 -4 -25 -21 -35C-25 -20 -20 -3 -8 7Z" transform="translate(41 41) rotate(-8) scale(0.95)" fill="var(--mustard)" {...line}/>
      <path d="M6 5C4 -10 -4 -25 -21 -35C-25 -20 -20 -3 -8 7Z" transform="translate(48 38) rotate(18) scale(1.05)" fill="var(--mustard)" {...line}/>
      <path d="M6 5C4 -10 -4 -25 -21 -35C-25 -20 -20 -3 -8 7Z" transform="translate(56 39) rotate(46) scale(0.95)" fill="var(--mustard)" {...line}/>
      <path d="M42 108v13M42 121h-9M42 121h8M62 108v13M62 121h-8M62 121h9" fill="none" {...line}/>
      <path d="M34 98C26 104 18 112 8 114C8 104 14 94 24 86Z" fill="var(--paper-shade)" {...line}/>
      <path d="M74 82C90 80 103 68 105 50C98 50 95 53 92 57C91 52 87 51 83 54C81 63 76 68 70 72Z" fill="var(--paper)" {...line}/>
      <path d="M50 34C68 34 76 46 75 59C75 66 77 71 79 77C84 97 73 111 52 111C30 111 19 95 25 74C27 68 28 64 27 58C27 45 34 34 50 34Z" fill="var(--paper)" {...line}/>
      <path d="M50 93q5 5 10 0M56 102q5 5 10 0" fill="none" {...line} strokeWidth="3"/>
      <path d="M27 76C18 86 20 102 32 106C42 100 45 88 40 78" fill="var(--paper-shade)" {...line}/>
      <circle cx="39" cy="68" r="5.5" fill="var(--pink)"/>
      <ellipse cx="44" cy="53" rx="7.5" ry="9" fill="var(--paper)" {...line} strokeWidth="3"/>
      <circle cx="46.5" cy="55" r="4" fill="var(--ink)"/>
      <ellipse cx="60" cy="53" rx="6.5" ry="9" fill="var(--paper)" {...line} strokeWidth="3"/>
      <circle cx="62.5" cy="55" r="4" fill="var(--ink)"/>
      <g transform="translate(57 63) scale(.84) translate(-57 -63)">
      <path d="M59 73C62 80 70 81 73 74Z" fill="#7f93aa" {...line} strokeWidth="3"/>
      <path d="M57 65C66 57 84 60 84 76C84 81 81 84 78 86C78 78 72 74 58 74Z" fill="var(--slate)" {...line}/>
      </g>
    </svg>
  );
}
