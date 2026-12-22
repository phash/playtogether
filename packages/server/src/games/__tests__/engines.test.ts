import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ENTWEDER_ODER_QUESTIONS,
  QUIZ_CHAMP_QUESTIONS,
  WORD_LIST,
  calculateSpeedBonus,
} from '@playtogether/shared';
import { startEngine } from './helpers';

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Quiz Champ', () => {
  // Über den Antworttext, denn die Engine mischt die Optionen
  const correct = (game: ReturnType<typeof startEngine>) => {
    const { id, options } = game.state().currentQuestion;
    const original = QUIZ_CHAMP_QUESTIONS.find((q) => q.id === id)!;
    return options.indexOf(original.options[original.correctIndex]);
  };

  /** Lässt ein Spiel ohne Antworten durchlaufen und liefert die gestellten Fragen */
  const askedQuestions = (roundCount: number, played?: Set<string>) => {
    const game = startEngine('quiz_champ', ['a', 'b'], { roundCount, timePerRound: 1 }, played);
    vi.advanceTimersByTime(roundCount * 4000);
    expect(game.ended()).toBeDefined();
    return game.events
      .filter((e) => e.event === 'game_state' && e.data.state.phase === 'active')
      .map((e) => e.data.state.currentQuestion);
  };

  it('verrät vor der Auflösung nur, wer geantwortet hat (#4)', () => {
    const game = startEngine('quiz_champ', ['a', 'b', 'c']);
    game.act('a', 'answer', { answerIndex: 2 });

    const seenByB = game.engine.getStateFor('b') as any;
    expect(seenByB.playerAnswers).toEqual({ a: null, b: null, c: null });
    expect(seenByB.answeredPlayers).toEqual(['a']);
    expect(seenByB.currentQuestion.correctIndex).toBe(-1);
    expect((game.engine.getStateFor('a') as any).playerAnswers.a).toBe(2);
    expect(JSON.stringify(game.events.filter((e) => e.event !== 'game_state'))).not.toContain('answerIndex');

    game.act('b', 'answer', { answerIndex: 1 });
    game.act('c', 'answer', { answerIndex: 1 });
    expect((game.engine.getStateFor('b') as any).playerAnswers).toEqual({ a: 2, b: 1, c: 1 });
  });

  it('belohnt schnelle richtige Antworten und Serien', () => {
    const game = startEngine('quiz_champ', ['a', 'b'], { roundCount: 3, timePerRound: 20 });
    for (let round = 0; round < 3; round++) {
      const index = correct(game);
      game.act('a', 'answer', { answerIndex: index });
      vi.advanceTimersByTime(10_000);
      game.act('b', 'answer', { answerIndex: round === 1 ? (index + 1) % 4 : index });
      vi.advanceTimersByTime(3000);
    }
    // a: 3x 200 + 25 Serienbonus, b: 2x 150 ohne Serie
    expect(game.ended()).toEqual({ finalScores: { a: 625, b: 300 }, winners: ['a'] });
  });

  it('nimmt nur die erste gültige Antwort', () => {
    const game = startEngine('quiz_champ', ['a', 'b']);
    game.act('a', 'answer', { answerIndex: 7 });
    expect(game.state().answeredPlayers).toEqual([]);
    game.act('a', 'answer', { answerIndex: 0 });
    game.act('a', 'answer', { answerIndex: 1 });
    expect((game.engine.getStateFor('a') as any).playerAnswers.a).toBe(0);
  });

  it('ignoriert ungültige Antworten, ohne den Spieler zu sperren (#14)', () => {
    const game = startEngine('quiz_champ', ['a', 'b']);
    for (const answerIndex of [undefined, null, 'x', '1', 1.5, NaN, -1, 4]) {
      game.act('a', 'answer', { answerIndex });
    }
    game.act('a', 'answer', null);
    expect(game.state().answeredPlayers).toEqual([]);
    game.act('a', 'answer', { answerIndex: 3 });
    expect(game.state().answeredPlayers).toEqual(['a']);
  });

  it('mischt die Optionen und wertet weiter die richtige Antwort (#13)', () => {
    const positions = [0, 0, 0, 0];
    for (let i = 0; i < 400; i++) {
      const game = startEngine('quiz_champ', ['a', 'b']);
      const index = correct(game);
      positions[index]++;
      expect((game.engine.getStateFor('a') as any).currentQuestion).toEqual(
        (game.engine.getStateFor('b') as any).currentQuestion
      );
      game.act('a', 'answer', { answerIndex: index });
      game.act('b', 'answer', { answerIndex: (index + 1) % 4 });
      expect(game.state().correctAnswerIndex).toBe(index);
      expect(game.state().answerResults).toMatchObject({ a: { correct: true }, b: { correct: false } });
      game.engine.destroy();
    }
    // Erwartet sind je 100, die Grenze liegt gut 5 Standardabweichungen tiefer
    expect(Math.min(...positions)).toBeGreaterThan(50);
  });

  it('streut je 5 Runden eine Sternfrage ein, nie zuerst und nie doppelt (#17)', () => {
    for (let i = 0; i < 100; i++) {
      const stars = askedQuestions(10).map((q) => q.difficulty === 'hard');
      expect(stars.filter(Boolean)).toHaveLength(2);
      expect(stars[0]).toBe(false);
      expect(stars.some((star, round) => star && stars[round + 1])).toBe(false);
    }
  });

  it('gibt für Sternfragen doppelte Basispunkte (#17)', () => {
    const game = startEngine('quiz_champ', ['a', 'b'], { roundCount: 5, timePerRound: 20 });
    while (game.state().currentQuestion.difficulty !== 'hard') {
      vi.advanceTimersByTime(23_000);
    }
    const index = correct(game);
    game.act('a', 'answer', { answerIndex: index });
    vi.advanceTimersByTime(10_000);
    game.act('b', 'answer', { answerIndex: index });
    expect(game.state().answerResults).toMatchObject({ a: { points: 400 }, b: { points: 300 } });
  });

  it('wiederholt in einer Session keine Frage, bis der Pool leer ist (#16)', () => {
    const played = new Set<string>();
    const stars = QUIZ_CHAMP_QUESTIONS.filter((q) => q.difficulty === 'hard').length;
    const normal = QUIZ_CHAMP_QUESTIONS.length - stars;
    // Je Spiel 2 Sternfragen und 8 andere
    const games = Math.min(Math.floor(stars / 2), Math.floor(normal / 8));
    const ids = Array.from({ length: games }, () => askedQuestions(10, played)).flat().map((q) => q.id);
    expect(new Set(ids).size).toBe(games * 10);

    // Danach kommen erst die übrigen Fragen eines Pools, dann Wiederholungen
    const next = askedQuestions(10, played);
    expect(new Set(next.map((q) => q.id)).size).toBe(10);
    const repeated = next.filter((q) => ids.includes(q.id));
    const repeatedStars = repeated.filter((q) => q.difficulty === 'hard').length;
    expect(repeatedStars).toBe(Math.max(0, 2 - (stars - games * 2)));
    expect(repeated.length - repeatedStars).toBe(Math.max(0, 8 - (normal - games * 8)));
  });
});

