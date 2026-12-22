import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AVAILABLE_GAMES } from '@playtogether/shared';
import { RoomManager } from '../RoomManager';

let rooms: RoomManager;
beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  rooms = new RoomManager();
});

describe('RoomManager', () => {
  it.each(AVAILABLE_GAMES)('erstellt $name mit den Standardwerten des Spiels (#10)', (game) => {
    const { room } = rooms.createRoom('Anna', game.type);
    expect(room.settings).toMatchObject({ roundCount: game.defaultRounds, timePerRound: game.defaultTime });
    expect(room).toMatchObject({ minPlayers: game.minPlayers, maxPlayers: game.maxPlayers, status: 'waiting' });
  });

  it('übernimmt eigene Einstellungen nur in gültigen Grenzen', () => {
    const { room } = rooms.createRoom('Anna', 'hangman', { roundCount: 3, timePerRound: 1 });
    expect(room.settings).toMatchObject({ roundCount: 3, timePerRound: 3 });
    rooms.updateSettings(room, { roundCount: 0, timePerRound: Infinity, foo: 1 });
    expect(room.settings).toEqual({ isPrivate: true, allowLateJoin: false, roundCount: 1, timePerRound: 3 });
    rooms.updateSettings(room, null);
    expect(room.settings.roundCount).toBe(1);
  });

  it('lehnt unbekannte Spiele ab', () => {
    expect(() => rooms.createRoom('Anna', 'poker' as any)).toThrow('Unbekannter Spieltyp');
  });

  it('findet Räume unabhängig von der Schreibweise des Codes', () => {
    const { room } = rooms.createRoom('Anna', 'quiz_champ');
    expect(rooms.joinRoom(room.code.toLowerCase(), 'Ben')?.room).toBe(room);
    expect(rooms.joinRoom('0000', 'Ben')).toBeNull();
  });

  it('lehnt doppelte Namen, volle Räume und laufende Spiele ab', () => {
    const { room } = rooms.createRoom('Anna', 'gluecksrad');
    expect(() => rooms.joinRoom(room.code, 'ANNA')).toThrow('bereits vergeben');
    for (let i = 2; i <= room.maxPlayers; i++) rooms.joinRoom(room.code, `Spieler ${i}`);
    expect(() => rooms.joinRoom(room.code, 'Zu viel')).toThrow('voll');
    rooms.updateRoomStatus(room.id, 'playing');
    expect(() => rooms.joinRoom(room.code, 'Zu spät')).toThrow('bereits begonnen');
  });

  it('gibt den Host an den Nächsten weiter und löscht leere Räume', () => {
    const { room, playerId } = rooms.createRoom('Anna', 'quiz_champ');
    const ben = rooms.joinRoom(room.code, 'Ben')!.playerId;
    expect(rooms.leaveRoom(playerId)?.newHostId).toBe(ben);
    expect(room.hostId).toBe(ben);
    expect(rooms.leaveRoom(ben)).toBeNull();
    expect(rooms.getRoomByCode(room.code)).toBeUndefined();
  });

  it('gibt das Reconnect-Token nicht an andere weiter', () => {
    const { room, playerId } = rooms.createRoom('Anna', 'quiz_champ');
    const token = room.players.get(playerId)!.reconnectToken;
    expect(token).toBeTruthy();
    expect(JSON.stringify(rooms.getRoomState(room))).not.toContain(token);
  });
});
