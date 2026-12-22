/**
 * GluecksradGame - Drehen, Buchstaben raten, Satz lösen
 */

import GameArt from '../art/GameArt';
import TimerBar from '../components/TimerBar';
import { ALPHABET, Balloon, GuessForm, LetterTiles } from '../ui';
import { useGame } from './useGame';

const VOWELS = [...'AEIOUÄÖÜ'];
const CONSONANTS = ALPHABET.filter((letter) => !VOWELS.includes(letter));

export default function GluecksradGame() {
  const { state, playerId, players, act, nameOf } = useGame('gluecksrad');
  const isMyTurn = state.currentPlayerId === playerId && state.phase === 'active';
  const spin = state.lastSpinResult;

  const getMessage = () => {
    if (state.solved) {
      return state.solvedBy === playerId ? 'Du hast den Satz gelöst!' : `${nameOf(state.solvedBy)} hat den Satz gelöst!`;
    }
    if (spin === 'bankrott') return 'Bankrott! Das Rundengeld ist weg.';
    if (!isMyTurn) return `${nameOf(state.currentPlayerId)} ist am Zug.`;
    if (spin === 'freidrehen') return 'Freidrehen! Dreh gleich noch einmal.';
    if (state.canGuessLetter) return `${spin} € je Treffer. Welcher Konsonant?`;
    return state.canBuyVowel ? 'Drehen, Vokal kaufen oder lösen?' : 'Dreh am Rad oder löse den Satz.';
  };

  const keys = (letters: string[], action: string) => (
    <div className="keys" role="group" aria-label="Buchstaben">
      {letters.map((letter) => (
        <button
          key={letter}
          className="key"
          disabled={state.revealedLetters.includes(letter)}
          onClick={() => act(action, { letter })}
        >
          {letter}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <TimerBar />
      <Balloon game="gluecksrad">
        <h2>{getMessage()}</h2>
      </Balloon>

      <section className="panel">
        <p className="center">{state.category}</p>
        <LetterTiles words={state.phrase.split(' ')} />
      </section>

      {isMyTurn && state.canGuessLetter && keys(CONSONANTS, 'guess_letter')}
      {isMyTurn && state.canSpin && (
        <button className="btn btn-main" onClick={() => act('spin', {})}>
          <GameArt type="gluecksrad" size={36} />
          Rad drehen
        </button>
      )}
      {isMyTurn && state.canBuyVowel && (
        <section className="panel">
          <p>Vokal kaufen für 250 €</p>
          {keys(VOWELS, 'buy_vowel')}
        </section>
      )}
      {isMyTurn && state.canSolve && (
        <GuessForm label="Ganzer Satz" button="Lösen" onGuess={(solution) => act('solve', { solution })} />
      )}

      <ul className="row row-wrap row-center" aria-label="Rundengeld">
        {players.map((player) => (
          <li key={player.id} className={player.id === state.currentPlayerId ? 'tag tag-strong' : 'tag'}>
            {player.name} {state.roundMoney[player.id] ?? 0} €
          </li>
        ))}
      </ul>
    </>
  );
}
