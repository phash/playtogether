/**
 * SessionManager - Ablauf einer Session nach dem Start in der Lobby
 *
 * Countdown -> Spiel -> Ergebnis -> Voting -> Countdown -> ...
 * Endet, wenn der Host die Session beendet oder zu wenige Spieler übrig sind.
 */

import type { GameType, Room, ServerMessage } from '@playtogether/shared';
import { getGameInfo } from '@playtogether/shared';
import type { RoomManager } from './RoomManager.js';
import type { GameManager } from '../games/GameManager.js';
import { VoteManager } from '../games/VoteManager.js';

const COUNTDOWN_SECONDS = 3;
const RESULTS_MS = 7000;
const VOTE_SECONDS = 30;
const VOTE_RESULT_MS = 3000;

/** Alleine lässt sich keines der Spiele spielen */
const MIN_SESSION_PLAYERS = 2;

interface GameEndedData {
  finalScores: Record<string, number>;
  winner: string;
}

interface Session {
  votes: VoteManager;
  timeouts: Set<NodeJS.Timeout>;
}

export class SessionManager {
  private sessions: Map<string, Session> = new Map();

  constructor(
    private rooms: RoomManager,
    private games: GameManager,
    private broadcast: (roomId: string, message: ServerMessage) => void,
    private sendTo: (playerId: string, message: ServerMessage) => void
  ) {}

  /**
   * Startet die Session mit dem in der Lobby gewählten Spiel
   */
  start(room: Room): void {
    this.dispose(room.id);

    const playerNames: Record<string, string> = {};
    for (const [id, player] of room.players) {
      playerNames[id] = player.name;
    }

    const votes = new VoteManager(room.id, [...room.players.keys()], playerNames, (event, data) => {
      this.broadcast(room.id, { type: event, payload: data } as ServerMessage);
      if (event === 'vote_result') {
        const { chosenGame } = data as { chosenGame: { type: GameType } };
        this.schedule(room.id, VOTE_RESULT_MS, () => this.startCountdown(room, chosenGame.type));
      }
    });
    this.sessions.set(room.id, { votes, timeouts: new Set() });

    this.startCountdown(room, room.gameType);
  }

  vote(roomId: string, playerId: string, gameType: GameType): void {
    this.sessions.get(roomId)?.votes.castVote(playerId, gameType);
  }

  getVotes(roomId: string): VoteManager | undefined {
    return this.sessions.get(roomId)?.votes;
  }

  /**
   * Beendet die Session mit der Gesamtwertung
   */
  end(roomId: string): void {
    const votes = this.sessions.get(roomId)?.votes;
    this.broadcast(roomId, {
      type: 'session_ended',
      payload: {
        finalRankings: votes?.getRankings() ?? [],
        gamesPlayed: votes?.getGamesPlayed() ?? 0,
      },
    });
    this.dispose(roomId);
    this.rooms.updateRoomStatus(roomId, 'finished');
  }

  /**
   * Einziger Weg, auf dem ein Spieler den Raum verlässt: bewusst oder
   * nach abgelaufener Grace Period.
   */
  removePlayer(roomId: string, playerId: string): void {
    const result = this.rooms.leaveRoom(playerId);

    if (!result) {
      this.dispose(roomId);
      return;
    }

    const { room, newHostId } = result;
    this.broadcast(roomId, { type: 'player_left', payload: { playerId, newHostId } });

    const session = this.sessions.get(roomId);
    if (!session) return;

    if (room.status === 'starting' && session.votes.getGamesPlayed() === 0) {
      // Noch kein Spiel gespielt: zurück in die Lobby, wenn es nicht mehr reicht
      session.votes.removePlayer(playerId);
      if (room.players.size < room.minPlayers) {
        this.dispose(roomId);
        this.rooms.updateRoomStatus(roomId, 'waiting');
        this.broadcast(roomId, {
          type: 'room_updated',
          payload: { room: this.rooms.getRoomState(room) },
        });
      }
      return;
    }

    if (room.players.size < MIN_SESSION_PLAYERS && (room.status === 'voting' || room.status === 'starting')) {
      session.votes.destroy();
      session.votes.removePlayer(playerId);
      this.end(roomId);
      return;
    }

    session.votes.removePlayer(playerId);
    this.games.removePlayer(roomId, playerId);
  }

