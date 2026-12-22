/**
 * ResultsScreen - Sieger und Gesamtwertung nach jedem Spiel
 */

import GameArt from '../art/GameArt';
import { Burst } from '../art/Icons';
import { useGameStore } from '../store/gameStore';
import { joinNames, Panel, Ranking } from '../ui';

export default function ResultsScreen() {
  const { gameResultsData, playerId, room, endSession } = useGameStore();
  if (!gameResultsData || !room) return null;

  const { winners, finalScores, rankings, gamesPlayed } = gameResultsData;
  const names = winners.map((id) => rankings.find((r) => r.playerId === id)?.playerName ?? 'Spieler');
  const isTie = winners.length > 1;

  return (
    <div className="column">
      <div className="center" style={{ display: 'grid', justifyItems: 'center' }}>
        <div className="burst pop" aria-hidden="true">
          <Burst color="var(--paper)" />
          <GameArt type={room.gameType} size={130} />
        </div>
        <h1>{isTie ? 'Unentschieden!' : winners[0] === playerId ? 'Du gewinnst!' : `${names[0]} gewinnt!`}</h1>
        <p>{isTie && `${joinNames(names)}: je `}
          {finalScores[winners[0]] ?? 0} Punkte in diesem Spiel</p>
      </div>

      <Panel title={gamesPlayed === 1 ? 'Stand nach dem ersten Spiel' : `Stand nach ${gamesPlayed} Spielen`}>
        <Ranking entries={rankings} playerId={playerId} />
      </Panel>

      <p className="center">Gleich stimmt ihr über das nächste Spiel ab.</p>
      {room.hostId === playerId && (
        <button className="btn" onClick={endSession}>
          Session beenden
        </button>
      )}
    </div>
  );
}
