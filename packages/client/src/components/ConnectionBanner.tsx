import { useGameStore } from '../store/gameStore';

export default function ConnectionBanner() {
  const isConnected = useGameStore((s) => s.isConnected);
  const room = useGameStore((s) => s.room);

  if (isConnected || !room) return null;

  return (
    <div className="banner" role="alert">
      Verbindung weg. Wir verbinden dich neu, dein Platz bleibt 30 Sekunden frei.
    </div>
  );
}
