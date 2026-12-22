import { getGameInfo } from '@playtogether/shared';
import GameArt from '../art/GameArt';
import { Burst } from '../art/Icons';
import { useGameStore } from '../store/gameStore';

/** Countdown vor jedem Spiel einer Session */
export default function Countdown() {
  const countdown = useGameStore((s) => s.countdown);
  const gameType = useGameStore((s) => s.room?.gameType);
  if (!gameType) return null;

  return (
    <div className="screen" data-game={gameType}>
      <div className="column column-center">
        <GameArt type={gameType} size={120} />
        <h1>{getGameInfo(gameType)?.name}</h1>
        <div className="burst" role="timer" aria-label={`Start in ${countdown}`}>
          <Burst color="var(--paper)" />
          <span key={countdown} className="burst-number pop">
            {countdown}
          </span>
        </div>
        <p>{getGameInfo(gameType)?.description}</p>
      </div>
    </div>
  );
}