  /**
   * Räumt Timer, Voting und laufendes Spiel eines Raums auf
   */
  dispose(roomId: string): void {
    this.games.endGame(roomId);

    const session = this.sessions.get(roomId);
    if (!session) return;

    for (const timeout of session.timeouts) {
      clearTimeout(timeout);
    }
    session.votes.destroy();
    this.sessions.delete(roomId);
  }

  // ---- Ablauf ----

  private startCountdown(room: Room, gameType: GameType): void {
    if (!this.fitsPlayerCount(room, gameType)) {
      this.startVoting(room);
      return;
    }

    this.rooms.updateRoomStatus(room.id, 'starting');
    this.broadcast(room.id, {
      type: 'game_starting',
      payload: { countdown: COUNTDOWN_SECONDS },
    });

    this.schedule(room.id, COUNTDOWN_SECONDS * 1000, () => this.startGame(room, gameType));
  }

  private startGame(room: Room, gameType: GameType): void {
    // Während des Countdowns kann jemand gegangen sein
    if (!this.fitsPlayerCount(room, gameType)) {
      this.startVoting(room);
      return;
    }

    const isFirstGame = this.sessions.get(room.id)?.votes.getGamesPlayed() === 0;
    const gameInfo = getGameInfo(gameType)!;

    room.gameType = gameType;
    this.sessions.get(room.id)?.votes.setLastPlayedGame(gameType);
    this.rooms.updateRoomStatus(room.id, 'playing');

    const engine = this.games.createGameWithSettings(
      room.id,
      gameType,
      [...room.players.keys()],
      isFirstGame
        ? { roundCount: room.settings.roundCount, timePerRound: room.settings.timePerRound }
        : { roundCount: gameInfo.defaultRounds, timePerRound: gameInfo.defaultTime },
      (event, data) => {
        if (event === 'game_ended') {
          this.finishGame(room, data as GameEndedData);
        } else if (event === 'game_state') {
          this.sendGameStates(room);
        } else {
          this.broadcast(room.id, { type: event, payload: data } as ServerMessage);
        }
      }
    );
    engine?.start();
  }

  /** Jeder bekommt seine eigene Sicht, damit verdeckte Eingaben verdeckt bleiben */
  private sendGameStates(room: Room): void {
    for (const playerId of room.players.keys()) {
      const state = this.games.getGameStateFor(room.id, playerId);
      if (state) {
        this.sendTo(playerId, { type: 'game_state', payload: { state } });
      }
    }
  }

  private finishGame(room: Room, data: GameEndedData): void {
    const session = this.sessions.get(room.id);
    this.games.endGame(room.id);
    if (!session) return;

    for (const [id, player] of room.players) {
      session.votes.addPlayer(id, player.name);
    }
    session.votes.addGameScores(data.finalScores);

    this.rooms.updateRoomStatus(room.id, 'results');
    session.votes.emitGameResults(data.finalScores, data.winner);

    this.schedule(room.id, RESULTS_MS, () => this.startVoting(room));
  }

  private startVoting(room: Room): void {
    const session = this.sessions.get(room.id);
    if (!session) return;

    if (room.players.size < MIN_SESSION_PLAYERS) {
      this.end(room.id);
      return;
    }

    this.rooms.updateRoomStatus(room.id, 'voting');
    if (!session.votes.startVoting(VOTE_SECONDS)) {
      this.end(room.id);
    }
  }

  private fitsPlayerCount(room: Room, gameType: GameType): boolean {
    const info = getGameInfo(gameType);
    return !!info && room.players.size >= info.minPlayers && room.players.size <= info.maxPlayers;
  }

  private schedule(roomId: string, delayMs: number, callback: () => void): void {
    const session = this.sessions.get(roomId);
    if (!session) return;

    const timeout = setTimeout(() => {
      session.timeouts.delete(timeout);
      callback();
    }, delayMs);
    session.timeouts.add(timeout);
  }
}
