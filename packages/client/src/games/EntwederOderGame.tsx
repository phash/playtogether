/**
 * EntwederOderGame - Was wählt die Mehrheit?
 */

import TimerBar from '../components/TimerBar';
import { Balloon } from '../ui';
import { useGame } from './useGame';

export default function EntwederOderGame() {
  const { state, playerId, players, act } = useGame('entweder_oder');
  const question = state.currentQuestion;
  if (!question) return null;

  const myVote = state.votes[playerId] ?? null;
  const results = state.votingComplete ? state.results : undefined;

  const getOutcome = () => {
    if (!results) return null;
    if (results.total === 0) return 'Niemand hat abgestimmt.';
    if (results.a === results.b) return 'Unentschieden! 50 Punkte für alle Stimmen.';
    if (!myVote) return 'Zu langsam!';
    return (myVote === 'A') === results.a > results.b ? 'Du liegst bei der Mehrheit! +100' : 'Du bist in der Minderheit.';
  };

  const option = (choice: 'A' | 'B', text: string, percent?: number) => (
    <button
      className="choice choice-large"
      data-state={!results && myVote === choice ? 'mine' : undefined}
      aria-pressed={myVote === choice}
      disabled={myVote !== null || state.phase !== 'active'}
      onClick={() => act('vote', { choice })}
    >
      {percent !== undefined && percent > 0 && <span className="choice-share" style={{ width: `${percent}%` }} />}
      <span className="grow">
        {text}
        {myVote === choice && <small className="tag" style={{ marginLeft: '0.5rem', color: 'var(--ink)' }}>deine Wahl</small>}
      </span>
      {percent !== undefined && <span>{percent} %</span>}
    </button>
  );

  return (
    <>
      <TimerBar />
      <Balloon game="entweder_oder">
        <h2>{getOutcome() ?? 'Was nimmt die Mehrheit?'}</h2>
      </Balloon>
      <div className="choices">
        {option('A', question.optionA, results?.percentA)}
        {option('B', question.optionB, results?.percentB)}
      </div>
      {!results && (
        <p className="center" role="status">
          {state.votedPlayers.length} von {players.length} haben abgestimmt.
        </p>
      )}
    </>
  );
}
