/**
 * Zentraler State Store für PlayTogether
 */

import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';
import type {
  RoomState,
  PlayerState,
  GameState,
  ClientMessage,
  ServerMessage,
  GameType,
  RoomSettings,
} from '@playtogether/shared';

interface GameResultsData {
  finalScores: Record<string, number>;
  winner: string;
  winnerName: string;
  rankings: Array<{ playerId: string; playerName: string; score: number; rank: number }>;
  gamesPlayed: number;
}

interface VoteData {
  candidates: Array<{ type: GameType; name: string; icon: string; description: string }>;
  countdownSeconds: number;
  votes: Record<string, number>;
  totalVoters: number;
  votedCount: number;
}

interface VoteResultData {
  chosenGame: { type: GameType; name: string; icon: string };
  voteTally: Record<string, number>;
  wasTiebreak: boolean;
}

interface SessionEndedData {
  finalRankings: Array<{ playerId: string; playerName: string; score: number; rank: number }>;
  gamesPlayed: number;
}

/** Zugang zum laufenden Raum. sessionStorage überlebt den Reload, gilt aber nur für diesen Tab. */
interface SavedSession {
  code: string;
  playerName: string;
  reconnectToken: string;
}

const SESSION_KEY = 'playtogether.session';

function loadSession(): SavedSession | null {
  try {
    const session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null') as SavedSession | null;
    // Ein Einladungslink zu einem anderen Raum geht vor
    const invite = new URLSearchParams(window.location.search).get('join');
    if (invite && invite.toUpperCase() !== session?.code) return null;
    return session;
  } catch {
    return null;
  }
}

function saveSession(session: SavedSession): void {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

function clearSession(): void {
  sessionStorage.removeItem(SESSION_KEY);
}

interface GameStore {
  // Connection
  socket: Socket | null;
  isConnected: boolean;
  /** Wiederverbinden läuft, der Raum ist noch nicht bestätigt */
  isRestoring: boolean;
  connect: () => void;
  disconnect: () => void;

  // Player
  playerId: string | null;
  playerName: string;
  setPlayerName: (name: string) => void;

  // Room
  room: RoomState | null;
  error: string | null;
  clearError: () => void;

  // Game
  gameState: GameState | null;
  countdown: number | null;
  countdownInterval: ReturnType<typeof setInterval> | null;
  timerValue: number | null;

  // Voting system
  gameResultsData: GameResultsData | null;
  voteData: VoteData | null;
  voteResultData: VoteResultData | null;
  sessionEndedData: SessionEndedData | null;
  myVote: GameType | null;

  // Actions
  createRoom: (gameType: GameType, settings?: Partial<RoomSettings>) => void;
  joinRoom: (code: string) => void;
  leaveRoom: () => void;
  setReady: (ready: boolean) => void;
  startGame: () => void;
  sendGameAction: (action: string, data: unknown) => void;
  updateSettings: (settings: Partial<RoomSettings>) => void;
  submitVote: (gameType: GameType) => void;
  endSession: () => void;
}

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

export const useGameStore = create<GameStore>((set, get) => ({
  // Initial state
  socket: null,
  isConnected: false,
  isRestoring: loadSession() !== null,
  playerId: null,
  playerName: localStorage.getItem('playerName') || '',
  room: null,
  error: null,
  gameState: null,
  countdown: null,
  countdownInterval: null,
  timerValue: null,
  gameResultsData: null,
  voteData: null,
  voteResultData: null,
  sessionEndedData: null,
  myVote: null,

  connect: () => {
    if (get().socket) return;

    const socket = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      console.log('🔌 Verbunden mit Server');
      set({ isConnected: true });

      // Nach Verbindungsabbruch oder Reload zurück in den Raum
      const session = loadSession();
      if (session) {
        set({ isRestoring: true });
        const message: ClientMessage = { type: 'reconnect', payload: session };
        socket.emit('message', message);
      }
    });

    socket.on('disconnect', () => {
      console.log('🔌 Verbindung getrennt');
      set({ isConnected: false });
    });

    socket.on('message', (message: ServerMessage) => {
      handleServerMessage(message, set, get);
    });

    set({ socket });
  },

  disconnect: () => {
    const { socket } = get();
    if (socket) {
      socket.disconnect();
      set({ socket: null, isConnected: false });
    }
  },

  setPlayerName: (name: string) => {
    localStorage.setItem('playerName', name);
    set({ playerName: name });
  },

  clearError: () => set({ error: null }),

  createRoom: (gameType: GameType, settings?: Partial<RoomSettings>) => {
    const { socket, playerName } = get();
    if (!socket || !playerName) return;

    const message: ClientMessage = {
      type: 'create_room',
      payload: {
        playerName,
        gameType,
        settings,
        usesReconnectToken: true,
      },
    };
    socket.emit('message', message);
  },

  joinRoom: (code: string) => {
    const { socket, playerName } = get();
    if (!socket || !playerName) return;

    const message: ClientMessage = {
      type: 'join_room',
      payload: {
        code: code.toUpperCase(),
        playerName,
        usesReconnectToken: true,
      },
    };
    socket.emit('message', message);
  },

  leaveRoom: () => {
    const { socket } = get();
    if (!socket) return;

    const message: ClientMessage = { type: 'leave_room' };
    socket.emit('message', message);
    clearSession();
    stopCountdown(set, get);
    set({ room: null, playerId: null, ...EMPTY_SCREENS });
  },

  setReady: (ready: boolean) => {
    const { socket } = get();
    if (!socket) return;

    const message: ClientMessage = {
      type: 'set_ready',
      payload: { ready },
    };
    socket.emit('message', message);
  },

  startGame: () => {
    const { socket } = get();
    if (!socket) return;

    const message: ClientMessage = { type: 'start_game' };
    socket.emit('message', message);
  },

  sendGameAction: (action: string, data: unknown) => {
    const { socket } = get();
    if (!socket) return;

    const message: ClientMessage = {
      type: 'game_action',
      payload: { action, data },
    };
    socket.emit('message', message);
  },

  updateSettings: (settings: Partial<RoomSettings>) => {
    const { socket } = get();
    if (!socket) return;

    const message: ClientMessage = {
      type: 'update_settings',
      payload: settings,
    };
    socket.emit('message', message);
  },

  submitVote: (gameType: GameType) => {
    const { socket } = get();
    if (!socket) return;

    const message: ClientMessage = {
      type: 'game_vote',
      payload: { gameType },
    };
    socket.emit('message', message);
    set({ myVote: gameType });
  },

  endSession: () => {
    const { socket } = get();
    if (!socket) return;

    const message: ClientMessage = { type: 'end_session' };
    socket.emit('message', message);
  },
}));