describe('Gleichstand (#15)', () => {
  it('nennt alle Spieler mit der höchsten Punktzahl', () => {
    const game = startEngine('entweder_oder', ['a', 'b', 'c'], { roundCount: 1, timePerRound: 20 });
    for (const [id, choice] of [['a', 'A'], ['b', 'A'], ['c', 'B']]) game.act(id, 'vote', { choice });
    vi.advanceTimersByTime(3000);
    expect(game.ended()).toEqual({ finalScores: { a: 100, b: 100, c: 0 }, winners: ['a', 'b'] });
  });
});

describe('Entweder/Oder', () => {
  it('schickt nach jeder Stimme einen Stand ohne die Wahl der anderen (#3)', () => {
    const game = startEngine('entweder_oder', ['a', 'b', 'c']);
    const before = game.count('game_state');
    game.act('a', 'vote', { choice: 'B' });

    expect(game.count('game_state')).toBe(before + 1);
    expect((game.engine.getStateFor('a') as any).votes.a).toBe('B');
    expect((game.engine.getStateFor('b') as any).votes).toEqual({ a: null, b: null, c: null });
    expect((game.engine.getStateFor('b') as any).votedPlayers).toEqual(['a']);
  });

  it('gibt der Mehrheit 100 und bei Gleichstand allen 50 Punkte', () => {
    const game = startEngine('entweder_oder', ['a', 'b', 'c', 'd']);
    for (const [id, choice] of [['a', 'A'], ['b', 'A'], ['c', 'A'], ['d', 'B']]) {
      game.act(id, 'vote', { choice });
    }
    expect(game.state().results).toEqual({ a: 3, b: 1, total: 4, percentA: 75, percentB: 25 });
    expect(game.state().votes.d).toBe('B');
    vi.advanceTimersByTime(3000);
    for (const [id, choice] of [['a', 'A'], ['b', 'A'], ['c', 'B'], ['d', 'B']]) {
      game.act(id, 'vote', { choice });
    }
    expect(game.state().scores).toEqual({ a: 150, b: 150, c: 150, d: 50 });
  });

  it('stellt keine Frage doppelt', () => {
    const game = startEngine('entweder_oder', ['a', 'b', 'c'], { roundCount: 10, timePerRound: 1 });
    vi.advanceTimersByTime(60_000);
    const ids = game.events
      .filter((e) => e.event === 'game_state' && e.data.state.phase === 'active')
      .map((e) => e.data.state.currentQuestion.id);
    expect(new Set(ids).size).toBe(10);
    expect(ENTWEDER_ODER_QUESTIONS.map((q) => q.id)).toEqual(expect.arrayContaining(ids));
  });
});

