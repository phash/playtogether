/**
 * Quiz Champ - Wissens-Quiz mit Streak-Bonus
 *
 * Jede Runde wird eine zufällige Frage mit 4 Optionen gestellt.
 * 20 Sekunden Timer. Richtige Antwort: 100 * Speed-Bonus.
 * Schwere Fragen sind Sternfragen und geben 200 * Speed-Bonus.
 * Streak-Bonus: 3 korrekte in Folge = +25, 5+ = +50.
 * Falsche Antwort setzt den Streak zurück.
 */

import {
  BaseGameEngine,
  GameEngineConfig,
  GameAction,
  GameEventCallback,
} from './BaseGameEngine.js';
import type {
  QuizChampGameState,
  QuizChampQuestion,
  GameType,
} from '@playtogether/shared';
import {
  QUIZ_CHAMP_QUESTIONS,
  shuffleArray,
} from '@playtogether/shared';

const BASE_POINTS = 100;
const STAR_POINTS = 200;

/** Je volle 5 Runden kommt eine Sternfrage */
const STAR_INTERVAL = 5;

const STAR_QUESTIONS = QUIZ_CHAMP_QUESTIONS.filter((q) => q.difficulty === 'hard');
const NORMAL_QUESTIONS = QUIZ_CHAMP_QUESTIONS.filter((q) => q.difficulty !== 'hard');

export class QuizChampEngine extends BaseGameEngine {
  private questions: QuizChampQuestion[];
  private playedQuestions: Set<string>;
  private currentQuestion?: QuizChampQuestion;
  private playerAnswers: Map<string, number | null> = new Map();
  private questionStartTime: number = 0;
  private streaks: Map<string, number> = new Map(); // playerId -> consecutive correct
  private answerResults: Map<string, { correct: boolean; points: number }> = new Map();
  private answerTimestamps: Map<string, number> = new Map();

  constructor(config: GameEngineConfig, onEvent: GameEventCallback) {
    super(config, onEvent);

    this.playedQuestions = config.playedQuestions ?? new Set();
    this.questions = this.pickQuestions(config.settings.roundCount);

    // Streaks initialisieren
    for (const playerId of this.playerIds) {
      this.streaks.set(playerId, 0);
    }
  }

  /**
   * Stellt die Fragen zusammen. In jedem Block von 5 Runden liegt eine
   * Sternfrage auf Runde 2 bis 5, also nie zuerst und nie zwei hintereinander.
   */
  private pickQuestions(roundCount: number): QuizChampQuestion[] {
    const starCount = Math.floor(roundCount / STAR_INTERVAL);
    const picked = this.draw(NORMAL_QUESTIONS, roundCount - starCount);

    this.draw(STAR_QUESTIONS, starCount).forEach((question, block) => {
      const offset = 1 + Math.floor(Math.random() * (STAR_INTERVAL - 1));
      picked.splice(block * STAR_INTERVAL + offset, 0, question);
    });
    return picked.map((question) => this.shuffleOptions(question));
  }

  /**
   * Zieht Fragen, die in dieser Session noch nicht dran waren. Reichen sie
   * nicht, beginnt der Pool von vorn.
   */
  private draw(pool: QuizChampQuestion[], count: number): QuizChampQuestion[] {
    const picked = shuffleArray(pool.filter((q) => !this.playedQuestions.has(q.id))).slice(0, count);
    if (picked.length < count) {
      pool.forEach((q) => this.playedQuestions.delete(q.id));
      const rest = shuffleArray(pool.filter((q) => !picked.includes(q)));
      picked.push(...rest.slice(0, count - picked.length));
    }
    return picked;
  }

  /** Die richtigen Antworten stehen im Datenbestand meist auf B oder C */
  private shuffleOptions(question: QuizChampQuestion): QuizChampQuestion {
    const order = shuffleArray(question.options.map((_, index) => index));
    return {
      ...question,
      options: order.map((index) => question.options[index]),
      correctIndex: order.indexOf(question.correctIndex),
    };
  }

  getGameType(): GameType {
    return 'quiz_champ';
  }

  start(): void {
    this.phase = 'active';
    this.currentRound = 0;
    this.nextRound();
  }

  protected startRound(): void {
    this.currentQuestion = this.questions[this.currentRound - 1];
    this.playedQuestions.add(this.currentQuestion.id);
    this.questionStartTime = Date.now();

    // Antworten und Ergebnisse zurücksetzen
    this.playerAnswers.clear();
    this.answerResults.clear();
    this.answerTimestamps.clear();

    for (const playerId of this.playerIds) {
      this.playerAnswers.set(playerId, null);
    }

    this.phase = 'active';
    this.emitGameState();

    // Countdown-Timer starten
    this.startCountdownTimer(this.settings.timePerRound, () => {
      this.finishQuestion();
    });
  }

  handleAction(action: GameAction): void {
    if (action.action === 'answer' && this.phase === 'active') {
      this.handleAnswer(action.playerId, (action.data as { answerIndex?: unknown } | undefined)?.answerIndex);
    }
  }

