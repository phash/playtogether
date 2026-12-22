import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Server } from 'socket.io';
import { io as connect, type Socket } from 'socket.io-client';
import type { GameType } from '@playtogether/shared';
import { getGameInfo } from '@playtogether/shared';
import { RoomManager } from '../../rooms/RoomManager';
import { setupSocketHandlers } from '../handlers';

/** Setzt die echte Netzwerk-Kommunikation fort, während die Uhr steht */
const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise((resolve) => setImmediate(resolve));
};

class TestClient {
  messages: Array<{ type: string; payload: any }> = [];
  playerId = '';
  code = '';
  token = '';

  constructor(public socket: Socket, public name: string) {
    socket.on('message', (message) => {
      this.messages.push(message);
      if (message.type === 'room_created' || message.type === 'room_joined') {
        this.playerId = message.payload.playerId;
        this.code = message.payload.room.code;
        this.token = message.payload.reconnectToken;
      }
    });
  }

  send(type: string, payload?: unknown) {
    this.socket.emit('message', { type, payload });
  }
  act(action: string, data: unknown) {
    this.send('game_action', { action, data });
  }
  all(type: string) {
    return this.messages.filter((m) => m.type === type).map((m) => m.payload);
  }
  last(type: string) {
    return this.all(type).at(-1);
  }
  get state() {
    return this.last('game_state')?.state;
  }
}

let http: HttpServer;
let io: Server;
let rooms: RoomManager;
let clients: TestClient[];

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  vi.spyOn(console, 'log').mockImplementation(() => {});
  clients = [];
  rooms = new RoomManager();
  http = createServer();
  // Die gestellte Uhr läuft dem echten Netzwerk davon, Pings kämen immer zu spät
  io = new Server(http, { pingInterval: 1e8, pingTimeout: 1e8 });
  setupSocketHandlers(io, rooms);
  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve));
});