/** Findet das gesuchte Wort über die Auflösung einer zweiten Quelle: den Engine-Zustand */
const secret = (game: ReturnType<typeof startEngine>) => (game.engine as any).currentWord;

describe('Galgenmännchen', () => {
  it('zählt jeden falschen Lösungsversuch als Fehler (#5)', () => {
    const game = startEngine('hangman', ['a', 'b']);
    for (let i = 1; i <= 7; i++) {
      game.act('a', 'solve', { word: 'falsch' });
      expect(game.state().wrongCount).toBe(i);
      expect(game.state().phase).toBe('active');
    }
    game.act('b', 'solve', { word: 'falsch' });
    expect(game.state()).toMatchObject({ phase: 'reveal', solved: false, wrongCount: 8, wrongLetters: [] });
  });

  it('zählt falsche Buchstaben und Lösungen zusammen und setzt sie pro Runde zurück', () => {
    const game = startEngine('hangman', ['a', 'b']);
    const missing = [...'QXYJVWPKZCGMDFBU'].find((l) => !secret(game).includes(l))!;
    game.act('a', 'guess_letter', { letter: missing });
    game.act('a', 'guess_letter', { letter: missing });
    game.act('a', 'solve', { word: 'falsch' });
    expect(game.state()).toMatchObject({ wrongCount: 2, wrongLetters: [missing] });

    game.act('b', 'solve', { word: secret(game).toLowerCase() });
    expect(game.state()).toMatchObject({ solved: true, solvedBy: 'b' });
    expect(game.state().scores.b).toBe(50 * 6);
    vi.advanceTimersByTime(3000);
    expect(game.state()).toMatchObject({ currentRound: 2, wrongCount: 0 });
  });

  it('gilt als gelöst, wenn alle Buchstaben gefunden sind', () => {
    const game = startEngine('hangman', ['a', 'b']);
    for (const letter of new Set<string>(secret(game))) game.act('a', 'guess_letter', { letter });
    expect(game.state()).toMatchObject({ phase: 'reveal', solved: true, solvedBy: 'a' });
  });
});

