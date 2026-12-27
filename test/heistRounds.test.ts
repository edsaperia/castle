import { describe, expect, it } from 'vitest';
import type { Beat, Plan } from '../src/heist/plan';
import { endingWords, furtherIn, isRoundEnd, listed, nextRoundThings, offerWords, worth } from '../src/heist/rounds';
import type { ThingKind } from '../src/play/carry';

/** A beat with only what the rounds read: its kind, round and thing. */
const beat = (kind: string, round: number | undefined, thing?: ThingKind): Beat => ({ kind, round, item: thing && { kind: thing } } as unknown as Beat);

// Round 1: a walk, then the goblet. Round 2: the book, then the chess king. Round 3: the crown.
const PLAN = { beats: [beat('walk', 1), beat('pick up', 1, 'Goblet'), beat('pick up', 2, 'Book'), beat('pick up', 2, 'Chess king'), beat('pick up', 3, 'Crown')] } as Plan;

describe('the heist in rounds', () => {
  it('makes the offer only after the last beat of a round with another after it', () => {
    expect(PLAN.beats.map((_, i) => isRoundEnd(PLAN, i))).toEqual([false, true, false, true, false]);
  });

  it('makes no offer in a plan without rounds, nor once leaving has begun', () => {
    const plain = { beats: [beat('walk', undefined), beat('walk', undefined)] } as Plan;
    expect(isRoundEnd(plain, 0)).toBe(false);
    const leaving = { beats: [beat('pick up', 1, 'Goblet'), beat('out', 2), beat('out', 2)] } as Plan;
    expect(isRoundEnd(leaving, 0)).toBe(false);
  });

  it('counts the loot: goblet 10 + book 20 + chess king 25 = 55', () => {
    expect(worth(['Goblet', 'Book', 'Chess king'])).toBe(55);
    expect(worth([])).toBe(0);
  });

  it('lists things as they are said', () => {
    expect(listed([])).toBe('');
    expect(listed(['Book'])).toBe('the book');
    expect(listed(['Goblet', 'Book', 'Chess king'])).toBe('the goblet, the book and the chess king');
  });

  it('knows what the next round asks for, and what is further in altogether', () => {
    expect(nextRoundThings(PLAN, 1)).toEqual(['Book', 'Chess king']);
    expect(nextRoundThings(PLAN, 3)).toEqual(['Crown']);
    expect(furtherIn(PLAN, 1)).toEqual(['Book', 'Chess king', 'Crown']);
  });

  it('says what is held, what is next and how much time is in hand', () => {
    expect(offerWords(['Goblet'], ['Book', 'Chess king'], 40.4)).toBe('Leave now with the goblet, worth 10, or go deeper for the book and the chess king, worth 45 more. 40 s in hand.');
    expect(offerWords([], ['Crown'], -12.6)).toBe('Leave now with nothing, or go deeper for the crown, worth 100 more. 13 s behind.');
  });

  it('ends by saying what was got away with, and what was left', () => {
    expect(endingWords(['Goblet'], ['Book', 'Chess king', 'Crown'], false, 1, 3)).toBe('Out after round 1 of 3, away with the goblet, worth 10. Left further in: the book, the chess king and the crown.');
    expect(endingWords(['Goblet', 'Book'], ['Chess king', 'Crown'], true, 2, 3)).toBe('Blown in round 2, but away with the goblet and the book, worth 30. Left further in: the chess king and the crown.');
    expect(endingWords(['Goblet', 'Book', 'Chess king', 'Crown'], [], false, 3, 3)).toBe('Every round done: away with the goblet, the book, the chess king and the crown, worth 155.');
  });
});
