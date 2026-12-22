import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameType } from '@playtogether/shared';
import { AVAILABLE_GAMES } from '@playtogether/shared';
import { startEngine } from './helpers';

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const ALL_TYPES: GameType[] = AVAILABLE_GAMES.map((g) => g.type);

describe('Spieler geht während des Spiels', () => {
  it.each(ALL_TYPES)('%s endet sofort, wenn nur noch einer übrig ist', (type) => {
    const game = startEngine(type, ['a', 'b']);
    game.engine.removePlayer('b');

    expect(game.ended().winners).toEqual(['a']);
    expect(Object.keys(game.ended().finalScores)).toEqual(['a']);
    vi.advanceTimersByTime(600_000);
    expect(game.count('game_ended')).toBe(1);
  });

  it.each(ALL_TYPES.filter((t) => t !== 'gluecksrad'))(
    '%s läuft ohne den Spieler bis zum Ende weiter',
    (type) => {
      for (const leaver of ['a', 'b', 'c', 'd']) {
        const game = startEngine(type, ['a', 'b', 'c', 'd'], { roundCount: 3, timePerRound: 5 });
        vi.advanceTimersByTime(1000);
        game.engine.removePlayer(leaver);
        vi.advanceTimersByTime(2_000_000);

        expect(game.count('game_ended')).toBe(1);
        expect(game.ended().finalScores).not.toHaveProperty(leaver);
        expect(game.ended().winners).not.toContain(leaver);
      }
    }
  );

  it.each(ALL_TYPES)('%s verkraftet Weggang zu jedem Zeitpunkt', (type) => {
    for (let ms = 0; ms < 40_000; ms += 700) {
      const game = startEngine(type, ['a', 'b', 'c', 'd', 'e'], { roundCount: 3, timePerRound: 4 });
      vi.advanceTimersByTime(ms);
      game.engine.removePlayer('c');
      vi.advanceTimersByTime(1500);
      game.engine.removePlayer('a');
      vi.advanceTimersByTime(3000);
      game.engine.removePlayer('e');
      vi.advanceTimersByTime(3000);
      game.engine.removePlayer('b');
      expect(game.count('game_ended')).toBe(1);
    }
  });

  it('Quiz Champ löst auf, sobald alle Übrigen geantwortet haben', () => {
    const game = startEngine('quiz_champ', ['a', 'b', 'c']);
    game.act('a', 'answer', { answerIndex: 0 });
    game.act('b', 'answer', { answerIndex: 0 });
    expect(game.state().phase).toBe('active');
    game.engine.removePlayer('c');
    expect(game.state().phase).toBe('reveal');
  });

  it('Entweder/Oder löst auf, sobald alle Übrigen abgestimmt haben', () => {
    const game = startEngine('entweder_oder', ['a', 'b', 'c']);
    game.act('a', 'vote', { choice: 'A' });
    game.act('b', 'vote', { choice: 'A' });
    game.engine.removePlayer('c');
    expect(game.state().phase).toBe('reveal');
    expect(game.state().results.total).toBe(2);
  });

  it('Reaktions-Test wertet aus, sobald alle Übrigen reagiert haben', () => {
    const game = startEngine('reaction_test', ['a', 'b', 'c']);
    vi.advanceTimersByTime(5000);
    game.act('a', 'tap');
    game.act('b', 'tap');
    game.engine.removePlayer('c');
    expect(game.state().phase).toBe('reveal');
  });

  it('Glücksrad gibt den Zug an den Nächsten weiter', () => {
    const game = startEngine('gluecksrad', ['a', 'b', 'c']);
    const [first, second] = game.state().playerOrder;
    game.engine.removePlayer(first);
    expect(game.state().currentPlayerId).toBe(second);
    expect(game.state().canSpin).toBe(true);
  });

  it('Glücksrad lässt den Zug unberührt, wenn ein anderer geht', () => {
    const game = startEngine('gluecksrad', ['a', 'b', 'c']);
    const [first, second] = game.state().playerOrder;
    vi.advanceTimersByTime(20_000);
    expect(game.state().currentPlayerId).toBe(second);
    game.engine.removePlayer(first);
    expect(game.state().currentPlayerId).toBe(second);
  });

  it.each(['tic_tac_toe', 'rock_paper_scissors'] as const)(
    '%s: der Gegner gewinnt das laufende Match',
    (type) => {
      const game = startEngine(type, ['a', 'b', 'c', 'd'], { roundCount: 3, timePerRound: 10 });
      const { player1, player2 } = game.state().matches[0];
      game.engine.removePlayer(player1);
      expect(game.state().matches[0]).toMatchObject({ finished: true, winner: player2 });
      expect(game.state().scores[player2]).toBe(100);
      vi.advanceTimersByTime(2000);
      expect(game.state().currentMatchIndex).toBe(1);
    }
  );

  it.each([
    ['word_guess', 'explainerId'],
    ['emoji_draw', 'drawerId'],
  ] as const)('%s: ohne Erklärer endet die Runde, danach ist der Nächste dran', (type, role) => {
    const game = startEngine(type, ['a', 'b', 'c', 'd'], { roundCount: 3, timePerRound: 60 });
    expect(game.state()[role]).toBe('a');
    game.engine.removePlayer('a');
    expect(game.state().phase).toBe('reveal');
    vi.advanceTimersByTime(3000);
    expect(game.state()[role]).toBe('b');
  });
});
