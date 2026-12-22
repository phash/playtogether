import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameType, Room } from '@playtogether/shared';
import { GameManager } from '../../games/GameManager';
import { RoomManager } from '../RoomManager';
import { SessionManager } from '../SessionManager';

let rooms: RoomManager;
let games: GameManager;
let sessions: SessionManager;
let sent: Array<{ type: string; payload: any }>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  rooms = new RoomManager();
  games = new GameManager();
  sent = [];
  const record = (_to: string, message: unknown) => {
    sent.push(structuredClone(message) as any);
  };
  sessions = new SessionManager(rooms, games, record, record);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setup(gameType: GameType, count: number): { room: Room; ids: string[] } {
  const { room, playerId } = rooms.createRoom('Spieler 1', gameType);
  const ids = [playerId];
  for (let i = 2; i <= count; i++) {
    ids.push(rooms.joinRoom(room.code, `Spieler ${i}`)!.playerId);
  }
  sessions.start(room);
  return { room, ids };
}

const of = (type: string) => sent.filter((m) => m.type === type).map((m) => m.payload);

/** Lässt das laufende Spiel über Timeouts zu Ende gehen */
function playUntil(room: Room, status: Room['status']): void {
  for (let i = 0; i < 5000 && room.status !== status; i++) vi.advanceTimersByTime(500);
  expect(room.status).toBe(status);
}

describe('zu wenige Spieler (#1)', () => {
  it('beendet die Session statt abzustürzen, wenn im Ergebnis nur einer bleibt', () => {
    const { room, ids } = setup('quiz_champ', 2);
    playUntil(room, 'results');
    sessions.removePlayer(room.id, ids[1]);
    vi.advanceTimersByTime(60_000);

    expect(room.status).toBe('finished');
    expect(of('vote_start')).toHaveLength(0);
    expect(of('session_ended')[0].finalRankings.map((r: any) => r.playerId)).toEqual([ids[0]]);
  });

  it('beendet die Session, wenn beim Voting nur einer bleibt', () => {
    const { room, ids } = setup('quiz_champ', 2);
    playUntil(room, 'voting');
    sessions.vote(room.id, ids[0], 'tic_tac_toe');
    sessions.removePlayer(room.id, ids[1]);

    expect(room.status).toBe('finished');
    vi.advanceTimersByTime(60_000);
    expect(of('vote_result')).toHaveLength(0);
    expect(of('session_ended')).toHaveLength(1);
  });

  it('beendet das Spiel mit Ergebnis und danach die Session, wenn im Spiel nur einer bleibt', () => {
    const { room, ids } = setup('quiz_champ', 2);
    vi.advanceTimersByTime(3000);
    sessions.removePlayer(room.id, ids[0]);

    expect(room.status).toBe('results');
    expect(of('player_left')[0]).toEqual({ playerId: ids[0], newHostId: ids[1] });
    vi.advanceTimersByTime(7000);
    expect(room.status).toBe('finished');
  });

  it('geht zurück in die Lobby, wenn beim ersten Countdown zu viele gehen', () => {
    const { room, ids } = setup('entweder_oder', 3);
    sessions.removePlayer(room.id, ids[2]);

    expect(room.status).toBe('waiting');
    expect(of('room_updated')[0].room.status).toBe('waiting');
    vi.advanceTimersByTime(10_000);
    expect(room.status).toBe('waiting');
    expect(of('game_state')).toHaveLength(0);
  });

  it('stimmt neu ab, wenn das gewählte Spiel nicht mehr zur Spielerzahl passt', () => {
    const { room, ids } = setup('quiz_champ', 3);
    playUntil(room, 'voting');
    ids.forEach((id) => sessions.vote(room.id, id, 'entweder_oder'));
    expect(of('vote_result')[0].chosenGame.type).toBe('entweder_oder');
    sessions.removePlayer(room.id, ids[2]);
    vi.advanceTimersByTime(3000);

    expect(room.status).toBe('voting');
    expect(of('vote_start')[1].candidates.map((c: any) => c.type)).not.toContain('entweder_oder');
  });
});

describe('Ablauf', () => {
  it('bietet zu zweit mehrere Spiele an (#2)', () => {
    const { room } = setup('quiz_champ', 2);
    playUntil(room, 'voting');
    expect(of('vote_start')[0].candidates.length).toBeGreaterThanOrEqual(2);
  });

  it('wartet beim Voting nicht auf Gegangene (#7)', () => {
    const { room, ids } = setup('quiz_champ', 3);
    playUntil(room, 'voting');
    sessions.vote(room.id, ids[0], 'hangman');
    sessions.vote(room.id, ids[1], 'hangman');
    expect(of('vote_result')).toHaveLength(0);
    sessions.removePlayer(room.id, ids[2]);
    expect(of('vote_result')[0].chosenGame.type).toBe('hangman');
  });

  it('startet nach dem Voting das gewählte Spiel und summiert die Punkte', () => {
    const { room, ids } = setup('quiz_champ', 2);
    playUntil(room, 'voting');
    ids.forEach((id) => sessions.vote(room.id, id, 'rock_paper_scissors'));
    vi.advanceTimersByTime(6000);

    expect(room.status).toBe('playing');
    expect(room.gameType).toBe('rock_paper_scissors');
    expect(games.getGameState(room.id)?.type).toBe('rock_paper_scissors');
    playUntil(room, 'results');
    expect(of('game_results')[1].gamesPlayed).toBe(2);
  });

  it('startet nach dem Ende der Session kein Spiel mehr', () => {
    const { room } = setup('quiz_champ', 2);
    playUntil(room, 'results');
    sessions.end(room.id);
    vi.advanceTimersByTime(120_000);
    expect(room.status).toBe('finished');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('räumt auf, wenn der Letzte geht', () => {
    const { room, ids } = setup('quiz_champ', 2);
    vi.advanceTimersByTime(3000);
    ids.forEach((id) => sessions.removePlayer(room.id, id));
    expect(rooms.getStats()).toEqual({ totalRooms: 0, totalPlayers: 0 });
    expect(games.getStats().activeGames).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});
