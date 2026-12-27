import { describe, expect, it } from 'vitest';
import type { Beat, Plan } from '../src/heist/plan';
import { endingWords, furtherIn, isRoundEnd, listed, nextRoundThings, offerWords, worth } from '../src/heist/rounds';
import type { ThingKind } from '../src/play/carry';

/** A beat with only what the rounds read: its kind, round and thing. */
const beat = (kind: string, round: number | undefined, thing?: ThingKind): Beat => ({ kind, round, item: thing && { kind: thing } } as unknown as Beat);

// Round 1: a walk, then the silver ewer. Round 2: the reliquary, then the jewelled book. Round 3: the crown.
const PLAN = { beats: [beat('walk', 1), beat('pick up', 1, 'Silver ewer'), beat('pick up', 2, 'Reliquary'), beat('pick up', 2, 'Jewelled book'), beat('pick up', 3, 'Crown')] } as Plan;

describe('the heist in rounds', () => {
  it('makes the offer only after the last beat of a round with another after it', () => {
    expect(PLAN.beats.map((_, i) => isRoundEnd(PLAN, i))).toEqual([false, true, false, true, false]);
  });

  it('makes no offer in a plan without rounds, nor once leaving has begun', () => {
    const plain = { beats: [beat('walk', undefined), beat('walk', undefined)] } as Plan;
    expect(isRoundEnd(plain, 0)).toBe(false);
    const leaving = { beats: [beat('pick up', 1, 'Silver ewer'), beat('out', 2), beat('out', 2)] } as Plan;
    expect(isRoundEnd(leaving, 0)).toBe(false);
  });

  it('counts the loot: silver ewer 10 + reliquary 35 + jewelled book 30 = 75; what has no worth, 0', () => {
    expect(worth(['Silver ewer', 'Reliquary', 'Jewelled book'])).toBe(75);
    expect(worth(['Goblet'])).toBe(0);
    expect(worth([])).toBe(0);
  });

  it('lists things as they are said', () => {
    expect(listed([])).toBe('');
    expect(listed(['Reliquary'])).toBe('the reliquary');
    expect(listed(['Silver ewer', 'Salt cellar', 'Golden king'])).toBe('the silver ewer, the golden salt cellar and the golden chess king');
  });

  it('knows what the next round asks for, and what is further in altogether', () => {
    expect(nextRoundThings(PLAN, 1)).toEqual(['Reliquary', 'Jewelled book']);
    expect(nextRoundThings(PLAN, 3)).toEqual(['Crown']);
    expect(furtherIn(PLAN, 1)).toEqual(['Reliquary', 'Jewelled book', 'Crown']);
  });

  it('says what is held, what is next and how much time is in hand', () => {
    expect(offerWords(['Silver ewer'], ['Reliquary', 'Jewelled book'], 40.4)).toBe('Leave now with the silver ewer, worth 10, or go deeper for the reliquary and the jewelled book, worth 65 more. 40 s in hand.');
    expect(offerWords([], ['Crown'], -12.6)).toBe('Leave now with nothing, or go deeper for the crown, worth 200 more. 13 s behind.');
  });

  it('ends by saying what was got away with, and what was left', () => {
    expect(endingWords(['Silver ewer'], ['Reliquary', 'Jewelled book', 'Crown'], false, 1, 3)).toBe('Out after round 1 of 3, away with the silver ewer, worth 10. Left further in: the reliquary, the jewelled book and the crown.');
    expect(endingWords(['Silver ewer', 'Reliquary'], ['Jewelled book', 'Crown'], true, 2, 3)).toBe('Blown in round 2, but away with the silver ewer and the reliquary, worth 45. Left further in: the jewelled book and the crown.');
    expect(endingWords(['Silver ewer', 'Reliquary', 'Jewelled book', 'Crown'], [], false, 3, 3)).toBe('Every round done: away with the silver ewer, the reliquary, the jewelled book and the crown, worth 275.');
  });
});
