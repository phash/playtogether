import type { WordGuessEntry } from '@playtogether/shared';
import { CheckIcon } from '../art/Icons';
import { Panel } from '../ui';

/** Letzte Tipps aller Rater, neueste zuerst */
export default function GuessList({ guesses, nameOf }: { guesses: WordGuessEntry[]; nameOf: (id: string) => string }) {
  if (guesses.length === 0) return null;

  return (
    <Panel title="Bisherige Tipps">
      <ul className="guesses">
        {guesses
          .slice(-6)
          .reverse()
          .map((entry) => (
            <li key={`${entry.playerId}-${entry.timestamp}`}>
              <strong className="grow">{entry.guess}</strong>
              {entry.correct && <CheckIcon />}
              <span className="muted">{nameOf(entry.playerId)}</span>
            </li>
          ))}
      </ul>
    </Panel>
  );
}
