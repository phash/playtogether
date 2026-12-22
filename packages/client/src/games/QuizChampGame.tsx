/**
 * QuizChampGame - Fragen mit vier Antworten, Tempo und Serien zählen
 */

import TimerBar from '../components/TimerBar';
import { Balloon } from '../ui';
import { useGame } from './useGame';

const DIFFICULTY = { easy: 'leicht', medium: 'mittel', hard: 'Sternfrage: Punkte ×2' };

export default function QuizChampGame() {
  const { state, playerId, act } = useGame('quiz_champ');
  const question = state.currentQuestion;
  if (!question) return null;

  const myAnswer = state.playerAnswers[playerId] ?? null;
  const result = state.showCorrectAnswer ? state.answerResults[playerId] : undefined;
  const isStar = question.difficulty === 'hard';
  const streak = state.streaks[playerId] || 0;

  const getState = (index: number) => {
    if (state.showCorrectAnswer && index === state.correctAnswerIndex) return 'right';
    if (index !== myAnswer) return undefined;
    return state.showCorrectAnswer ? 'wrong' : 'mine';
  };

  return (
    <>
      <TimerBar />
      <div className="row row-wrap">
        <span className="tag">{question.category}</span>
        <span className={isStar ? 'tag tag-star' : 'tag'}>{DIFFICULTY[question.difficulty]}</span>
        {streak > 1 && <span className="tag tag-strong">{streak} richtig in Folge</span>}
      </div>

      <div className={isStar ? 'star-frame' : undefined}>
        <Balloon game="quiz_champ">
          <h2>{question.question}</h2>
        </Balloon>
      </div>

      <div className="choices choices-2">
        {question.options.map((option, index) => (
          <button
            key={index}
            className="choice"
            data-state={getState(index)}
            aria-pressed={index === myAnswer}
            disabled={myAnswer !== null || state.phase !== 'active'}
            onClick={() => act('answer', { answerIndex: index })}
          >
            <span className="choice-letter">{'ABCD'[index]}</span>
            <span>{option}</span>
          </button>
        ))}
      </div>

      <p className="center" role="status">
        {result ? (
          <strong className="big">
            {result.correct ? `Richtig! +${result.points}` : myAnswer === null ? 'Zu langsam!' : 'Daneben!'}
          </strong>
        ) : (
          myAnswer !== null && 'Antwort ist drin. Die anderen überlegen noch.'
        )}
      </p>
    </>
  );
}
