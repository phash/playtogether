/** Gemeinsame Bausteine der Oberfläche */

import { useState, type FormEvent, type ReactNode } from 'react';
import type { GameType, PlayerState } from '@playtogether/shared';
import GameArt from '../art/GameArt';
import { CrownIcon } from '../art/Icons';

export function Panel({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="panel">
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}

/** Sprechblase der Spielfigur: Fragen, Aufgaben und Ergebnisse */
export function Balloon({ game, children }: { game: GameType; children: ReactNode }) {
  return (
    <div className="balloon-row">
      <div className="balloon" role="status">
        {children}
      </div>
      <GameArt type={game} size={72} />
    </div>
  );
}

export function Avatar({ player, children }: { player: Pick<PlayerState, 'name' | 'avatarColor'>; children?: ReactNode }) {
  return (
    <span className="avatar" style={{ background: player.avatarColor }} aria-hidden="true">
      {player.name.charAt(0).toUpperCase()}
      {children}
    </span>
  );
}

export function Loading({ game = 'reaction_test', children }: { game?: GameType; children: ReactNode }) {
  return (
    <div className="screen">
      <div className="column column-center" role="status">
        <GameArt type={game} size={120} className="wiggle" />
        <p>{children}</p>
      </div>
    </div>
  );
}

/** "Anna, Ben und Cem" */
export function joinNames(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}`;
}

export interface RankingEntry {
  playerId: string;
  playerName: string;
  score: number;
  rank: number;
}

export function Ranking({ entries, playerId }: { entries: RankingEntry[]; playerId: string | null }) {
  return (
    <ol className="ranking">
      {entries.map((entry) => (
        <li key={entry.playerId} className={entry.playerId === playerId ? 'me' : undefined}>
          <span className="place">{entry.rank}</span>
          <span className="grow">
            {entry.playerName}
            {entry.playerId === playerId && ' (du)'}
          </span>
          {entry.rank === 1 && <CrownIcon />}
          <span className="points">{entry.score}</span>
        </li>
      ))}
    </ol>
  );
}

/** Eingabezeile für Lösungen und Tipps */
export function GuessForm({ label, button, onGuess }: { label: string; button: string; onGuess: (text: string) => void }) {
  const [text, setText] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const guess = text.trim();
    if (!guess) return;
    onGuess(guess);
    setText('');
  };

  return (
    <form className="guess-form" onSubmit={submit}>
      <input
        className="field grow"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={label}
        aria-label={label}
        autoComplete="off"
        autoCapitalize="none"
        maxLength={80}
      />
      <button className="btn btn-main btn-fit" disabled={!text.trim()}>
        {button}
      </button>
    </form>
  );
}

/** Verdeckte Buchstaben (_) und aufgedeckte, umbrochen nur zwischen Wörtern */
export function LetterTiles({ words, large = false }: { words: string[]; large?: boolean }) {
  return (
    <div className="tiles" role="img" aria-label={words.map((w) => w.replace(/_/g, ' Lücke ')).join(', ')}>
      {words.map((word, w) => (
        <span key={w} className="tiles-word">
          {[...word].map((char, i) => (
            <span key={i} className={large ? 'tile tile-large' : 'tile'} data-blank={char === '_'}>
              {char === '_' ? '' : char.toUpperCase()}
            </span>
          ))}
        </span>
      ))}
    </div>
  );
}

export const ALPHABET = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ'];

export function Bracket({ pairs, nameOf, playerId }: { pairs: string[][]; nameOf: (id: string) => string; playerId: string }) {
  const name = (id: string) => <span className={id === playerId ? 'me' : undefined}>{nameOf(id)}</span>;
  return (
    <Panel title="Paarungen">
      <ul className="bracket">
        {pairs.map(([a, b]) => (
          <li key={a}>
            {name(a)}
            <span>gegen</span>
            {b ? name(b) : <span>Freilos</span>}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
