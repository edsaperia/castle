// When it goes wrong (src/heist/scenes/, docs/heist/scenes.md): what counts as a slip and what Fox says of each, the line that is
// rubbed out on the plan and the one drawn in its place, and the stop at the end of a plan that is blown.
import { describe, expect, it } from 'vitest';
import type { Beat, Plan } from '../src/heist/plan';
import { isAnother, onSheet, progressOf } from '../src/heist/scenes/progress';
import { bendAt, createTelling, planAt, RUBS_FOR, timelineOf } from '../src/heist/scenes/timeline';
import { backupWords, everyLineWrong, insteadWords, justSoWords, slippedWords, slipWords } from '../src/heist/scenes/wentWrong';
import { doneWords, everyLastLine } from '../src/heist/scenes/words';
import { createSlips } from '../src/heist/slips';

describe('the slips of a heist', () => {
  it('are counted in the order that they come, a beat once, and those told at once among them', () => {
    const slips = createSlips();
    slips.note(1, 'missed');
    slips.note(1, 'loud');
    expect(slips.now()).toBe(2);
    slips.note(4, 'passed');
    expect([0, 1, 4].map(slips.nthOf)).toEqual([undefined, 1, 3]);
    // The first why of a beat is kept.
    expect([0, 1, 4].map(slips.whyOf)).toEqual([undefined, 'missed', 'passed']);
    slips.clear();
    slips.note(2, 'seen');
    expect([1, 2].map(slips.nthOf)).toEqual([undefined, 1]);
    expect(slips.whyOf(2)).toBe('seen');
  });
  it('have the way that was walked, a step to each metre, and each beat its own', () => {
    const slips = createSlips();
    for (let x = 0; x <= 2; x += 0.1) slips.walk(0, { x, z: 1 });
    slips.walk(1, { x: 9, z: 9 });
    expect(slips.walked(0).length).toBeGreaterThanOrEqual(4);
    expect(slips.walked(0).length).toBeLessThanOrEqual(5);
    expect(slips.walked(1)).toEqual([{ x: 9, z: 9 }]);
    expect(slips.walked(2)).toEqual([]);
  });
});

describe('what is said at the end', () => {
  it('has several tellings, by the castle’s seed, and owns to a slip', () => {
    expect([0, 1, 2, 3].map(insteadWords)).toEqual(['So. Instead…', 'Right. A clean sheet.', 'So here’s what we do instead.', 'So. Instead…']);
    expect([justSoWords(0), justSoWords(1), justSoWords(1, true)]).toEqual(['And that is exactly how it went.', 'Just as I said it would.', 'And that is exactly how it went. Nearly.']);
  });
});

describe('what is said of a slip', () => {
  it('is not the same twice running in any castle, and after the third nothing', () => {
    for (let seed = 0; seed < 60; seed++) {
      const all = [1, 2, 3].map((nth) => backupWords(seed, nth));
      expect(new Set(all).size).toBe(3);
      expect(all).not.toContain(undefined);
      expect([4, 5].map((nth) => backupWords(seed, nth))).toEqual([undefined, undefined]);
      expect(everyLineWrong()).toEqual(expect.arrayContaining(all));
    }
    expect(everyLastLine()).toEqual(expect.arrayContaining(everyLineWrong()));
  });
  it('says first what went wrong, so that the backup is for something (#366)', () => {
    expect(slippedWords('missed', 'The shot', 'Luckily, old fox has a backup plan.')).toBe('The shot went wrong. Luckily, old fox has a backup plan.');
    expect(slipWords('passed', 'The steady paw')).toBe('We never did the steady paw.');
    expect([slipWords('seen', 'Past the guards'), slipWords('loud', 'The shot')]).toEqual(['A guard saw us.', 'Somebody heard us.']);
    // A minigame not called "The …" is not named.
    expect([slipWords('missed', 'One swoop'), slipWords('passed', 'Over the roofs'), slipWords('missed')]).toEqual(['That went wrong.', 'We went on without it.', 'That went wrong.']);
    expect(everyLineWrong()).toEqual(expect.arrayContaining(['A guard saw us.', 'Somebody heard us.', 'That went wrong.', 'We went on without it.']));
  });
  it('is in place of what was got, but never of a friend let out or of a thing made ready for another', () => {
    const beat = (more: object) => ({ kind: 'walk', who: 'fox', round: 1, where: { room: 'hall', floor: 1 }, route: { path: [0], length: 1 }, ...more }) as unknown as Beat;
    const said = (more: object) => doneWords({ beats: [beat(more)] } as unknown as Plan, 0, new Map(), true, 'Luckily.');
    expect(said({ item: { kind: 'Crown' } })).toBe('Luckily.');
    expect(said({})).toBe('Luckily.');
    expect(said({ friend: { who: 'mouse' } })).toBe('Our mouse is with us.');
    expect(said({ links: [{ words: 'The door is open.' }] })).toBe('The door is open.');
  });
});

