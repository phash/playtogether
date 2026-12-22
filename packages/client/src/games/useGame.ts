import type { AnyGameState, GameType } from '@playtogether/shared';
import { useGameStore } from '../store/gameStore';

/**
 * Zustand und Aktionen für eine Spielkomponente. GamePage rendert sie nur,
 * wenn Raum, Spieler und passender Spielstand vorhanden sind.
 */
export function useGame<T extends GameType>(_type: T) {
  const { gameState, room, playerId, sendGameAction } = useGameStore();
  const players = room?.players ?? [];

  return {
    state: gameState as Extract<AnyGameState, { type: T }>,
    playerId: playerId ?? '',
    players,
    act: sendGameAction,
    nameOf: (id?: string | null) => players.find((p) => p.id === id)?.name ?? 'Jemand',
  };
}
