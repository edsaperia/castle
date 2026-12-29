import { describe, expect, it } from 'vitest';
import { planningShare } from '../src/heist/measures';
import type { Beat, Plan } from '../src/heist/plan';
import { crewDeeds, outAct, endingHeadline, endingWords, inHandWords, endOf, furtherIn, offerHeld, offerNext, offerTaken, offerWay, isRoundEnd, listed, nextRoundThings, offerWords } from '../src/heist/rounds';
import type { ThingKind } from '../src/play/carry';

/** A beat with only what the rounds read: its kind, round and thing. */
const beat = (kind: string, round: number | undefined, thing?: ThingKind): Beat => ({ kind, round, item: thing && { kind: thing } } as unknown as Beat);

// Round 1: a walk, then the swan-necked jug. Round 2: the bishop’s hat, then the jewelled book. Round 3: the crown.
const PLAN = { beats: [beat('walk', 1), beat('pick up', 1, 'Silver ewer'), beat('pick up', 2, 'Jewelled hat'), beat('pick up', 2, 'Jewelled book'), beat('pick up', 3, 'Crown')] } as Plan;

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

  it('takes the offer by the first room on one way and not the other, or by the end of one that is all on the other', () => {
    const on = (at: number, rooms: number, { isAtEnd = false, still = 0 } = {}) => ({ at, segments: Array.from({ length: rooms }), isAtEnd, still });
    // Through one door together, and then apart: a guide that has lost its way begins again at 0.
    expect(offerTaken(on(0, 4), on(0, 3))).toBeUndefined();
    expect(offerTaken(on(1, 4), on(1, 3))).toBeUndefined();
    expect([offerTaken(on(2, 4), on(0, 3)), offerTaken(on(0, 4), on(2, 3))]).toEqual(['out', 'deeper']);
    // The way deeper goes on past the way out: only by stopping there, and not by passing.
    const outBy = { isAtEnd: true, still: 0.1 };
    expect([offerTaken(on(2, 3), on(2, 6)), offerTaken(on(2, 3, outBy), on(2, 6)), offerTaken(on(2, 3, { ...outBy, still: 0.6 }), on(2, 6))]).toEqual([undefined, undefined, 'out']);
    // The way out goes on through the place further in: only by stopping there, and not by passing.
    const passing = on(3, 4, { isAtEnd: true, still: 0.1 });
    expect([offerTaken(on(3, 9), on(3, 4)), offerTaken(on(3, 9), passing), offerTaken(on(3, 9), { ...passing, still: 0.6 })]).toEqual([undefined, undefined, 'deeper']);
  });

  it('has whoever is out of the castle altogether leave, wherever the way out was to be, and nobody inside it', () => {
    const lost = { at: 4, segments: Array.from({ length: 5 }), isAtEnd: false, still: 0 };
    const deeper = { ...lost, segments: Array.from({ length: 17 }) };
    expect(offerTaken({ ...lost, isOutside: true }, deeper)).toBe('out');
    expect(offerTaken({ ...lost, isOutside: false }, deeper)).toBeUndefined();
  });

  it('says where the way out is, once in its room, and that they are to stop there', () => {
    expect(outAct('by the gate', 'on the left', false)).toBe('the gate is on the left, and there we’re away');
    expect(outAct('over the wall', 'straight ahead', false)).toBe('our way over the wall is straight ahead, and there we’re away');
    expect(outAct('the way we came', 'behind us', false)).toBe('the way we came is behind us, and there we’re away');
    expect(outAct('by the gate', 'straight ahead', true)).toBe('and here we’re away');
  });

  it('lists things as they are said', () => {
    expect(listed([])).toBe('');
    expect(listed(['Jewelled hat'])).toBe('the bishop’s hat');
    expect(listed(['Silver ewer', 'Silver dog bowl', 'Marble king'])).toBe('the swan-necked jug, the silver dog bowl and the big chess king');
  });

  it('knows what the next round asks for, and what is further in altogether', () => {
    expect(nextRoundThings(PLAN, 1)).toEqual(['Jewelled hat', 'Jewelled book']);
    expect(nextRoundThings(PLAN, 3)).toEqual(['Crown']);
    expect(furtherIn(PLAN, 1)).toEqual(['Jewelled hat', 'Jewelled book', 'Crown']);
  });

  it('says the time in minutes, to the half under five, and never more than there is', () => {
    expect([1085, 300, 299, 150, 119, 90, 89, 60, 59.9, 40.4, 1, 0, -13].map(inHandWords)).toEqual([
      '18 minutes', '5 minutes', '4½ minutes', '2½ minutes', '1½ minutes', '1½ minutes', '1 minute', '1 minute',
      '59 seconds', '40 seconds', '1 second', '0 seconds', '0 seconds',
    ]);
  });
  it('says what is held, what is next and how much time goes on with them', () => {
    expect(offerWords(['Silver ewer'], ['Jewelled hat', 'Jewelled book'], 40.4)).toBe('We leave now with the swan-necked jug, or we go deeper for the bishop’s hat and the jewelled book. 40 seconds, and more with each scene.');
    expect(offerWords([], ['Crown'], 0.4)).toBe('We leave now with nothing, or we go deeper for the crown. 0 seconds, and more with each scene.');
  });

  it('ends by saying what was got away with, and what was left', () => {
    expect(endingWords(['Silver ewer'], ['Jewelled hat', 'Jewelled book', 'Crown'], false, 1, 3)).toBe('Out after round 1 of 3, away with the swan-necked jug. Left further in: the bishop’s hat, the jewelled book and the crown.');
    expect(endingWords(['Silver ewer', 'Jewelled hat'], ['Jewelled book', 'Crown'], true, 2, 3)).toBe('…and that’s why we didn’t try that.');
    expect(endingWords(['Silver ewer', 'Jewelled hat', 'Jewelled book', 'Crown'], [], false, 3, 3)).toBe('We have the crown. Away with the swan-necked jug, the bishop’s hat, the jewelled book and the crown.');
  });

  it('says what each of the crew did, for home', () => {
    const own = (who: string, kind: string, thing?: ThingKind, words = '') => ({ ...beat(kind, 1, thing), who, words }) as Beat;
    // The fox took the ewer and walked on to one place; the bat's hat was never reached; then each got out, the mouse never left.
    const plan = {
      crew: ['fox', 'mouse', 'bat'],
      beats: [own('fox', 'pick up', 'Silver ewer'), own('fox', 'walk'), own('bat', 'pick up', 'Jewelled hat'), own('fox', 'out', undefined, 'Out by the gate.'), own('bat', 'out', undefined, 'Out by the way they came.')],
    } as unknown as Plan;
    // Done: all but the bat's hat, which was passed by (it is not among what was taken).
    expect(crewDeeds(plan, 5, ['Silver ewer'])).toEqual([
      'Old fox took the swan-necked jug, and got out by the gate.',
      'Our mouse never had to stir.',
      'Our bat went on ahead, and got out by the way they came.',
    ]);
    // Only the first two beats done.
    expect(crewDeeds(plan, 2, ['Silver ewer'])[2]).toBe('Our bat never had to stir.');
    // Blown on the bat's beat, which counts among those over but was not done.
    expect(crewDeeds(plan, 3, ['Silver ewer'], 2)[2]).toBe('Our bat never had to stir.');
  });

  it('shows the offer plain at a glance: what leaving keeps, and what going deeper is for', () => {
    expect(offerHeld(['Silver ewer', 'Silver dog bowl'])).toBe('We keep the swan-necked jug and the silver dog bowl');
    expect(offerHeld([])).toBe('We have nothing yet');
    expect(offerNext(['Jewelled hat'])).toBe('There’s still the bishop’s hat');
    expect(offerNext(['Jewelled hat', 'Amber necklace', 'Amber necklace'])).toBe('There’s still the bishop’s hat and two amber necklaces');
    expect(offerNext([])).toBe('There’s more further in');
  });

  it('counts the pieces of a set by how many there are, wherever they come among the rest', () => {
    const set = { kind: 'Amber necklace', all: 6 } as const;
    expect(offerHeld(['Amber necklace', 'Marble king'], undefined, set)).toBe('We keep one of six amber necklaces and the big chess king');
    expect(offerHeld(['Marble king', 'Amber necklace', 'Silver fish', 'Amber necklace'], 'mouse', set)).toBe('We keep our mouse, the big chess king, two of six amber necklaces and the silver fish');
    expect(offerHeld(Array.from({ length: 6 }, () => 'Amber necklace' as const), undefined, set)).toBe('We keep all six amber necklaces');
    // None of it had yet, it is not spoken of here.
    expect(offerHeld(['Marble king'], undefined, set)).toBe('We keep the big chess king');
  });

  it('says a door both ways begin through once, and each way by itself where they part', () => {
    const along = (rooms: string[], at: number, words: string) => ({ segments: rooms.map((room) => ({ room })), at, words });
    const door = 'Just here on the left: the door, into a room. After it, a spiral stair.';
    expect(offerWay(along(['hall', 'room', 'gate'], 0, door), along(['hall', 'room', 'stair', 'chapel'], 0, door), 'by the gate', 'the chapel'))
      .toEqual(['Just here on the left: the door, into a room. Then: out by the gate; or deeper, to the chapel.']);
    expect(offerWay(along(['room', 'gate'], 0, 'Straight on: the gate.'), along(['room', 'stair'], 0, 'On the right: the stair.'), 'by the gate', 'the chapel'))
      .toEqual(['Out by the gate: Straight on: the gate.', 'Deeper, to the chapel: On the right: the stair.']);
  });

  it('heads home with the end in a few words', () => {
    expect(endingHeadline(['Crown'], false, 3, 3)).toBe('We have the crown.');
    expect(endingHeadline(['Silver ewer'], false, 1, 3)).toBe('Out after round 1 of 3.');
    expect(endingHeadline([], false, 1, 3)).toBe('Out after round 1 of 3, with nothing.');
    expect(endingHeadline(['Silver ewer'], true, 2, 3)).toBe('…and that’s why we didn’t try that.');
  });

  it('gives the end as data, for the escapes: which end, and each one’s way, room and what they carried', () => {
    const at = (who: string, kind: string, room: string, thing?: ThingKind) => ({ ...beat(kind, 1, thing), who, where: { room, floor: 1 }, words: '' }) as Beat;
    const way = (who: string, round: number, by: string) => ({ who, round, by, route: { path: [], length: 0, through: [] }, target: 0 });
    const plan = {
      crew: ['fox', 'mouse', 'bat'],
      beats: [at('fox', 'pick up', 'hall', 'Silver ewer'), at('bat', 'pick up', 'chapel', 'Jewelled hat'), at('fox', 'out', 'gate hall')],
      starts: [{ who: 'fox', where: { room: 'wall' } }, { who: 'mouse', where: { room: 'cellar' } }, { who: 'bat', where: { room: 'tower' } }],
      waysOut: [way('fox', 1, 'gate'), way('mouse', 1, 'underneath'), way('bat', 1, 'from above'), way('fox', 2, 'over the wall')],
    } as unknown as Plan;
    // Left after round 1: the fox out by the gate with the ewer; the mouse never left the cellar; the bat, blown on, carried nothing.
    expect(endOf(plan, 3, ['Silver ewer'], 'blown', 1, 1)).toEqual({
      kind: 'blown',
      escapes: [
        { who: 'fox', by: 'gate', room: 'gate hall', carrying: ['Silver ewer'] },
        { who: 'mouse', by: 'underneath', room: 'cellar', carrying: [] },
        { who: 'bat', by: 'from above', room: 'tower', carrying: [] },
      ],
    });
    // After round 2 the fox's way out is over the wall.
    expect(endOf(plan, 3, ['Silver ewer', 'Jewelled hat'], 'prize', 2).escapes.map(({ by, carrying }) => `${by} ${carrying.join()}`)).toEqual(['over the wall Silver ewer', 'underneath ', 'from above Jewelled hat']);
  });
});

describe('making the plan', () => {
  // At 60, 30, 15, 5 and 2 pictures a second.
  it('is given more of each picture where pictures come slowly, and never more than 60 ms', () => {
    expect([16, 32, 64, 200, 480, 5000].map((since) => planningShare(since))).toEqual([4, 4, 8, 25, 60, 60]);
  });

  it('is given all of each picture but what the rest of the page took, while nothing can be played', () => {
    // The rest took 2, 10, 30 and 45 ms of the last picture: of 50 that leaves 48, 40, 20 and 5 (8 at least).
    expect([2, 10, 30, 45].map((rest) => planningShare(rest + 40, true, rest))).toEqual([48, 40, 20, 8]);
  });

  it('is given as long as the rest of the page, up to 250 ms, where that alone is longer than a twentieth of a second', () => {
    expect([50, 80, 250, 400].map((rest) => planningShare(rest + 40, true, rest))).toEqual([50, 80, 250, 250]);
  });
});
