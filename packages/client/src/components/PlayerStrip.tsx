/**
 * PlayerStrip - Wer ist fertig, wer ist am Zug, wer ist weg?
 * Am selben Tisch reicht ein Blick, aus der Ferne ersetzt sie das Zusehen.
 */

import type { AnyGameState, GameState } from '@playtogether/shared';
import { CheckIcon } from '../art/Icons';
import { useGameStore } from '../store/gameStore';
import { Avatar } from '../ui';

type Status = 'done' | 'turn' | 'away' | 'idle';

function getStatus(gameState: GameState, id: string): [Status, string] {
  const state = gameState as AnyGameState;
  const inRound = state.phase === 'active' || state.phase === 'preparation';
  if (!inRound) return ['idle', ''];

  const done = (isDone: boolean): [Status, string] => (isDone ? ['done', 'fertig'] : ['idle', '…']);
  const turn = (isTurn: boolean, label = 'am Zug'): [Status, string] => (isTurn ? ['turn', label] : ['idle', '']);

  switch (state.type) {
    case 'quiz_champ':
      return done(state.answeredPlayers.includes(id));
    case 'entweder_oder':
      return done(state.votedPlayers.includes(id));
    case 'anagramme':
      return done(!!state.solved[id]);
    case 'reaction_test':
      return state.falseStarts[id] ? ['idle', 'zu früh'] : done(state.reactionTimes[id] != null);
    case 'gluecksrad':
      return turn(state.currentPlayerId === id);
    case 'word_guess':
      return turn(state.explainerId === id, 'erklärt');
    case 'emoji_draw':
      return turn(state.drawerId === id, 'malt');
    case 'tic_tac_toe': {
      const match = state.matches[state.currentMatchIndex];
      return turn(!!match && !match.finished && match.currentTurn === id);
    }
    case 'rock_paper_scissors': {
      const match = state.matches[state.currentMatchIndex];
      if (!match || !(id in match.choices)) return ['idle', ''];
      return match.choices[id] ? ['done', 'fertig'] : ['turn', 'am Zug'];
    }
    default:
      return ['idle', ''];
  }
}

export default function PlayerStrip() {
  const { room, gameState, playerId } = useGameStore();
  if (!room || !gameState) return null;

  return (
    <div className="players">
      <ul aria-label="Spieler">
        {room.players.map((player) => {
          const [status, label]: [Status, string] = player.isConnected
            ? getStatus(gameState, player.id)
            : ['away', 'weg'];
          return (
            <li key={player.id} data-status={status} className={player.id === playerId ? 'me' : undefined}>
              <Avatar player={player}>{status === 'done' && <CheckIcon className="mark" />}</Avatar>
              <span className="name">{player.name}</span>
              <span className="score">{gameState.scores[player.id] ?? 0}</span>
              <span className="status">{label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