  private handleAnswer(playerId: string, answerIndex: unknown): void {
    // Nur wenn noch nicht geantwortet
    if (this.playerAnswers.get(playerId) !== null) return;

    // Der Wert kommt ungeprüft vom Client
    if (typeof answerIndex !== 'number' || ![0, 1, 2, 3].includes(answerIndex)) return;

    this.playerAnswers.set(playerId, answerIndex);
    this.answerTimestamps.set(playerId, Date.now());

    // Bestätigung senden
    this.emit('answer_confirmed', {
      playerId,
      answeredCount: this.countAnswers(),
      totalPlayers: this.playerIds.length,
    });

    this.emitGameState();

    // Prüfen ob alle geantwortet haben
    if (this.allAnswersIn()) {
      this.clearAllTimers();
      this.finishQuestion();
    }
  }

  protected onPlayerRemoved(playerId: string): void {
    this.playerAnswers.delete(playerId);
    this.answerTimestamps.delete(playerId);
    this.answerResults.delete(playerId);
    this.streaks.delete(playerId);

    if (this.phase === 'active' && this.allAnswersIn()) {
      this.finishQuestion();
    } else {
      this.emitGameState();
    }
  }

  private allAnswersIn(): boolean {
    for (const answer of this.playerAnswers.values()) {
      if (answer === null) return false;
    }
    return true;
  }

  private countAnswers(): number {
    let count = 0;
    for (const answer of this.playerAnswers.values()) {
      if (answer !== null) count++;
    }
    return count;
  }

  private finishQuestion(): void {
    this.phase = 'reveal';
    this.clearAllTimers();

    const { correctIndex, difficulty } = this.currentQuestion!;
    const basePoints = difficulty === 'hard' ? STAR_POINTS : BASE_POINTS;
    const maxTimeMs = this.settings.timePerRound * 1000;

    // Ergebnisse berechnen
    for (const [playerId, answerIndex] of this.playerAnswers) {
      if (answerIndex === correctIndex) {
        // Richtige Antwort
        const currentStreak = (this.streaks.get(playerId) || 0) + 1;
        this.streaks.set(playerId, currentStreak);

        // Basispunkte mit Speed-Bonus (per-player answer time)
        const playerAnswerTime = this.answerTimestamps.get(playerId) || Date.now();
        const answerTimeMs = playerAnswerTime - this.questionStartTime;
        const timeLeftMs = Math.max(0, maxTimeMs - answerTimeMs);
        let points = this.calculateSpeedScore(basePoints, timeLeftMs, maxTimeMs);

        // Streak-Bonus
        let streakBonus = 0;
        if (currentStreak >= 5) {
          streakBonus = 50;
        } else if (currentStreak >= 3) {
          streakBonus = 25;
        }
        points += streakBonus;

        this.addScore(playerId, points);
        this.answerResults.set(playerId, { correct: true, points });
      } else {
        // Falsche Antwort oder keine Antwort
        this.streaks.set(playerId, 0);
        this.answerResults.set(playerId, { correct: false, points: 0 });
      }
    }

    // Spieler die nicht geantwortet haben verlieren ihren Streak
    for (const playerId of this.playerIds) {
      if (!this.answerResults.has(playerId)) {
        this.streaks.set(playerId, 0);
        this.answerResults.set(playerId, { correct: false, points: 0 });
      }
    }

    this.emit('question_results', {
      correctIndex,
      results: Object.fromEntries(this.answerResults),
      streaks: Object.fromEntries(this.streaks),
    });

    this.emitGameState();

    // Nach 3 Sekunden zur nächsten Runde
    this.startTimer(() => {
      this.nextRound();
    }, 3000);
  }

  getStateFor(playerId: string): QuizChampGameState {
    const state = this.getState();
    if (this.playerAnswers.has(playerId)) {
      state.playerAnswers[playerId] = this.playerAnswers.get(playerId) ?? null;
    }
    return state;
  }

  getState(): QuizChampGameState {
    const showAnswer = this.phase === 'reveal' || this.phase === 'end';

    const answerResultsObj: Record<string, { correct: boolean; points: number }> = {};
    for (const [playerId, result] of this.answerResults) {
      answerResultsObj[playerId] = result;
    }

    return {
      type: 'quiz_champ',
      currentRound: this.currentRound,
      totalRounds: this.settings.roundCount,
      phase: this.phase,
      timeRemaining: this.settings.timePerRound,
      timeLimit: this.settings.timePerRound,
      scores: this.getScoresObject(),
      currentQuestion: this.currentQuestion
        ? {
            ...this.currentQuestion,
            // correctIndex nur zeigen wenn Frage beendet
            correctIndex: showAnswer ? this.currentQuestion.correctIndex : -1,
          }
        : undefined,
      // Vor der Auflösung nur zeigen, wer geantwortet hat, nicht was
      playerAnswers: Object.fromEntries(
        [...this.playerAnswers].map(([id, answer]) => [id, showAnswer ? answer : null])
      ),
      answeredPlayers: [...this.playerAnswers]
        .filter(([, answer]) => answer !== null)
        .map(([id]) => id),
      questionStartTime: this.questionStartTime,
      streaks: Object.fromEntries(this.streaks),
      answerResults: answerResultsObj,
      showCorrectAnswer: showAnswer,
      correctAnswerIndex: showAnswer ? this.currentQuestion?.correctIndex : undefined,
    };
  }
}
