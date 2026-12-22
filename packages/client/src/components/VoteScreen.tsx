/**
 * VoteScreen - Spieler stimmen über das nächste Spiel ab
 */

import { useEffect, useState } from 'react';
import GameArt from '../art/GameArt';
import { CheckIcon } from '../art/Icons';
import { useGameStore } from '../store/gameStore';

export default function VoteScreen() {
  const { voteData, voteResultData, myVote, submitVote, playerId, room, endSession } = useGameStore();
  const [countdown, setCountdown] = useState(voteData?.countdownSeconds ?? 0);

  useEffect(() => {
    if (!voteData) return;
    setCountdown(voteData.countdownSeconds);

    const interval = setInterval(() => {
      setCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearInterval(interval);
  }, [voteData?.countdownSeconds]);

  if (voteResultData) {
    const { chosenGame, wasTiebreak } = voteResultData;
    return (
      <div className="column column-center" role="status">
        <GameArt type={chosenGame.type} size={180} className="pop" />
        <h1>{chosenGame.name}</h1>
        <p>{wasTiebreak ? 'Das Los hat entschieden.' : 'Das wollte die Mehrheit.'}</p>
      </div>
    );
  }

  if (!voteData) return null;

  const { candidates, votes, totalVoters, votedCount } = voteData;

  return (
    <div className="column">
      <div className="row row-between">
        <h1>Was spielt ihr als Nächstes?</h1>
        <span className="timer-value" role="timer" aria-label={`Noch ${countdown} Sekunden`}>
          {countdown}
        </span>
      </div>
      <p role="status">
        {votedCount > 0 ? `${votedCount} von ${totalVoters} haben abgestimmt.` : 'Tippt auf euer Wunschspiel.'}
      </p>

      <div className="games">
        {candidates.map((game) => {
          const count = votes[game.type] || 0;
          return (
            <button
              key={game.type}
              className="game-card"
              data-game={game.type}
              aria-pressed={myVote === game.type}
              onClick={() => submitVote(game.type)}
            >
              <GameArt type={game.type} />
              <strong>{game.name}</strong>
              <small>{game.description}</small>
              {count > 0 && (
                <span className="tag tag-strong">
                  {count} {count === 1 ? 'Stimme' : 'Stimmen'}
                </span>
              )}
              {myVote === game.type && <CheckIcon size={30} className="mark" />}
            </button>
          );
        })}
      </div>

      {room?.hostId === playerId && (
        <button className="btn" onClick={endSession}>
          Session beenden
        </button>
      )}
    </div>
  );
}