describe('Schere Stein Papier', () => {
  const setup = () => {
    const game = startEngine('rock_paper_scissors', ['a', 'b'], { roundCount: 3, timePerRound: 5 });
    const { player1: p1, player2: p2 } = game.state().matches[0];
    return { game, p1, p2 };
  };

  it('deckt bei Gleichstand beide Wahlen auf und wiederholt die Runde (#9)', () => {
    const { game, p1, p2 } = setup();
    game.act(p1, 'choose', { choice: 'rock' });
    game.act(p2, 'choose', { choice: 'rock' });
    expect(game.state().phase).toBe('reveal');
    expect(game.state().matches[0].choices).toEqual({ [p1]: 'rock', [p2]: 'rock' });
    vi.advanceTimersByTime(2000);
    expect(game.state().phase).toBe('active');
    expect(game.state().matches[0]).toMatchObject({ round: 1, choices: { [p1]: null, [p2]: null } });
  });

  it('deckt Zwischenrunden auf und beendet Best of 3 nach zwei Siegen (#9)', () => {
    const { game, p1, p2 } = setup();
    game.act(p1, 'choose', { choice: 'paper' });
    game.act(p2, 'choose', { choice: 'rock' });
    expect(game.state()).toMatchObject({ phase: 'reveal' });
    expect(game.state().matches[0]).toMatchObject({ round: 1, finished: false, scores: { [p1]: 1, [p2]: 0 } });
    vi.advanceTimersByTime(2000);
    expect(game.state().matches[0].round).toBe(2);
    game.act(p1, 'choose', { choice: 'scissors' });
    game.act(p2, 'choose', { choice: 'paper' });
    expect(game.state().matches[0]).toMatchObject({ finished: true, winner: p1 });
    vi.advanceTimersByTime(2500);
    expect(game.ended()).toEqual({ finalScores: { [p1]: 100, [p2]: 0 }, winners: [p1] });
  });

  it('zeigt dem Gegner nur, dass gewählt wurde', () => {
    const { game, p1, p2 } = setup();
    game.act(p1, 'choose', { choice: 'paper' });
    expect((game.engine.getStateFor(p2) as any).matches[0].choices[p1]).toBe('hidden');
    expect((game.engine.getStateFor(p1) as any).matches[0].choices[p1]).toBe('paper');
  });

  it('nimmt während der Auflösung keine Wahl an', () => {
    const { game, p1, p2 } = setup();
    game.act(p1, 'choose', { choice: 'rock' });
    game.act(p2, 'choose', { choice: 'rock' });
    game.act(p1, 'choose', { choice: 'paper' });
    expect(game.state().matches[0].choices[p1]).toBe('rock');
  });

  it('spielt ein Turnier mit Freilos bis zu einem Sieger', () => {
    const game = startEngine('rock_paper_scissors', ['a', 'b', 'c'], { roundCount: 1, timePerRound: 5 });
    expect(game.state().bye).toBeDefined();
    for (let i = 0; i < 1000 && !game.ended(); i++) vi.advanceTimersByTime(1000);
    expect(game.state().eliminated).toHaveLength(2);
    expect(game.state().tournamentRound).toBe(2);
  });
});

describe('Anagramme', () => {
  it('gibt dem ersten Löser doppelt so viele Basispunkte', () => {
    const game = startEngine('anagramme', ['a', 'b'], { roundCount: 1, timePerRound: 30 });
    const word = secret(game).word;
    expect(WORD_LIST.map((w) => w.word)).toContain(word);
    game.act('a', 'guess', { word: 'falsch' });
    game.act('a', 'guess', { word: word.toUpperCase() });
    game.act('b', 'guess', { word });
    expect(game.state()).toMatchObject({ phase: 'reveal', revealedWord: word, scores: { a: 200, b: 100 } });
    vi.advanceTimersByTime(3000);
    expect(game.ended().winners).toEqual(['a']);
  });

  it('verrät die Lösung nicht vorher', () => {
    const game = startEngine('anagramme', ['a', 'b']);
    expect(game.state().revealedWord).toBeUndefined();
  });
});

describe('Tic Tac Toe', () => {
  it('lässt nur den Spieler am Zug setzen und erkennt den Sieg', () => {
    const game = startEngine('tic_tac_toe', ['a', 'b'], { roundCount: 1, timePerRound: 10 });
    game.act('b', 'place', { position: 0 });
    expect(game.state().matches[0].board[0]).toBeNull();
    for (const [id, position] of [['a', 0], ['b', 3], ['a', 1], ['b', 4], ['a', 2]] as const) {
      game.act(id, 'place', { position });
    }
    expect(game.state().matches[0]).toMatchObject({ finished: true, winner: 'a' });
    vi.advanceTimersByTime(2000);
    expect(game.ended()).toEqual({ finalScores: { a: 100, b: 0 }, winners: ['a'] });
  });

  it('wertet ein volles Brett als Unentschieden', () => {
    const game = startEngine('tic_tac_toe', ['a', 'b'], { roundCount: 1, timePerRound: 10 });
    [0, 1, 2, 4, 3, 5, 7, 6, 8].forEach((position, i) => game.act(i % 2 ? 'b' : 'a', 'place', { position }));
    expect(game.state().matches[0]).toMatchObject({ finished: true, winner: null });
    expect(game.state().scores).toEqual({ a: 25, b: 25 });
  });

  it('zieht bei Zeitablauf selbst', () => {
    const game = startEngine('tic_tac_toe', ['a', 'b'], { roundCount: 1, timePerRound: 10 });
    vi.advanceTimersByTime(10_000);
    expect(game.state().matches[0].board.filter(Boolean)).toEqual(['a']);
    expect(game.state().matches[0].currentTurn).toBe('b');
  });
});

