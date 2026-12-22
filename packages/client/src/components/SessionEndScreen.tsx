/**
 * SessionEndScreen - Endstand der ganzen Session
 */

import { useNavigate } from 'react-router-dom';
import { Burst, CrownIcon } from '../art/Icons';
import { useGameStore } from '../store/gameStore';
import { joinNames, Panel, Ranking } from '../ui';

export default function SessionEndScreen() {
  const navigate = useNavigate();
  const { sessionEndedData, playerId, leaveRoom } = useGameStore();
  if (!sessionEndedData) return null;

  const { finalRankings, gamesPlayed } = sessionEndedData;
  const winners = finalRankings.filter((entry) => entry.rank === 1);

  const getTitle = () => {
    if (winners.length === 0) return 'Die Session ist vorbei';
    if (winners.length > 1) return `Unentschieden! ${joinNames(winners.map((w) => w.playerName))} teilen sich den Sieg.`;
    const [winner] = winners;
    return winner.playerId === playerId
      ? 'Du hast die Session gewonnen!'
      : `${winner.playerName} hat die Session gewonnen!`;
  };

  const handleBack = () => {
    leaveRoom();
    navigate('/');
  };

  return (
    <div className="column">
      <div className="center" style={{ display: 'grid', justifyItems: 'center' }}>
        <div className="burst pop" aria-hidden="true">
          <Burst color="var(--paper)" />
          <CrownIcon size={130} />
        </div>
        <h1>{getTitle()}</h1>
      </div>

      {winners.length > 0 && (
        <Panel title={gamesPlayed === 1 ? 'Endstand nach einem Spiel' : `Endstand nach ${gamesPlayed} Spielen`}>
          <Ranking entries={finalRankings} playerId={playerId} />
        </Panel>
      )}

      <button className="btn btn-main" onClick={handleBack}>
        Zur Startseite
      </button>
    </div>
  );
}
