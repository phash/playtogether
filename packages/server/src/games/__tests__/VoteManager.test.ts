import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AVAILABLE_GAMES } from '@playtogether/shared';
import { VoteManager } from '../VoteManager';

let events: Array<{ event: string; data: any }>;
const create = (...ids: string[]) =>
  new VoteManager('room', ids, Object.fromEntries(ids.map((id) => [id, id.toUpperCase()])), (event, data) =>
    events.push({ event, data: structuredClone(data) })
  );
const of = (event: string) => events.filter((e) => e.event === event).map((e) => e.data);

beforeEach(() => {
  vi.useFakeTimers();
  events = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('VoteManager', () => {
  it('bietet alle zur Spielerzahl passenden Spiele außer dem letzten an (#2)', () => {
    const votes = create('a', 'b');
    votes.setLastPlayedGame('hangman');
    expect(votes.startVoting()).toBe(true);
    const expected = AVAILABLE_GAMES.filter((g) => g.minPlayers <= 2 && g.type !== 'hangman').map((g) => g.type);
    expect(of('vote_start')[0].candidates.map((c: any) => c.type)).toEqual(expected);
    expect(expected.length).toBeGreaterThanOrEqual(2);
  });

  it.each([[[]], [['a']]])('startet bei zu wenigen Spielern (%j) kein Voting (#1)', (ids) => {
    const votes = create(...ids);
    expect(votes.startVoting()).toBe(false);
    vi.advanceTimersByTime(60_000);
    votes.resolveVote();
    expect(events).toEqual([]);
  });

  it('vergibt bei gleicher Punktzahl den gleichen Rang (#15)', () => {
    const votes = create('a', 'b', 'c', 'd');
    votes.addGameScores({ a: 50, b: 100, c: 100, d: 0 });
    expect(votes.getRankings().map((r) => [r.playerId, r.rank])).toEqual([['b', 1], ['c', 1], ['a', 3], ['d', 4]]);
  });

  it('entscheidet sofort nach der Mehrheit, wenn alle abgestimmt haben', () => {
    const votes = create('a', 'b', 'c');
    votes.startVoting();
    votes.castVote('a', 'hangman');
    votes.castVote('b', 'tic_tac_toe');
    votes.castVote('a', 'tic_tac_toe');
    expect(of('vote_result')).toHaveLength(0);
    votes.castVote('c', 'hangman');
    expect(of('vote_result')).toEqual([
      expect.objectContaining({ voteTally: { tic_tac_toe: 2, hangman: 1 }, wasTiebreak: false }),
    ]);
    vi.advanceTimersByTime(60_000);
    expect(of('vote_result')).toHaveLength(1);
  });

  it('lost bei Gleichstand unter den Führenden und ohne Stimmen unter allen aus', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const votes = create('a', 'b');
    votes.startVoting();
    votes.castVote('a', 'hangman');
    votes.castVote('b', 'anagramme');
    expect(of('vote_result')[0]).toMatchObject({ chosenGame: { type: 'anagramme' }, wasTiebreak: true });
    votes.startVoting(5);
    vi.advanceTimersByTime(5000);
    expect(of('vote_result')[1].wasTiebreak).toBe(true);
  });

  it('ignoriert Stimmen von Fremden, für fremde Spiele und nach dem Ende', () => {
    const votes = create('a', 'b');
    votes.startVoting();
    votes.castVote('x', 'hangman');
    votes.castVote('a', 'word_guess');
    votes.destroy();
    votes.castVote('a', 'hangman');
    expect(of('vote_update')).toEqual([]);
  });

  it('führt die Gesamtwertung ohne Gegangene', () => {
    const votes = create('a', 'b', 'c');
    votes.addGameScores({ a: 10, b: 50, c: 30 });
    votes.removePlayer('b');
    votes.addGameScores({ a: 100, b: 500, c: 0 });
    expect(votes.getRankings()).toEqual([
      { playerId: 'a', playerName: 'A', score: 110, rank: 1 },
      { playerId: 'c', playerName: 'C', score: 30, rank: 2 },
    ]);
    expect(votes.getGamesPlayed()).toBe(2);
  });
});