afterEach(async () => {
  clients.forEach((c) => c.socket.disconnect());
  await new Promise((resolve) => io.close(resolve));
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function newClient(name: string): Promise<TestClient> {
  const { port } = http.address() as AddressInfo;
  const socket = connect(`http://127.0.0.1:${port}`, { transports: ['websocket'], reconnection: false, forceNew: true });
  const client = new TestClient(socket, name);
  clients.push(client);
  await new Promise<void>((resolve) => socket.on('connect', resolve));
  return client;
}

/** Lässt die Uhr laufen, bis die Bedingung gilt */
async function until(condition: () => boolean, onStep: () => void = () => {}) {
  for (let i = 0; i < 1500; i++) {
    await flush();
    if (condition()) return;
    onStep();
    await flush();
    vi.advanceTimersByTime(500);
  }
  throw new Error('Bedingung wurde nie erfüllt');
}

async function createRoom(gameType: GameType, names: string[]) {
  const host = await newClient(names[0]);
  host.send('create_room', { playerName: names[0], gameType });
  await until(() => host.code !== '');
  const players = [host];
  for (const name of names.slice(1)) {
    const guest = await newClient(name);
    guest.send('join_room', { code: host.code, playerName: name });
    await until(() => guest.code !== '');
    players.push(guest);
  }
  return players;
}

const status = (client: TestClient) => rooms.getRoomByCode(client.code)?.status;

async function reload(client: TestClient): Promise<TestClient> {
  const { code, name, token } = client;
  client.socket.disconnect();
  await flush();
  const fresh = await newClient(name);
  fresh.send('reconnect', { code, playerName: name, reconnectToken: token });
  await until(() => fresh.all('room_joined').length > 0 || fresh.all('error').length > 0);
  await flush();
  return fresh;
}

describe('Session über Sockets', () => {
  it('spielt mehrere verschiedene Spiele hintereinander (#6, #10, #11)', async () => {
    const [anna, ben] = await createRoom('quiz_champ', ['Anna', 'Ben']);
    anna.send('start_game');

    const games: GameType[] = ['quiz_champ', 'rock_paper_scissors', 'hangman'];
    for (const [index, type] of games.entries()) {
      await until(() => anna.all('game_starting').length === index + 1);
      expect(ben.last('game_starting')).toEqual({ countdown: 3, gameType: type });

      await until(() => ben.state?.type === type);
      expect(ben.state.totalRounds).toBe(getGameInfo(type)!.defaultRounds);
      expect(ben.state.timeLimit).toBe(getGameInfo(type)!.defaultTime);

      await until(
        () => status(anna) === 'voting',
        () => {
          for (const player of [anna, ben]) {
            if (player.state?.type !== type || player.state.phase !== 'active') continue;
            if (type === 'quiz_champ') player.act('answer', { answerIndex: 1 });
            if (type === 'rock_paper_scissors') player.act('choose', { choice: player === anna ? 'rock' : 'paper' });
            if (type === 'hangman') player.act('solve', { word: 'falsch' });
          }
        }
      );
      expect(ben.last('game_results').gamesPlayed).toBe(index + 1);

      const next = games[index + 1];
      if (next) {
        await until(() => ben.all('vote_start').length === index + 1);
        anna.send('game_vote', { gameType: next });
        ben.send('game_vote', { gameType: next });
      }
    }

    const ranking = ben.last('game_results').rankings;
    expect(ranking.reduce((sum: number, r: any) => sum + r.score, 0)).toBeGreaterThan(0);

    anna.send('end_session');
    await until(() => ben.all('session_ended').length === 1);
    expect(ben.last('session_ended')).toEqual({ finalRankings: ranking, gamesPlayed: 3 });
    expect([...anna.all('error'), ...ben.all('error')]).toEqual([]);
  });

  it('schickt keinem Spieler die Antwort eines anderen', async () => {
    const [anna, ben] = await createRoom('quiz_champ', ['Anna', 'Ben']);
    anna.send('start_game');
    await until(() => ben.state?.phase === 'active');
    anna.act('answer', { answerIndex: 2 });
    await until(() => ben.state.answeredPlayers.length === 1);

    expect(anna.state.playerAnswers[anna.playerId]).toBe(2);
    expect(ben.state.playerAnswers[anna.playerId]).toBeNull();
  });

  it('ignoriert ungültige Einstellungen', async () => {
    const [anna] = await createRoom('anagramme', ['Anna', 'Ben']);
    anna.send('update_settings', { roundCount: 100000, timePerRound: 'x', hostId: 'evil' });
    await until(() => anna.all('room_updated').length === 1);
    expect(anna.last('room_updated').room.settings).toEqual({
      isPrivate: true,
      allowLateJoin: false,
      roundCount: 20,
      timePerRound: 30,
    });
  });
});

describe('Neu laden (#8)', () => {
  it('kommt in Lobby, Countdown, Spiel, Ergebnis, Voting und Session-Ende zurück', async () => {
    let [anna, ben] = await createRoom('quiz_champ', ['Anna', 'Ben']);
    const benId = ben.playerId;

    ben = await reload(ben);
    expect(ben.playerId).toBe(benId);
    expect(ben.last('room_joined').room.status).toBe('waiting');
    expect(anna.all('player_reconnected')).toHaveLength(1);

    anna.send('start_game');
    await until(() => status(anna) === 'starting');
    ben = await reload(ben);
    expect(ben.last('game_starting')).toEqual({ countdown: 3, gameType: 'quiz_champ' });

    await until(() => ben.state?.phase === 'active');
    ben.act('answer', { answerIndex: 3 });
    await until(() => ben.state.answeredPlayers.length === 1);
    ben = await reload(ben);
    expect(ben.state.playerAnswers[benId]).toBe(3);

    await until(() => status(anna) === 'results');
    ben = await reload(ben);
    expect(ben.last('game_results').gamesPlayed).toBe(1);

    await until(() => status(anna) === 'voting');
    ben.send('game_vote', { gameType: 'hangman' });
    await until(() => anna.last('vote_update')?.votedCount === 1);
    vi.advanceTimersByTime(10_000);
    ben = await reload(ben);
    expect(ben.last('vote_start')).toMatchObject({ countdownSeconds: 20, myVote: 'hangman' });

    anna.send('game_vote', { gameType: 'hangman' });
    await until(() => anna.all('vote_result').length === 1);
    ben = await reload(ben);
    expect(ben.last('vote_result').chosenGame.type).toBe('hangman');

    anna.send('end_session');
    await until(() => status(anna) === 'finished');
    ben = await reload(ben);
    expect(ben.last('session_ended').gamesPlayed).toBe(1);
  });

  it('übernimmt den Platz, auch wenn die alte Verbindung noch offen ist', async () => {
    const [anna, ben] = await createRoom('quiz_champ', ['Anna', 'Ben']);
    const again = await newClient('Ben');
    again.send('reconnect', { code: ben.code, playerName: 'Ben', reconnectToken: ben.token });
    await until(() => again.playerId === ben.playerId);
    expect(ben.last('error').code).toBe('SESSION_TAKEN');

    ben.socket.disconnect();
    await flush();
    vi.advanceTimersByTime(60_000);
    await flush();
    expect(rooms.getRoomByCode(anna.code)!.players.size).toBe(2);
  });

  it('lehnt ein falsches Token ab', async () => {
    const [, ben] = await createRoom('quiz_champ', ['Anna', 'Ben']);
    ben.token = 'falsch';
    const fresh = await reload(ben);
    expect(fresh.last('error').code).toBe('RECONNECT_FAILED');
  });

  it('lässt den Namen nur bei Clients ohne Token gelten', async () => {
    const [anna] = await createRoom('quiz_champ', ['Anna']);
    for (const [name, usesReconnectToken] of [['Web', true], ['Android', undefined]] as const) {
      const player = await newClient(name);
      player.send('join_room', { code: anna.code, playerName: name, usesReconnectToken });
      await until(() => player.code !== '');
      player.token = undefined as any;
      const again = await reload(player);
      expect(again.playerId).toBe(usesReconnectToken ? '' : player.playerId);
      expect(again.token).toEqual(usesReconnectToken ? '' : expect.any(String));
    }
  });

  it('gibt den Platz nach der Grace Period frei und hält den Server am Leben (#1)', async () => {
    const [anna, ben] = await createRoom('quiz_champ', ['Anna', 'Ben']);
    anna.send('start_game');
    await until(() => status(anna) === 'results');
    ben.socket.disconnect();
    await until(() => anna.all('session_ended').length === 1);
    expect(status(anna)).toBe('finished');
    const late = await reload(ben);
    expect(late.last('error').code).toBe('RECONNECT_FAILED');
  });
});

describe('Verlassen', () => {
  it('trennt einen Socket vom alten Raum, wenn er einen neuen aufmacht', async () => {
    const [anna, ben] = await createRoom('quiz_champ', ['Anna', 'Ben']);
    const oldCode = anna.code;
    ben.send('create_room', { playerName: 'Ben', gameType: 'hangman' });
    await until(() => anna.all('player_left').length === 1);
    expect(rooms.getRoomByCode(oldCode)!.players.size).toBe(1);
  });

  it('nimmt die Stimme eines Gegangenen aus dem Voting', async () => {
    const [anna, ben, cleo] = await createRoom('quiz_champ', ['Anna', 'Ben', 'Cleo']);
    anna.send('start_game');
    await until(() => status(anna) === 'voting');
    anna.send('game_vote', { gameType: 'hangman' });
    ben.send('game_vote', { gameType: 'hangman' });
    await until(() => anna.last('vote_update')?.votedCount === 2);
    cleo.send('leave_room');
    await until(() => anna.all('vote_result').length === 1);
    expect(anna.last('vote_result').chosenGame.type).toBe('hangman');
  });
});
