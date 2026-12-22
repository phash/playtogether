import { useGameStore } from '../store/gameStore';

/** Restzeit der laufenden Runde, gemessen am Zeitlimit des laufenden Spiels */
export default function TimerBar() {
  const timeLimit = useGameStore((s) => s.gameState?.timeLimit);
  const timerValue = useGameStore((s) => s.timerValue);
  if (!timeLimit) return null;

  const percent = Math.min(100, Math.max(0, ((timerValue ?? timeLimit) / timeLimit) * 100));
  const color = percent > 60 ? 'var(--success)' : percent > 30 ? 'var(--warning)' : 'var(--error)';

  return (
    <div className="timer-bar">
      <div className="timer-bar-fill" style={{ width: `${percent}%`, background: color }} />
    </div>
  );
}
