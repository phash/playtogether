/**
 * Wort-Raten - Erkläre Wörter und lass andere raten!
 *
 * Ein Spieler erklärt ein Wort, die anderen raten.
 * Rater: 100 base + Speed-Bonus. Erklärer: 50 wenn geraten.
 * Round-Robin für Erklärer-Rolle.
 */

import {
  BaseGameEngine,
  GameEngineConfig,
  GameAction,
  GameEventCallback,
} from './BaseGameEngine.js';
import type {
  WordGuessGameState,
  WordGuessEntry,
  GameType,
} from '@playtogether/shared';
import { getRandomWordGuessWords } from '@playtogether/shared';
import type { WordGuessWordEntry } from '@playtogether/shared';

export class WordGuessEngine extends BaseGameEngine {
  private words: WordGuessWordEntry[] = [];
  private currentWord?: WordGuessWordEntry;
  private explainerId: string = '';
  private nextTurnIndex: number = 0;
  private playerOrder: string[];
  private guesses: WordGuessEntry[] = [];
  private solved: boolean = false;
  private solvedBy?: string;
  private skipped: boolean = false;

  constructor(config: GameEngineConfig, onEvent: GameEventCallback) {
    super(config, onEvent);
    this.words = getRandomWordGuessWords(config.settings.roundCount);
    this.playerOrder = [...config.playerIds];
  }

  getGameType(): GameType {
    return 'word_guess';
  }

  start(): void {
    this.phase = 'active';
    this.currentRound = 0;
    this.nextRound();
  }

  protected startRound(): void {
    this.currentWord = this.words[this.currentRound - 1];
    this.guesses = [];
    this.solved = false;
    this.solvedBy = undefined;
    this.skipped = false;

    // Round-robin: each player gets a turn as explainer
    const turn = this.nextTurnIndex % this.playerOrder.length;
    this.explainerId = this.playerOrder[turn];
    this.nextTurnIndex = turn + 1;

    this.phase = 'active';
    this.emitGameState();

    this.startCountdownTimer(this.settings.timePerRound, () => {
      this.finishRound();
    });
  }

  handleAction(action: GameAction): void {
    if (this.phase !== 'active') return;

    if (action.action === 'guess') {
      this.handleGuess(action.playerId, action.data as { text: string });
    } else if (action.action === 'skip') {
      this.handleSkip(action.playerId);
    }
  }

  private handleGuess(playerId: string, data: { text: string }): void {

    // Explainer can't guess
    if (playerId === this.explainerId) return;
    if (this.solved) return;

    const guessText = data.text.trim();
    if (!guessText) return;

    const correct = guessText.toLowerCase() === this.currentWord!.word.toLowerCase();

    const entry: WordGuessEntry = {
      playerId,
      guess: guessText,
      correct,
      timestamp: Date.now(),
    };
    this.guesses.push(entry);

    if (correct) {
      this.solved = true;
      this.solvedBy = playerId;

      // Score for guesser: 100 + speed bonus
      const timeLeftMs = this.getTimeLeftMs();
      const maxTimeMs = this.settings.timePerRound * 1000;
      const points = this.calculateSpeedScore(100, timeLeftMs, maxTimeMs);
      this.addScore(playerId, points);

      // Score for explainer: 50 points
      this.addScore(this.explainerId, 50);

      this.clearAllTimers();
      this.emitGameState();

      // Move to reveal after a moment
      this.startTimer(() => {
        this.finishRound();
      }, 2000);
    } else {
      this.emitGameState();
    }
  }

  private handleSkip(playerId: string): void {
    if (playerId !== this.explainerId) return;

    this.skipped = true;
    this.clearAllTimers();
    this.finishRound();
  }

  protected onPlayerRemoved(playerId: string): void {
    const index = this.playerOrder.indexOf(playerId);
    this.playerOrder.splice(index, 1);
    if (index < this.nextTurnIndex) {
      this.nextTurnIndex--;
    }

    // Ohne Erklärer kann niemand weiterraten
    if (playerId === this.explainerId && this.phase === 'active' && !this.solved) {
      this.skipped = true;
      this.finishRound();
    } else {
      this.emitGameState();
    }
  }

  private finishRound(): void {
    this.phase = 'reveal';
    this.clearAllTimers();
    this.emitGameState();

    this.startTimer(() => {
      this.nextRound();
    }, 3000);
  }

  getStateFor(playerId: string): WordGuessGameState {
    const state = this.getState();
    if (playerId === this.explainerId) {
      state.word = this.currentWord?.word ?? '';
    }
    return state;
  }

  getState(): WordGuessGameState {
    return {
      type: 'word_guess',
      currentRound: this.currentRound,
      totalRounds: this.settings.roundCount,
      phase: this.phase,
      timeRemaining: this.settings.timePerRound,
      timeLimit: this.settings.timePerRound,
      scores: this.getScoresObject(),
      explainerId: this.explainerId,
      // Solange geraten wird, kennt nur der Erklärer das Wort
      word: this.phase === 'active' && !this.solved ? '' : this.currentWord?.word ?? '',
      wordLength: this.currentWord?.word.length ?? 0,
      category: this.currentWord?.category ?? '',
      guesses: this.guesses,
      solved: this.solved,
      solvedBy: this.solvedBy,
      playerOrder: this.playerOrder,
      skipped: this.skipped,
    };
  }
}
