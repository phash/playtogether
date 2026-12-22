/**
 * Socket.io Event Handler
 */

import { Server, Socket } from 'socket.io';
import { RoomManager } from '../rooms/RoomManager.js';
import { gameManager } from '../games/GameManager.js';
import { SessionManager } from '../rooms/SessionManager.js';
import type {
  ClientMessage,
  ServerMessage,
  MoodLevel,
  EquippedCosmetics,
  ReactionType,
  MoodyReaction,
  GameType,
} from '@playtogether/shared';
import { generateId } from '@playtogether/shared';

interface SocketData {
  playerId?: string;
  roomId?: string;
  mood?: MoodLevel;
  cosmetics?: EquippedCosmetics;
}

// Track disconnect timers for grace period (playerId -> timer)
const disconnectTimers: Map<string, NodeJS.Timeout> = new Map();

// Track disconnected players' room info for reconnection (playerId -> { roomId, playerName })
const disconnectedPlayers: Map<string, { roomId: string; roomCode: string; playerName: string }> = new Map();

// Grace period before removing a disconnected player (30 seconds)
const DISCONNECT_GRACE_PERIOD_MS = 30_000;

// Verbundener Socket je Spieler: playerId -> löst den Socket vom Spieler
const connections: Map<string, () => void> = new Map();