describe('Glücksrad', () => {
  const setup = () => {
    const game = startEngine('gluecksrad', ['a', 'b'], { roundCount: 1, timePerRound: 90 });
    const phrase: string = (game.engine as any).currentPhrase.phrase;
    const [first, second] = game.state().playerOrder;
    return { game, phrase, first, second };
  };
  const spin = (slot: number) => vi.spyOn(Math, 'random').mockReturnValue(slot / 14);

  it('bucht Rundengeld und schreibt es beim Lösen gut', () => {
    const { game, phrase, first } = setup();
    const letter = [...phrase].find((c) => /[B-DF-HJ-NP-TV-Z]/.test(c))!;
    const hits = [...phrase].filter((c) => c === letter).length;
    spin(0); // 100
    game.act(first, 'spin');
    game.act(first, 'guess_letter', { letter });
    expect(game.state().roundMoney[first]).toBe(100 * hits);
    game.act(first, 'solve', { solution: phrase.toLowerCase() });
    expect(game.state()).toMatchObject({ solved: true, solvedBy: first });
    vi.advanceTimersByTime(3000);
    expect(game.ended().winners).toEqual([first]);
    expect(game.ended().finalScores[first]).toBe(100 * hits);
  });

  it('gibt nach Bankrott und falscher Lösung ab', () => {
    const { game, first, second } = setup();
    spin(10); // bankrott
    game.act(first, 'spin');
    vi.advanceTimersByTime(2000);
    expect(game.state().currentPlayerId).toBe(second);
    game.act(second, 'solve', { solution: 'falsch' });
    vi.advanceTimersByTime(1500);
    expect(game.state().currentPlayerId).toBe(first);
  });
});

describe('Reaktions-Test', () => {
  it('sortiert nach Reaktionszeit und bestraft Frühstarts', () => {
    const game = startEngine('reaction_test', ['a', 'b', 'c'], { roundCount: 1, timePerRound: 10 });
    game.act('c', 'tap');
    while (!game.state().signalActive) vi.advanceTimersByTime(10);
    vi.advanceTimersByTime(100);
    game.act('b', 'tap');
    vi.advanceTimersByTime(100);
    game.act('a', 'tap');
    expect(game.state().phase).toBe('reveal');
    expect(game.state().scores).toEqual({ a: 75, b: 100, c: 0 });
  });
});

describe.each([
  ['word_guess', 'explainerId'],
  ['emoji_draw', 'drawerId'],
] as const)('%s', (type, role) => {
  it('verrät das Wort während der Runde nur dem Erklärer', () => {
    const game = startEngine(type, ['a', 'b', 'c', 'd'], { roundCount: 2, timePerRound: 60 });
    const word = secret(game).word;
    expect((game.engine.getStateFor('a') as any).word).toBe(word);
    expect((game.engine.getStateFor('b') as any).word).toBe('');
    vi.advanceTimersByTime(60_000);
    expect((game.engine.getStateFor('b') as any).word).toBe(word);
  });

  it('belohnt Rater und Erklärer und wechselt die Rolle', () => {
    const game = startEngine(type, ['a', 'b', 'c', 'd'], { roundCount: 5, timePerRound: 60 });
    const word = secret(game).word;
    game.act('a', 'guess', { text: word });
    expect(game.state().solved).toBe(false);
    game.act('b', 'guess', { text: word });
    expect(game.state()).toMatchObject({ solved: true, solvedBy: 'b' });
    expect(game.state().scores).toMatchObject({ a: 50, b: 100 * calculateSpeedBonus(1, 1) });

    const roles = [game.state()[role]];
    for (let i = 0; i < 4; i++) {
      vi.advanceTimersByTime(i === 0 ? 5000 : 63_000);
      roles.push(game.state()[role]);
    }
    expect(roles).toEqual(['a', 'b', 'c', 'd', 'a']);
  });
});
