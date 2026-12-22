import { useEffect } from 'react';
import { CrossIcon } from '../art/Icons';
import { useGameStore } from '../store/gameStore';

export default function ErrorToast() {
  const error = useGameStore((s) => s.error);
  const clearError = useGameStore((s) => s.clearError);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(clearError, 5000);
      return () => clearTimeout(timer);
    }
  }, [error, clearError]);

  if (!error) return null;

  return (
    <div className="toast" role="alert">
      <span>{error}</span>
      <button className="icon-btn" onClick={clearError} aria-label="Meldung schließen">
        <CrossIcon />
      </button>
    </div>
  );
}
