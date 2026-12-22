import { getGameInfo } from '@playtogether/shared';
import { useGameStore } from '../store/gameStore';

/** Countdown vor jedem Spiel einer Session */
export default function Countdown() {
  const countdown = useGameStore((s) => s.countdown);
  const gameType = useGameStore((s) => s.room?.gameType);
  const gameInfo = gameType && getGameInfo(gameType);

  return (
    <div
      className="container"
      style={{
        paddingTop: '4rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '80vh',
      }}
    >
      <p className="text-secondary mb-2">Spiel startet in</p>
      <div className="countdown">{countdown}</div>
      {gameInfo && (
        <p className="mt-2" style={{ fontSize: '1.5rem' }}>
          {gameInfo.icon} {gameInfo.name}
        </p>
      )}
    </div>
  );
}
