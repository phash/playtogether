/**
 * AnagrammeGame - Entwirre das verwürfelte Wort
 */

import TimerBar from '../components/TimerBar';
import { Balloon, GuessForm, LetterTiles, Panel } from '../ui';
import { useGame } from './useGame';

export default function AnagrammeGame() {
  const { state, playerId, act } = useGame('anagramme');
  const isSolved = !!state.solved[playerId];
  const attempts = state.attempts[playerId] ?? [];
  const wrongAttempts = isSolved ? attempts.slice(0, -1) : attempts;

  if (state.phase === 'reveal') {
    return (
      <>
        <Balloon game="anagramme">
          <p>Gesucht war</p>
          <h2 className="big">{state.revealedWord}</h2>
        </Balloon>
        <p className="center big">{isSolved ? 'Du hattest es!' : 'Diesmal nicht.'}</p>
      </>
    );
  }

  return (
    <>
      <TimerBar />
      <Balloon game="anagramme">
        <h2>{isSolved ? 'Gelöst! Die anderen rätseln noch.' : 'Welches Wort steckt hier drin?'}</h2>
        <p>Thema: {state.category}</p>
      </Balloon>

      <LetterTiles large words={[state.scrambledWord]} />

      {!isSolved && <GuessForm label="Dein Wort" button="Raten" onGuess={(word) => act('guess', { word })} />}

      {wrongAttempts.length > 0 && (
        <Panel title="Das war es nicht">
          <div className="row row-wrap">
            {wrongAttempts.map((attempt, i) => (
              <s key={i}>{attempt}</s>
            ))}
          </div>
        </Panel>
      )}
    </>
  );
}
