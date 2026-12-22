/**
 * EmojiDrawGame - Einer malt mit Emojis, die anderen raten
 */

import { useState } from 'react';
import { EMOJI_PALETTE } from '@playtogether/shared';
import TimerBar from '../components/TimerBar';
import { Balloon, GuessForm } from '../ui';
import GuessList from './GuessList';
import { useGame } from './useGame';

const CATEGORIES = Object.keys(EMOJI_PALETTE);

export default function EmojiDrawGame() {
  const { state, playerId, act, nameOf } = useGame('emoji_draw');
  const [emoji, setEmoji] = useState<string | null>(null);
  const [category, setCategory] = useState(CATEGORIES[0]);

  const isOver = state.phase === 'reveal' || state.solved;
  const canDraw = playerId === state.drawerId && !isOver;

  const handleCell = (position: number) => {
    if (state.emojiBoard[position]) {
      act('remove_emoji', { position });
    } else if (emoji) {
      act('place_emoji', { emoji, position });
    }
  };

  const getOutcome = () => {
    if (!state.solved) return 'Niemand kam drauf.';
    return state.solvedBy === playerId ? 'Du hast es erraten!' : `${nameOf(state.solvedBy)} hat es erraten!`;
  };

  return (
    <>
      {!isOver && <TimerBar />}
      <Balloon game="emoji_draw">
        {isOver ? (
          <>
            <h2 className="big">{state.word}</h2>
            <p>{getOutcome()}</p>
          </>
        ) : canDraw ? (
          <>
            <p>Male mit Emojis:</p>
            <h2 className="big">{state.word}</h2>
          </>
        ) : (
          <>
            <h2>Was malt {nameOf(state.drawerId)} da?</h2>
            <p>Thema: {state.category}</p>
          </>
        )}
      </Balloon>

      <div className="canvas" role="group" aria-label="Bild">
        {state.emojiBoard.map((cell, i) =>
          canDraw ? (
            <button key={i} aria-label={`Feld ${i + 1}: ${cell ?? 'leer'}`} onClick={() => handleCell(i)}>
              {cell}
            </button>
          ) : (
            <span key={i}>{cell}</span>
          )
        )}
      </div>

      {canDraw && (
        <section className="panel">
          <p>{emoji ? 'Tippe auf ein Feld. Ein belegtes Feld wird geleert.' : 'Wähle ein Emoji aus.'}</p>
          <div className="palette-tabs">
            {CATEGORIES.map((name) => (
              <button key={name} aria-pressed={name === category} onClick={() => setCategory(name)}>
                {name}
              </button>
            ))}
          </div>
          <div className="palette">
            {EMOJI_PALETTE[category].map((item) => (
              <button key={item} aria-pressed={item === emoji} onClick={() => setEmoji(item)}>
                {item}
              </button>
            ))}
          </div>
        </section>
      )}

      {!canDraw && !isOver && (
        <GuessForm label="Dein Tipp" button="Raten" onGuess={(text) => act('guess', { text })} />
      )}
      {!isOver && <GuessList guesses={state.guesses} nameOf={nameOf} />}
    </>
  );
}
