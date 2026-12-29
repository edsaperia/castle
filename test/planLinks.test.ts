// What came of a scene, on the plan between two (src/heist/scenes/): when what one has made so for another is told, a friend
// sprung and one led off, and what is said of it. What lies there after, and is used: test/tellingBoard.test.ts.
import { describe, expect, it } from 'vitest';
import type { Beat, Plan, PlanLink } from '../src/heist/plan';
import cells from '../src/heist/scenes/pieces.json';
import { justDone, progressOf } from '../src/heist/scenes/progress';
import { onSheet } from '../src/heist/telling/strokes';
import { caughtWords, doneWords, everyLastLine, sprungWords } from '../src/heist/scenes/words';

const beat = (who: Beat['who'], round: number, more: Partial<Beat> = {}) => ({ kind: 'walk', who, round, where: { room: 'hall', floor: 1 }, route: { path: [0, 1], length: 1 }, ...more }) as unknown as Beat;
const link = (kind: PlanLink['kind'], needs: number, who: Beat['who']): PlanLink => ({ kind, beat: needs, for: who, at: { x: 2, y: 2, z: -2 }, words: `The ${kind}, for ${who}.` });
const planOf = (beats: Beat[], crew: Plan['crew'] = ['fox', 'mouse', 'bat']) => ({ seed: 1, crew, beats }) as unknown as Plan;
const at = (plan: Plan, done: number, ...more: [ended?: { blownOn?: number }, besides?: Parameters<typeof progressOf>[5]]) => progressOf(plan, done, () => ({ x: 1, y: 0, z: 0 }), 0, ...more);

describe('a link on the plan', () => {
  const plan = planOf([beat('mouse', 1, { links: [link('key', 3, 'fox')] }), beat('mouse', 1), beat('bat', 1, { links: [link('rope', 3, 'fox')] }), beat('fox', 2), beat('mouse', 2)]);
  const isTold = (done: number, ...more: Parameters<typeof at> extends [Plan, number, ...infer R] ? R : never) => at(plan, done, ...more).isGiving;

  it('is told at the first change after it is made, though its maker had a second scene first', () => {
    expect([2, 3, 4].map((done) => isTold(done))).toEqual([true, true, false]);
  });
  it('is not told again after an offer, nor at the end, nor from a beat that the plan was blown on', () => {
    expect(isTold(2, undefined, { isSeen: true })).toBe(false);
    expect(isTold(5, {})).toBe(false);
    expect(isTold(3, { blownOn: 2 })).toBe(false);
  });
  it('is said in place of what the scene was for', () => {
    expect(doneWords(plan, 1, new Map())).toBe('The key, for fox.');
    expect(doneWords(plan, 3, new Map())).toBe('As planned.');
  });
  it('is of the round just played, and no earlier one', () => {
    expect(justDone([beat('fox', 1), beat('fox', 2), beat('fox', 2)], 3)).toHaveLength(2);
  });
});

describe('who is on the plan', () => {
  const plan = planOf([beat('fox', 1, { friend: { who: 'mouse', cell: 0, by: 'keys', node: 0 } }), beat('fox', 2), beat('mouse', 2)], ['fox']);
  it('is a friend, from when they are sprung, and is set down once', () => {
    expect(at({ ...plan, beats: [beat('fox', 1), ...plan.beats] }, 1).pawns.map(({ who }) => who)).toEqual(['fox']);
    expect(at(plan, 1)).toMatchObject({ sprung: 'mouse', pawns: [{ who: 'fox' }, { who: 'mouse' }] });
    const later = at(plan, 2);
    expect(later.pawns).toHaveLength(2);
    expect(later.sprung).toBeUndefined();
    expect(doneWords(plan, 0, new Map())).toBe('Our mouse is with us.');
  });
  it('is one who has been led off, in their cell', () => {
    const { pawns, caught } = at(planOf([beat('fox', 1), beat('bat', 1)]), 1, undefined, { caught: { who: 'mouse', at: { x: 1, y: 0, z: 0 }, to: { x: 3, y: -2, z: -1 }, isNew: true } });
    expect(pawns.find(({ who }) => who === 'mouse')).toMatchObject({ at: onSheet(3, 1), floor: 0 });
    expect(caught).toMatchObject({ at: { at: onSheet(1, 0), floor: 1 }, to: { at: onSheet(3, 1), floor: 0 }, isNew: true });
  });
  it('is said, and each line can be recorded', () => {
    const every = everyLastLine();
    for (const who of ['fox', 'mouse', 'bat', 'dachshund'] as const) for (const line of [sprungWords(who), caughtWords(who)]) expect(every).toContain(line);
    expect(caughtWords('fox')).toBe('They have me.');
  });
});

describe('what is drawn of it', () => {
  it('has each thing in its own place on the picture of the pieces', () => {
    const all = [cells.pawn, cells.paw, cells.thing].flatMap((kind) => Object.values(kind));
    all.forEach(({ at: [x, y], size: [w, h] }, i) => {
      expect(x + w).toBeLessThanOrEqual(cells.wide);
      expect(y + h).toBeLessThanOrEqual(cells.high);
      for (const { at: [u, v], size: [m, n] } of all.slice(i + 1)) expect(x + w <= u || u + m <= x || y + h <= v || v + n <= y).toBe(true);
    });
  });
});
