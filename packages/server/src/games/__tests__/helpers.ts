import type { GameType } from '@playtogether/shared';
import type { BaseGameEngine } from '../BaseGameEngine.js';
import { GameManager } from '../GameManager.js';

export interface RecordedEvent {
  event: string;
  data: any;
}

/**
 * Startet eine Engine über den GameManager und zeichnet alle Events auf.
 * States werden kopiert, wie es beim Versand über den Socket auch passiert.
 */
export function startEngine(
  gameType: GameType,
  playerIds: string[],
  settings: { roundCount: number; timePerRound: number } = { roundCount: 2, timePerRound: 20 },
  playedQuestions?: Set<string>
) {
  const events: RecordedEvent[] = [];
  const manager = new GameManager();
  const engine = manager.createGameWithSettings('room', gameType, playerIds, settings, (event, data) => {
    events.push({ event, data: structuredClone(data) });
  }, playedQuestions) as BaseGameEngine;
  engine.start();

  return {
    engine,
    events,
    act: (playerId: string, action: string, data: unknown = {}) =>
      engine.handleAction({ playerId, action, data }),
    // Tests greifen auf spielspezifische Felder zu
    state: () => structuredClone(engine.getState()) as any,
    ended: () => events.find((e) => e.event === 'game_ended')?.data,
    count: (event: string) => events.filter((e) => e.event === event).length,
  };
}
