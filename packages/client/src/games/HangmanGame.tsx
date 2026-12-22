/**
 * HangmanGame - Galgenmännchen, alle raten gemeinsam
 */

import { GallowsArt } from '../art/GameArt';
import TimerBar from '../components/TimerBar';
import { ALPHABET, Balloon, GuessForm, LetterTiles } from '../ui';
import { useGame } from './useGame';

export default function HangmanGame() {
  const { state, playerId, act, nameOf } = useGame('hangman');
  const isActive = state.phase === 'active';

  // Der Server trennt Zeichen mit Leerzeichen: "_ A _"
  const word = (isActive ? undefined : state.revealedWord) ?? state.wordDisplay.replace(/(.) /g, '$1');

  const getMessage = () => {
    if (isActive) return `Thema: ${state.category}`;
    if (!state.solved) return 'Nicht geschafft!';
    return state.solvedBy === playerId ? 'Du hast es gelöst!' : `${nameOf(state.solvedBy)} hat es gelöst!`;
  };

  const getKeyState = (letter: string) => {
    if (state.correctLetters.includes(letter)) return 'right';
    if (state.wrongLetters.includes(letter)) return 'wrong';
    return undefined;
  };

  return (
    <>
      <TimerBar />
      <section className="panel center">
        <div className="gallows">
          <GallowsArt mistakes={state.wrongCount} />
        </div>
        <p>
          {state.wrongCount} von {state.maxWrong} Fehlern
        </p>
        <h2 role="status">{getMessage()}</h2>
        <LetterTiles large words={word.split(' ')} />
      </section>

      {isActive ? (
        <>
          <div className="keys" role="group" aria-label="Buchstaben">
            {ALPHABET.map((letter) => {
              const keyState = getKeyState(letter);
              return (
                <button
                  key={letter}
                  className="key"
                  data-state={keyState}
                  disabled={!!keyState}
                  onClick={() => act('guess_letter', { letter })}
                >
                  {letter}
                </button>
              );
            })}
          </div>
          <GuessForm label="Ganzes Wort" button="Lösen" onGuess={(guess) => act('solve', { word: guess })} />
          <p className="center">Auch ein falsches Wort zählt als Fehler.</p>
        </>
      ) : (
        <Balloon game="hangman">{state.solved ? 'Uff. Danke, Leute!' : 'Beim nächsten Mal rettet ihr mich.'}</Balloon>
      )}
    </>
  );
}
