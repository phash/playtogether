/**
 * ReactionTestGame - Wer tippt nach dem Signal am schnellsten?
 */

import GameArt from '../art/GameArt';
import { Panel } from '../ui';
import { useGame } from './useGame';

export default function ReactionTestGame() {
  const { state, playerId, act, nameOf } = useGame('reaction_test');
  const myTime = state.reactionTimes[playerId] ?? null;
  const isEarly = !!state.falseStarts[playerId];

  if (state.phase === 'reveal') {
    return (
      <Panel title="So schnell wart ihr">
        <ol className="ranking">
          {state.roundResults.map((result, i) => (
            <li key={result.playerId} className={result.playerId === playerId ? 'me' : undefined}>
              <span className="place">{result.reactionTimeMs === null ? '' : i + 1}</span>
              <span className="grow">{nameOf(result.playerId)}</span>
              {result.reactionTimeMs === null ? (
                <span>{state.falseStarts[result.playerId] ? 'zu früh' : 'nicht getippt'}</span>
              ) : (
                <>
                  <span>{result.reactionTimeMs} ms</span>
                  <span className="points">+{result.points}</span>
                </>
              )}
            </li>
          ))}
        </ol>
      </Panel>
    );
  }

  const [status, title, hint] = isEarly
    ? ['early', 'Zu früh!', 'Diese Runde gibt es keine Punkte.']
    : myTime !== null
      ? ['done', `${myTime} ms`, 'Die anderen tippen noch.']
      : state.signalActive
        ? ['go', 'Jetzt!', 'Tippen!']
        : ['wait', 'Warte…', 'Tippe erst, wenn das Feld grün wird.'];

  return (
    <button
      className="reaction"
      data-state={status}
      // pointerdown statt click: Beim Loslassen wäre die Zeit schon verfälscht
      onPointerDown={() => act('tap', {})}
      onKeyDown={(e) => {
        if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) act('tap', {});
      }}
    >
      {status === 'go' && <GameArt type="reaction_test" size={130} />}
      <strong>{title}</strong>
      <span>{hint}</span>
    </button>
  );
}