/** Alles, was zu einem einzelnen Bildschirm der Session gehört */
const EMPTY_SCREENS = {
  gameState: null,
  timerValue: null,
  gameResultsData: null,
  voteData: null,
  voteResultData: null,
  sessionEndedData: null,
  myVote: null,
};

function stopCountdown(set: (state: Partial<GameStore>) => void, get: () => GameStore) {
  const interval = get().countdownInterval;
  if (interval) clearInterval(interval);
  set({ countdown: null, countdownInterval: null });
}

function handleServerMessage(
  message: ServerMessage,
  set: (state: Partial<GameStore>) => void,
  get: () => GameStore
) {
  switch (message.type) {
    case 'room_created':
    case 'room_joined':
      {
        const { room, playerId, reconnectToken } = message.payload;
        const playerName = room.players.find((p) => p.id === playerId)?.name ?? get().playerName;
        saveSession({ code: room.code, playerName, reconnectToken });
        stopCountdown(set, get);
        set({ room, playerId, error: null, isRestoring: false, ...EMPTY_SCREENS });
      }
      break;

    case 'room_updated':
      if (message.payload.room.status === 'waiting') stopCountdown(set, get);
      set({ room: message.payload.room });
      break;

    case 'player_joined': {
      const { room } = get();
      if (room) {
        set({
          room: {
            ...room,
            players: [...room.players, message.payload.player],
          },
        });
      }
      break;
    }

    case 'player_left': {
      const { room } = get();
      if (room) {
        const updatedPlayers = room.players.filter(
          (p) => p.id !== message.payload.playerId
        );

        if (message.payload.newHostId) {
          const hostIndex = updatedPlayers.findIndex(
            (p) => p.id === message.payload.newHostId
          );
          if (hostIndex !== -1) {
            updatedPlayers[hostIndex] = {
              ...updatedPlayers[hostIndex],
              isHost: true,
            };
          }
        }

        set({
          room: {
            ...room,
            players: updatedPlayers,
            hostId: message.payload.newHostId || room.hostId,
          },
        });
      }
      break;
    }

    case 'player_updated': {
      const { room } = get();
      if (room) {
        set({
          room: {
            ...room,
            players: room.players.map((p) =>
              p.id === message.payload.player.id ? message.payload.player : p
            ),
          },
        });
      }
      break;
    }

    case 'player_disconnected':
    case 'player_reconnected': {
      const { room } = get();
      if (room) {
        const isConnected = message.type === 'player_reconnected';
        set({
          room: {
            ...room,
            players: room.players.map((p) =>
              p.id === message.payload.playerId ? { ...p, isConnected } : p
            ),
          },
        });
      }
      break;
    }

    case 'game_starting': {
      stopCountdown(set, get);

      const { countdown, gameType } = message.payload;
      const interval = setInterval(() => {
        const current = get().countdown;
        if (current && current > 1) {
          set({ countdown: current - 1 });
        } else {
          stopCountdown(set, get);
        }
      }, 1000);

      const { room } = get();
      set({
        ...EMPTY_SCREENS,
        countdown,
        countdownInterval: interval,
        room: room && { ...room, gameType, status: 'starting' },
      });
      break;
    }

    case 'game_state': {
      if (get().countdown !== null) stopCountdown(set, get);

      const { state } = message.payload;
      const { room } = get();
      set({
        gameState: state,
        gameResultsData: null,
        // Der Spielstand bestimmt, welches Spiel läuft
        room:
          room && (room.status !== 'playing' || room.gameType !== state.type)
            ? { ...room, gameType: state.type, status: 'playing' }
            : room,
      });
      break;
    }

    case 'game_ended':
      // Just clear game state, don't set finished — results screen will follow
      set({ gameState: null, timerValue: null });
      break;

    case 'game_results':
      set({
        gameResultsData: message.payload,
        gameState: null,
        timerValue: null,
      });
      {
        const currentRoom = get().room;
        if (currentRoom) {
          set({ room: { ...currentRoom, status: 'results' } });
        }
      }
      break;

    case 'vote_start':
      set({
        voteData: {
          candidates: message.payload.candidates,
          countdownSeconds: message.payload.countdownSeconds,
          votes: {},
          totalVoters: 0,
          votedCount: 0,
        },
        gameResultsData: null,
        voteResultData: null,
        myVote: message.payload.myVote ?? null,
      });
      {
        const currentRoom = get().room;
        if (currentRoom) {
          set({ room: { ...currentRoom, status: 'voting' } });
        }
      }
      break;

    case 'vote_update': {
      const { voteData } = get();
      if (voteData) {
        set({
          voteData: {
            ...voteData,
            votes: message.payload.votes,
            totalVoters: message.payload.totalVoters,
            votedCount: message.payload.votedCount,
          },
        });
      }
      break;
    }

    case 'vote_result':
      set({
        voteResultData: message.payload,
        voteData: null,
      });
      break;

    case 'session_ended':
      set({
        sessionEndedData: message.payload,
        gameResultsData: null,
        voteData: null,
        voteResultData: null,
        gameState: null,
        timerValue: null,
      });
      {
        const currentRoom = get().room;
        if (currentRoom) {
          set({ room: { ...currentRoom, status: 'finished' } });
        }
      }
      break;

    case 'timer_tick':
      set({ timerValue: message.payload.timeRemaining });
      break;

    case 'answer_result':
      // Individual answer feedback - can be used by game components
      break;

    case 'answer_confirmed':
      // Player answer confirmed
      break;

    case 'error':
      set({ error: message.payload.message });
      if (get().isRestoring || message.payload.code === 'SESSION_TAKEN') {
        // Der Raum ist weg oder gehört jetzt einem anderen Fenster
        clearSession();
        stopCountdown(set, get);
        set({ isRestoring: false, room: null, playerId: null, ...EMPTY_SCREENS });
      }
      console.error('Server error:', message.payload);
      break;

    // Moody-Nachrichten
    case 'moody_updated': {
      import('./moodyStore').then(({ useMoodyStore }) => {
        useMoodyStore.getState().setPlayerMood(
          message.payload.playerId,
          message.payload.mood,
          message.payload.cosmetics
        );
      });
      break;
    }

    case 'moody_reaction_received': {
      import('./moodyStore').then(({ useMoodyStore }) => {
        useMoodyStore.getState().addIncomingReaction(message.payload.reaction);
      });
      break;
    }
  }
}
