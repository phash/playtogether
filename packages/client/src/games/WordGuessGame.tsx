/**
 * WordGuessGame - Einer erklärt, die anderen raten
 */

import TimerBar from '../components/TimerBar';
import { Balloon, GuessForm } from '../ui';
import GuessList from './GuessList';
import { useGame } from './useGame';

export default function WordGuessGame() {
  const { state, playerId, act, nameOf } = useGame('word_guess');
  const isExplainer = playerId === state.explainerId;

  if (state.phase === 'reveal' || state.solved) {
    return (
      <>
        <Balloon game="word_guess">
          <p>Das Wort war</p>
          <h2 className="big">{state.word}</h2>
        </Balloon>
        <p className="center big">
          {state.solved
            ? state.solvedBy === playerId
              ? 'Du hast es erraten!'
              : `${nameOf(state.solvedBy)} hat es erraten!`
            : state.skipped
              ? 'Übersprungen.'
              : 'Niemand kam drauf.'}
        </p>
      </>
    );
  }

  return (
    <>
      <TimerBar />
      <Balloon game="word_guess">
        {isExplainer ? (
          <>
            <p>Erkläre, ohne das Wort zu sagen:</p>
            <h2 className="big">{state.word}</h2>
          </>
        ) : (
          <>
            <h2>{nameOf(state.explainerId)} erklärt. Hör gut zu!</h2>
            <p>
              {state.category}, {state.wordLength} Buchstaben
            </p>
          </>
        )}
      </Balloon>

      {isExplainer ? (
        <button className="btn" onClick={() => act('skip', {})}>
          Wort überspringen
        </button>
      ) : (
        <GuessForm label="Dein Tipp" button="Raten" onGuess={(text) => act('guess', { text })} />
      )}

      <GuessList guesses={state.guesses} nameOf={nameOf} />
    </>
  );
}