export function setupSocketHandlers(io: Server, roomManager: RoomManager): void {
  const broadcastToRoom = (roomId: string, message: ServerMessage) => {
    io.to(roomId).emit('message', message);
  };
  // Jeder Spieler hat einen eigenen Socket.io-Raum für persönliche Nachrichten
  const playerChannel = (playerId: string) => `player:${playerId}`;
  const sendToPlayer = (playerId: string, message: ServerMessage) => {
    io.to(playerChannel(playerId)).emit('message', message);
  };
  const sessions = new SessionManager(roomManager, gameManager, broadcastToRoom, sendToPlayer);

  io.on('connection', (socket: Socket) => {
    console.log(`🔌 Neue Verbindung: ${socket.id}`);

    const socketData: SocketData = {};

    const send = (message: ServerMessage) => {
      socket.emit('message', message);
    };

    const sendError = (code: string, message: string) => {
      send({ type: 'error', payload: { code, message } });
    };

    const attach = (roomId: string, playerId: string) => {
      // Ein Socket gehört immer nur zu einem Spieler
      handleLeaveRoom();
      socketData.playerId = playerId;
      socketData.roomId = roomId;
      socket.join([roomId, playerChannel(playerId)]);
      connections.set(playerId, takeOver);
    };

    /** Löst diesen Socket vom Spieler, ohne dass der Spieler den Raum verlässt */
    const detach = () => {
      const { playerId, roomId } = socketData;
      if (!playerId || !roomId) return;
      socketData.playerId = undefined;
      socketData.roomId = undefined;
      socket.leave(playerChannel(playerId));
      socket.leave(roomId);
      connections.delete(playerId);
    };

    /** Derselbe Spieler hat sich über einen anderen Socket verbunden */
    const takeOver = () => {
      detach();
      sendError('SESSION_TAKEN', 'Du spielst in einem anderen Fenster weiter');
    };

    socket.on('message', (message: ClientMessage) => {
      try {
        handleMessage(message);
      } catch (error) {
        console.error('Fehler bei Nachrichtenverarbeitung:', error);
        sendError('INTERNAL_ERROR', 'Ein Fehler ist aufgetreten');
      }
    });

    function handleMessage(message: ClientMessage) {
      switch (message.type) {
        case 'create_room':
          handleCreateRoom(message.payload);
          break;
        case 'join_room':
          handleJoinRoom(message.payload);
          break;
        case 'leave_room':
          handleLeaveRoom();
          break;
        case 'set_ready':
          handleSetReady(message.payload);
          break;
        case 'start_game':
          handleStartGame();
          break;
        case 'game_action':
          handleGameAction(message.payload);
          break;
        case 'update_settings':
          handleUpdateSettings(message.payload);
          break;
        case 'game_vote':
          handleGameVote(message.payload);
          break;
        case 'end_session':
          handleEndSession();
          break;
        case 'moody_update':
          handleMoodyUpdate(message.payload);
          break;
        case 'moody_reaction':
          handleMoodyReaction(message.payload);
          break;
        case 'reconnect':
          handleReconnect(message.payload);
          break;
        default:
          sendError('INVALID_ACTION', 'Unbekannte Aktion');
      }
    }

    function handleCreateRoom(payload: {
      playerName: string;
      gameType: any;
      settings?: any;
      usesReconnectToken?: boolean;
    }) {
      try {
        const { room, playerId } = roomManager.createRoom(
          payload.playerName,
          payload.gameType,
          payload.settings
        );

        room.players.get(playerId)!.requiresToken = payload.usesReconnectToken === true;
        attach(room.id, playerId);

        send({
          type: 'room_created',
          payload: {
            room: roomManager.getRoomState(room),
            playerId,
            reconnectToken: room.players.get(playerId)!.reconnectToken,
          },
        });
      } catch (error) {
        sendError('ROOM_CREATE_FAILED', (error as Error).message);
      }
    }

    function handleJoinRoom(payload: {
      code: string;
      playerName: string;
      usesReconnectToken?: boolean;
    }) {
      try {
        const result = roomManager.joinRoom(
          payload.code.toUpperCase(),
          payload.playerName
        );

        if (!result) {
          sendError('ROOM_NOT_FOUND', 'Raum nicht gefunden');
          return;
        }

        const { room, playerId } = result;

        room.players.get(playerId)!.requiresToken = payload.usesReconnectToken === true;
        attach(room.id, playerId);

        send({
          type: 'room_joined',
          payload: {
            room: roomManager.getRoomState(room),
            playerId,
            reconnectToken: room.players.get(playerId)!.reconnectToken,
          },
        });

        const player = room.players.get(playerId)!;
        socket.to(room.id).emit('message', {
          type: 'player_joined',
          payload: {
            player: roomManager.getPlayerState(player),
          },
        });
      } catch (error) {
        sendError('JOIN_FAILED', (error as Error).message);
      }
    }

    function handleLeaveRoom() {
      if (!socketData.playerId || !socketData.roomId) return;

      // Cancel any pending disconnect timer
      const timer = disconnectTimers.get(socketData.playerId);
      if (timer) {
        clearTimeout(timer);
        disconnectTimers.delete(socketData.playerId);
      }
      disconnectedPlayers.delete(socketData.playerId);

      const { playerId, roomId } = socketData;
      detach();
      sessions.removePlayer(roomId, playerId);
    }

    function handleSetReady(payload: { ready: boolean }) {
      if (!socketData.roomId || !socketData.playerId) return;

      const room = roomManager.getRoom(socketData.roomId);
      if (!room) return;

      const player = room.players.get(socketData.playerId);
      if (!player) return;

      // Persist the ready state
      player.isReady = payload.ready;

      broadcastToRoom(socketData.roomId, {
        type: 'player_updated',
        payload: {
          player: roomManager.getPlayerState(player),
        },
      });
    }

    function handleStartGame() {
      if (!socketData.roomId || !socketData.playerId) return;

      const room = roomManager.getRoom(socketData.roomId);
      if (!room) return;

      if (room.hostId !== socketData.playerId) {
        sendError('NOT_HOST', 'Nur der Host kann das Spiel starten');
        return;
      }

      if (room.players.size < room.minPlayers) {
        sendError(
          'NOT_ENOUGH_PLAYERS',
          `Mindestens ${room.minPlayers} Spieler benötigt`
        );
        return;
      }

      if (room.status !== 'waiting') {
        sendError('GAME_ALREADY_STARTED', 'Das Spiel wurde bereits gestartet');
        return;
      }

      sessions.start(room);
    }

    function handleGameVote(payload: { gameType: GameType }) {
      if (!socketData.roomId || !socketData.playerId) return;

      sessions.vote(socketData.roomId, socketData.playerId, payload.gameType);
    }

    function handleEndSession() {
      if (!socketData.roomId || !socketData.playerId) return;

      const room = roomManager.getRoom(socketData.roomId);
      if (!room) return;

      // Only host can end session
      if (room.hostId !== socketData.playerId) {
        sendError('NOT_HOST', 'Nur der Host kann die Session beenden');
        return;
      }

      sessions.end(socketData.roomId);
    }

    function handleGameAction(payload: { action: string; data: unknown }) {
      if (!socketData.roomId || !socketData.playerId) return;

      const handled = gameManager.handleAction(
        socketData.roomId,
        socketData.playerId,
        payload.action,
        payload.data
      );

      if (!handled) {
        console.log(
          `🎮 Unbehandelte Spielaktion von ${socketData.playerId}: ${payload.action}`
        );
      }
    }

    function handleUpdateSettings(payload: any) {
      if (!socketData.roomId || !socketData.playerId) return;

      const room = roomManager.getRoom(socketData.roomId);
      if (!room) return;

      if (room.hostId !== socketData.playerId) {
        sendError('NOT_HOST', 'Nur der Host kann Einstellungen ändern');
        return;
      }

      roomManager.updateSettings(room, payload);

      broadcastToRoom(socketData.roomId, {
        type: 'room_updated',
        payload: {
          room: roomManager.getRoomState(room),
        },
      });
    }

    // ============================================
    // RECONNECT HANDLER
    // ============================================

    function handleReconnect(payload: { code: string; playerName: string; reconnectToken?: string }) {
      try {
        const room = roomManager.getRoomByCode(payload.code.toUpperCase());
        if (!room) {
          sendError('ROOM_NOT_FOUND', 'Raum nicht gefunden');
          return;
        }

        // Mit Token ist der Spieler eindeutig, auch wenn der alte Socket noch
        // als verbunden gilt. Der Name genügt nur bei Clients ohne Token (Android).
        const reconnectedPlayerId = [...room.players.values()].find((player) =>
          payload.reconnectToken
            ? player.reconnectToken === payload.reconnectToken
            : !player.requiresToken &&
              !player.isConnected &&
              player.name.toLowerCase() === payload.playerName.toLowerCase()
        )?.id;

        if (!reconnectedPlayerId) {
          // No disconnected player found with this name - treat as normal join
          sendError('RECONNECT_FAILED', 'Kein getrennter Spieler gefunden');
          return;
        }

        // Cancel the disconnect timer
        const timer = disconnectTimers.get(reconnectedPlayerId);
        if (timer) {
          clearTimeout(timer);
          disconnectTimers.delete(reconnectedPlayerId);
        }
        disconnectedPlayers.delete(reconnectedPlayerId);

        // Restore the player's connection
        const player = room.players.get(reconnectedPlayerId)!;
        player.isConnected = true;

        if (socketData.playerId !== reconnectedPlayerId) {
          connections.get(reconnectedPlayerId)?.();
          attach(room.id, reconnectedPlayerId);
        }

        console.log(`🔄 ${player.name} hat sich in Raum ${room.code} wiederverbunden`);

        send({
          type: 'room_joined',
          payload: {
            room: roomManager.getRoomState(room),
            playerId: reconnectedPlayerId,
            reconnectToken: player.reconnectToken,
          },
        });

        // Notify others
        socket.to(room.id).emit('message', {
          type: 'player_reconnected',
          payload: {
            playerId: reconnectedPlayerId,
            playerName: player.name,
          },
        });

        // Aktuellen Bildschirm wiederherstellen
        sessions.resume(room, reconnectedPlayerId).forEach(send);
      } catch (error) {
        sendError('RECONNECT_FAILED', (error as Error).message);
      }
    }

    // ============================================
    // MOODY HANDLERS
    // ============================================

    function handleMoodyUpdate(payload: { mood: MoodLevel; cosmetics: EquippedCosmetics }) {
      if (!socketData.roomId || !socketData.playerId) return;

      socketData.mood = payload.mood;
      socketData.cosmetics = payload.cosmetics;

      socket.to(socketData.roomId).emit('message', {
        type: 'moody_updated',
        payload: {
          playerId: socketData.playerId,
          mood: payload.mood,
          cosmetics: payload.cosmetics,
        },
      });
    }

    function handleMoodyReaction(payload: { reactionType: ReactionType; toPlayerId?: string }) {
      if (!socketData.roomId || !socketData.playerId) return;

      const reaction: MoodyReaction = {
        id: generateId(),
        fromPlayerId: socketData.playerId,
        toPlayerId: payload.toPlayerId,
        type: payload.reactionType,
        timestamp: Date.now(),
      };

      broadcastToRoom(socketData.roomId, {
        type: 'moody_reaction_received',
        payload: { reaction },
      });
    }

    // Verbindung getrennt - Grace Period für Reconnection
    socket.on('disconnect', () => {
      console.log(`🔌 Verbindung getrennt: ${socket.id}`);

      if (socketData.playerId && socketData.roomId) {
        const room = roomManager.getRoom(socketData.roomId);
        const player = room?.players.get(socketData.playerId);

        if (room && player) {
          // Mark player as disconnected but keep them in the room
          player.isConnected = false;

          const playerId = socketData.playerId;
          const roomId = socketData.roomId;
          connections.delete(playerId);

          // Store reconnection info
          disconnectedPlayers.set(playerId, {
            roomId: room.id,
            roomCode: room.code,
            playerName: player.name,
          });

          console.log(`⏳ ${player.name} getrennt von Raum ${room.code} - ${DISCONNECT_GRACE_PERIOD_MS / 1000}s Grace Period`);

          // Notify other players about the disconnection
          broadcastToRoom(roomId, {
            type: 'player_disconnected',
            payload: {
              playerId,
              playerName: player.name,
            },
          });

          // Start grace period timer
          const timer = setTimeout(() => {
            disconnectTimers.delete(playerId);
            disconnectedPlayers.delete(playerId);

            // Check if player is still disconnected
            const currentRoom = roomManager.getRoom(roomId);
            const currentPlayer = currentRoom?.players.get(playerId);
            if (currentPlayer && !currentPlayer.isConnected) {
              console.log(`⌛ Grace Period abgelaufen für ${currentPlayer.name} in Raum ${currentRoom!.code}`);
              sessions.removePlayer(roomId, playerId);
            }
          }, DISCONNECT_GRACE_PERIOD_MS);

          disconnectTimers.set(playerId, timer);
        }
      }
    });
  });

  // Periodische Aufräumarbeiten
  setInterval(() => {
    const stats = roomManager.getStats();
    console.log(
      `📊 Stats: ${stats.totalRooms} Räume, ${stats.totalPlayers} Spieler`
    );
  }, 60000);
}