describe('the other line on the plan', () => {
  const GRAPH = { x: [0, 10], y: [0, 0] };
  const EXTENT = { left: -5, right: 5, low: -5, top: 5 };
  const plan = { crew: ['fox', 'mouse'], beats: [
    { kind: 'pick up', who: 'fox', round: 1, where: { room: 'hall' }, route: { path: [0, 1], length: 10 }, item: { kind: 'Book', at: { x: 11, y: 0, z: 0 } } },
    { kind: 'walk', who: 'mouse', round: 1, where: { room: 'hall' }, route: { path: [1, 0], length: 10 } },
  ] } as unknown as Plan;
  // Round by the north, which is the drawing's -z, 6 grid units off the plan's straight line.
  const walked = [{ x: 0, z: 0 }, { x: 5, z: -6 }, { x: 10, z: 0 }];
  const at = (more: object) => progressOf(plan, 1, GRAPH, () => ({ x: 1, y: 0, z: 0 }), EXTENT, undefined, more);

  it('is drawn where it went 6 m or more from the plan’s, and not for a step aside', () => {
    const line = [onSheet(0, 0), onSheet(5, 0), onSheet(10, 0)];
    expect(isAnother(walked, line)).toBe(true);
    expect(isAnother([{ x: 1, z: 0 }, { x: 5, z: -2 }], line)).toBe(false);
  });
  it('rubs out the plan’s line, and has the way that was walked in its place, still to the thing taken', () => {
    const { bend, ways } = at({ walked });
    expect(bend).toEqual({ was: { who: 'fox', line: [onSheet(0, 0), onSheet(10, 0), onSheet(11, 0)] } });
    expect(ways.at(-1)!.line).toEqual([onSheet(0, 0), onSheet(5, 6), onSheet(10, 0), onSheet(11, 0)]);
  });
  it('is not rubbed out twice, once it was told at an offer', () => {
    expect(at({ walked, isSeen: true }).bend).toBeUndefined();
    expect(at({}).bend).toBeUndefined();
  });

  it('is rubbed out before the other is drawn, and the plan is up for as much longer', () => {
    const usual = timelineOf({ hasThing: true, isLate: false });
    const bent = timelineOf({ hasThing: true, isLate: false, rubs: RUBS_FOR });
    expect(bent.pieces.map(({ part }) => part)).toEqual(usual.pieces.map(({ part }) => part));
    expect(bent.total - usual.total).toBeCloseTo(RUBS_FOR, 6);
    // By hand: 1.4 s of 4.8.
    const [half, over] = [0.7 / 4.8, 1.4 / 4.8].map((share) => planAt(share, 0, false, RUBS_FOR));
    expect(half).toMatchObject({ tick: 0, on: 0 });
    expect(half.rubs).toBeCloseTo(0.5, 6);
    expect(half.way).toBeLessThanOrEqual(0);
    expect(over.rubs).toBe(1);
    expect(over.way).toBeLessThanOrEqual(0);
    expect(planAt(1, 0, false, RUBS_FOR)).toMatchObject({ rubs: 1, way: 1, tick: 1, on: 1 });
    // The second line comes when it would have, and that much later.
    const telling = createTelling(false, 0, false, RUBS_FOR);
    telling.on((1.4 + 0.54 * 3.4) / 4.8);
    expect(telling.line).toBe(0);
    telling.on((1.4 + 0.56 * 3.4) / 4.8);
    expect(telling.line).toBe(1);
  });
  it('in the middle of a scene is all there is: the plan for a few seconds, one line out and then the other in', () => {
    const { pieces, total } = timelineOf({ hasThing: false, isLate: false, before: 4, isBend: true });
    expect(pieces.map(({ part }) => part)).toEqual(['plan']);
    expect(total).toBeGreaterThan(2.5);
    expect(total).toBeLessThan(4.5);
    expect(bendAt(0)).toEqual({ rubs: 0, draws: 0 });
    expect(bendAt(0.4)).toEqual({ rubs: 1, draws: 0 });
    expect(bendAt(1)).toEqual({ rubs: 1, draws: 1 });
  });
});

it('a plan that is blown ends in a grab, and a picture that stands still, with nobody seen to get away', () => {
  const { pieces } = timelineOf({ hasThing: false, isLate: false, isEnd: true, isStopped: true });
  expect(pieces.map(({ part }) => part)).toEqual(['caught', 'stopped']);
  expect(pieces[0].seconds).toBeLessThan(1.2);
});
