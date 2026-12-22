/**
 * TicTacToeGame - Tic Tac Toe, ab drei Spielern als Turnier
 */

import type { TicTacToeMatch } from '@playtogether/shared';
import { MarkArt } from '../art/GameArt';
import TimerBar from '../components/TimerBar';
import { Balloon, Bracket } from '../ui';
import { useGame } from './useGame';

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function getWinLine({ board, winner }: TicTacToeMatch): number[] {
  if (!winner) return [];
  return WIN_LINES.find((cells) => cells.every((i) => board[i] === winner)) ?? [];
}

export default function TicTacToeGame() {
  const { state, playerId, act, nameOf } = useGame('tic_tac_toe');
  const match = state.matches[state.currentMatchIndex];
  if (!match) return null;

  const isMyTurn = match.currentTurn === playerId && !match.finished;
  const winLine = getWinLine(match);
  const markOf = (id: string) => (id === match.player1 ? 'X' : 'O');

  const getMessage = () => {
    if (match.finished) {
      if (!match.winner) return 'Unentschieden!';
      return match.winner === playerId ? 'Du gewinnst! +100' : `${nameOf(match.winner)} gewinnt!`;
    }
    return isMyTurn ? 'Du bist am Zug.' : `${nameOf(match.currentTurn)} ist am Zug.`;
  };

  return (
    <>
      <TimerBar />
      <Balloon game="tic_tac_toe">
        <h2>{getMessage()}</h2>
      </Balloon>

      <div className="versus">
        {[match.player1, match.player2].map((id, i) => (
          <div key={id} style={{ order: i * 2 }}>
            <strong>{nameOf(id)}</strong>
            <MarkArt mark={markOf(id)} size={34} />
          </div>
        ))}
        <span className="vs" style={{ order: 1 }}>gegen</span>
      </div>

      <div className="board" role="group" aria-label="Spielfeld">
        {match.board.map((cell, i) => (
          <button
            key={i}
            data-win={winLine.includes(i)}
            disabled={!isMyTurn || cell !== null}
            aria-label={`Reihe ${Math.floor(i / 3) + 1}, Spalte ${(i % 3) + 1}: ${cell ? markOf(cell) : 'frei'}`}
            onClick={() => act('place', { position: i })}
          >
            {cell && <MarkArt mark={markOf(cell)} size={76} />}
          </button>
        ))}
      </div>

      {state.mode === 'tournament' && state.bracket && (
        <Bracket pairs={state.bracket} nameOf={nameOf} playerId={playerId} />
      )}
    </>
  );
}
