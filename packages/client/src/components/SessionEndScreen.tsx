/**
 * SessionEndScreen - Endstand der ganzen Session
 */

import { useNavigate } from 'react-router-dom';
import { Burst, CrownIcon } from '../art/Icons';
import { useGameStore } from '../store/gameStore';
import { Panel, Ranking } from '../ui';

export default function SessionEndScreen() {
  const navigate = useNavigate();
  const { sessionEndedData, playerId, leaveRoom } = useGameStore();
  if (!sessionEndedData) return null;

  const { finalRankings, gamesPlayed } = sessionEndedData;
  const winner = finalRankings[0];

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
        <h1>
          {!winner
            ? 'Die Session ist vorbei'
            : winner.playerId === playerId
              ? 'Du hast die Session gewonnen!'
              : `${winner.playerName} hat die Session gewonnen!`}
        </h1>
      </div>

      {winner && (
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
