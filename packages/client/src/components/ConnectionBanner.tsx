import { useGameStore } from '../store/gameStore';

export default function ConnectionBanner() {
  const isConnected = useGameStore((s) => s.isConnected);
  const room = useGameStore((s) => s.room);

  if (isConnected || !room) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        background: 'var(--error)',
        color: 'white',
        textAlign: 'center',
        padding: '0.5rem',
        fontSize: '0.875rem',
        fontWeight: 600,
      }}
    >
      Verbindung unterbrochen — versuche neu zu verbinden...
    </div>
  );
}
