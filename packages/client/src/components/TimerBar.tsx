import { useGameStore } from '../store/gameStore';

/** Restzeit der laufenden Runde, gemessen am Zeitlimit des laufenden Spiels */
export default function TimerBar() {
  const timeLimit = useGameStore((s) => s.gameState?.timeLimit);
  const timerValue = useGameStore((s) => s.timerValue);
  if (!timeLimit) return null;

  const seconds = timerValue ?? timeLimit;
  const share = Math.min(1, Math.max(0, seconds / timeLimit));

  return (
    <div className="timer" role="timer" aria-label={`Noch ${seconds} Sekunden`} data-low={share <= 0.3}>
      <div className="timer-track">
        <div className="timer-fill" style={{ transform: `scaleX(${share})` }} />
      </div>
      <span className="timer-value" aria-hidden="true">
        {seconds}
      </span>
    </div>
  );
}
