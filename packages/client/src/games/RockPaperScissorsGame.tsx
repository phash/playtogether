/**
 * RockPaperScissorsGame - Schere Stein Papier als Turnier
 */

import type { RPSChoice, RPSMatch } from '@playtogether/shared';
import { HandArt } from '../art/GameArt';
import TimerBar from '../components/TimerBar';
import { Balloon, Bracket } from '../ui';
import { useGame } from './useGame';

const HANDS: Array<{ value: RPSChoice; label: string }> = [
  { value: 'scissors', label: 'Schere' },
  { value: 'rock', label: 'Stein' },
  { value: 'paper', label: 'Papier' },
];

const BEATS: Record<RPSChoice, RPSChoice> = { rock: 'scissors', scissors: 'paper', paper: 'rock' };

/** Gewinner der aufgedeckten Runde, null = unentschieden */
function getRoundWinner(match: RPSMatch): string | null {
  const c1 = match.choices[match.player1];
  const c2 = match.choices[match.player2];
  if (!c1 || !c2 || c1 === 'hidden' || c2 === 'hidden' || c1 === c2) return null;
  return BEATS[c1] === c2 ? match.player1 : match.player2;
}

export default function RockPaperScissorsGame() {
  const { state, playerId, act, nameOf } = useGame('rock_paper_scissors');
  const match = state.matches[state.currentMatchIndex];
  if (!match) return null;

  const isMyMatch = playerId in match.choices;
  const myChoice = match.choices[playerId] ?? null;
  const opponent = nameOf(match.player1 === playerId ? match.player2 : match.player1);
  const isReveal = state.phase === 'reveal';
  const isChoosing = isMyMatch && !myChoice && !isReveal && !match.finished;

  const getMessage = () => {
    if (match.finished) {
      if (!match.winner) return 'Das Match fällt aus.';
      return match.winner === playerId ? 'Du gewinnst das Match! +100' : `${nameOf(match.winner)} gewinnt das Match!`;
    }
    if (isReveal) {
      const winner = getRoundWinner(match);
      if (!winner) return 'Gleichstand! Noch einmal.';
      return winner === playerId ? 'Die Runde geht an dich!' : `Die Runde geht an ${nameOf(winner)}!`;
    }
    if (!isMyMatch) return state.bye === playerId ? 'Du hast ein Freilos. Schau zu!' : 'Du schaust zu.';
    return myChoice ? `Warte auf ${opponent}.` : `Was spielst du gegen ${opponent}?`;
  };

  const side = (id: string) => {
    const choice = match.choices[id];
    const label = HANDS.find((h) => h.value === choice)?.label;
    return (
      <div>
        <strong>{nameOf(id)}</strong>
        {choice ? <HandArt choice={choice} /> : <div style={{ height: 96 }} />}
        <span>{label ?? (choice ? 'hat gewählt' : isReveal ? '' : 'wählt…')}</span>
        {match.maxRounds > 1 && (
          <span className="tag">
            {match.scores[id]} {match.scores[id] === 1 ? 'Sieg' : 'Siege'}
          </span>
        )}
      </div>
    );
  };

  return (
    <>
      <TimerBar />
      <Balloon game="rock_paper_scissors">
        <h2>{getMessage()}</h2>
      </Balloon>

      {isChoosing ? (
        <div className="hands">
          {HANDS.map(({ value, label }) => (
            <button key={value} className="hand" onClick={() => act('choose', { choice: value })}>
              <HandArt choice={value} />
              {label}
            </button>
          ))}
        </div>
      ) : (
        <section className="panel versus">
          {side(match.player1)}
          <span className="vs">gegen</span>
          {side(match.player2)}
        </section>
      )}

      {state.bracket && state.bracket.length > 1 && (
        <Bracket pairs={state.bracket} nameOf={nameOf} playerId={playerId} />
      )}
    </>
  );
}
