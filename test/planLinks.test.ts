// What one of the crew has made so for another, on the plan between two scenes (src/heist/scenes/): which links are told now
// and which only lie there, a friend sprung and one led off, how long it is all shown for, and what is said of it.
import { describe, expect, it } from 'vitest';
import type { Beat, Plan, PlanLink } from '../src/heist/plan';
import cells from '../src/heist/scenes/pieces.json';
import { alongWall, isHidden, ropeFrom, ropeTight, shading } from '../src/heist/scenes/links';
import { justDone, onSheet, progressOf } from '../src/heist/scenes/progress';
import { createTelling, planAt, timelineOf, TOLD } from '../src/heist/scenes/timeline';
import { caughtWords, doneWords, everyLastLine, sprungWords } from '../src/heist/scenes/words';

const beat = (who: Beat['who'], round: number, more: Partial<Beat> = {}) => ({ kind: 'walk', who, round, where: { room: 'hall', floor: 1 }, route: { path: [0, 1], length: 1 }, ...more }) as unknown as Beat;
const link = (kind: PlanLink['kind'], needs: number, who: Beat['who']): PlanLink => ({ kind, beat: needs, for: who, at: { x: 2, y: 2, z: -2 }, words: `The ${kind}, for ${who}.` });
const planOf = (beats: Beat[], crew: Plan['crew'] = ['fox', 'mouse', 'bat']) => ({ seed: 1, crew, beats }) as unknown as Plan;
const GRAPH = { x: [0, 1], y: [0, 0] };
const EXTENT = { left: -5, right: 5, low: -5, top: 5 };
const at = (plan: Plan, done: number, ...more: [ended?: { blownOn?: number }, besides?: Parameters<typeof progressOf>[6]]) => progressOf(plan, done, GRAPH, () => ({ x: 1, y: 0, z: 0 }), EXTENT, ...more);

describe('a link on the plan', () => {
  const plan = planOf([beat('mouse', 1, { links: [link('key', 3, 'fox')] }), beat('mouse', 1), beat('bat', 1, { links: [link('rope', 3, 'fox')] }), beat('fox', 2), beat('mouse', 2)]);
  const told = (done: number, ...more: Parameters<typeof at> extends [Plan, number, ...infer R] ? R : never) => at(plan, done, ...more).links.map(({ kind, isNew }) => `${kind}${isNew ? ' now' : ''}`);

  it('is told at the first change after it is made, though its maker had a second scene first', () => {
    expect(told(2)).toEqual(['key now']);
    expect(at(plan, 2).links[0]).toMatchObject({ from: 'mouse', to: 'fox', at: onSheet(2, 2), floor: 2 });
  });
  it('stays on the plan until it is used, and what it did to the castle stays after that; a key does not', () => {
    expect(told(3)).toEqual(['key', 'rope now']);
    expect(told(4)).toEqual(['rope']);
    expect(told(5)).toEqual(['rope']);
  });
  it('is not told again after an offer, nor at the end, nor from a beat that the plan was blown on', () => {
    expect(told(2, undefined, { isSeen: true })).toEqual(['key']);
    expect(told(5, {})).toEqual(['rope']);
    expect(told(3, { blownOn: 2 })).toEqual([]);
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
    const { pawns, caught } = at(planOf([beat('fox', 1), beat('bat', 1)]), 1, undefined, { caught: { who: 'mouse', at: { x: 1, z: 0 }, to: { x: 3, z: -1 }, isNew: true } });
    expect(pawns.find(({ who }) => who === 'mouse')!.at).toEqual(onSheet(3, 1));
    expect(caught).toMatchObject({ at: onSheet(1, 0), to: onSheet(3, 1), isNew: true });
  });
  it('is said, and each line can be recorded', () => {
    const every = everyLastLine();
    for (const who of ['fox', 'mouse', 'bat', 'dachshund'] as const) for (const line of [sprungWords(who), caughtWords(who)]) expect(every).toContain(line);
    expect(caughtWords('fox')).toBe('They have me.');
  });
});

describe('when it is told', () => {
  it('is between the tick and the pen going on, which take as long as ever', () => {
    const [plain, more] = [0, TOLD.gives].map((told) => timelineOf({ hasThing: true, isLate: false, told }).pieces[1].seconds);
    expect(more - plain).toBeCloseTo(1.7, 6);
    const [before, after] = [0.5, 0.8].map((own) => planAt(own, 0));
    // By hand: the same moments, with 1.7 s put in after 0.54 of the 3.4.
    expect(planAt((0.5 * 3.4) / 5.1, 1.7).tick).toBeCloseTo(before.tick, 6);
    expect(planAt((0.8 * 3.4 + 1.7) / 5.1, 1.7).on).toBeCloseTo(after.on, 6);
    expect(planAt((0.54 * 3.4 + 0.85) / 5.1, 1.7)).toMatchObject({ tick: 1, on: 0 });
    expect(planAt((0.54 * 3.4 + 0.85) / 5.1, 1.7).gives).toBeCloseTo(0.5, 6);
  });
  it('is none of the time where there is nothing to tell', () => {
    for (const share of [0, 0.5, 0.54, 1]) expect(planAt(share, 0).gives).toBe(0);
    expect(planAt(1, 0)).toMatchObject({ way: 1, tick: 1, on: 1 });
  });
  it('is over before the plan says who is next, however long a narrator takes', () => {
    for (const isOffer of [false, true]) for (const told of [TOLD.gives, TOLD.leadsOff]) {
      const telling = createTelling(isOffer, told);
      const lines: number[] = [];
      for (let share = 0; share <= 1; share += 0.002) {
        telling.on(share);
        lines.push(telling.line);
        const { gives, tick } = planAt(share, told, isOffer);
        if (telling.line) expect(Math.min(gives, tick), `${isOffer} ${share}`).toBe(1);
      }
      expect([lines[0], lines.at(-1)]).toEqual([0, 1]);
    }
  });
  it('fits in the offer’s longer plan too', () => {
    const plan = timelineOf({ hasThing: true, isLate: false, isOffer: true, told: TOLD.gives }).pieces[1];
    // Its own 7 s, for its words come only after what is told, and 1.7 s.
    expect(plan.seconds).toBeCloseTo(8.7, 6);
    expect(planAt(1, TOLD.gives, true)).toMatchObject({ gives: 1, on: 1 });
    // By hand: half way through what is told, after 0.54 of the offer's own 7 s, which stand still meanwhile.
    const half = planAt((0.54 * 7 + 0.85) / 8.7, TOLD.gives, true);
    expect(half.gives).toBeCloseTo(0.5, 6);
    expect(half.own).toBe(0.54);
  });
  it('leaves the offer’s own words 3 s at the least, after what is told', () => {
    const plan = timelineOf({ hasThing: false, isLate: false, isOffer: true, told: TOLD.gives }).pieces[1].seconds;
    const telling = createTelling(true, TOLD.gives);
    telling.on(1 - 3 / plan);
    expect(telling.line).toBe(1);
  });
});

describe('what is drawn of it', () => {
  it('has a door along the wall that it is in', () => {
    const [du, dv] = alongWall([0.1, 3], [[[0, 0], [0, 6]], [[-4, 0], [4, 0]]]);
    expect([du, dv]).toEqual([0, 1]);
  });
  it('has a rope go out from its window, and then along the wall towards the viewer', () => {
    for (const from of [[4, 0], [-4, 0], [3, 3], [-3, 3], [0, -4]] as const) {
      const line = ropeFrom(from, [0, 0]);
      expect(line[0]).toEqual([...from]);
      const far = line.map(([u, v]) => (u * from[0] + v * from[1]) / Math.hypot(...from) - Math.hypot(...from));
      expect(Math.max(...far)).toBeGreaterThan(2.8);
      // It never comes back in over the wall.
      expect(Math.min(...far)).toBeGreaterThanOrEqual(-1e-9);
      if (from[0]) expect(line.at(-1)![1]).toBeLessThan(from[1]);
    }
    for (const place of ropeFrom([1, 1], [1, 1])) expect(place.every(Number.isFinite)).toBe(true);
  });
  it('has one that is pulled tight go straight from the end that it was thrown from to the other, and keeps it', () => {
    const line = ropeTight([1, 2], [5, -2]);
    expect([line[0], line.at(-1), line[4]]).toEqual([[1, 2], [5, -2], [3, 0]]);
    const tight = { ...link('rope', 2, 'fox'), till: { x: 6, y: 2, z: -4 } };
    const plan = planOf([beat('bat', 1, { links: [tight] }), beat('mouse', 1), beat('fox', 2), beat('mouse', 2)]);
    for (const done of [1, 2, 3]) expect(at(plan, done).links[0]).toMatchObject({ at: onSheet(2, 2), till: onSheet(6, 4), isNew: done === 1 });
  });
  it('has a rope from the left side lie no further out than it may', () => {
    const [free, held] = [-Infinity, -5.5].map((leftmost) => Math.min(...ropeFrom([-4, 0], [0, 0], leftmost).map(([u]) => u)));
    expect(free).toBeLessThan(-6.8);
    expect(held).toBeGreaterThan(-5.8);
    // On the other side there is nothing to keep clear of.
    expect(ropeFrom([4, 0], [0, 0], -5.5)).toEqual(ropeFrom([4, 0], [0, 0]));
  });
  it('is hidden by a pawn that stands before it, and by none beside it or beyond it', () => {
    // By hand, at 0.01 m to a unit: a pawn hides 4.5 to each side of its foot, 2 before it and 10.5 beyond.
    expect(isHidden([0, 6], [0, 0], 0.01)).toBe(true);
    expect(isHidden([6, 6], [0, 0], 0.01)).toBe(false);
    expect(isHidden([0, 12], [0, 0], 0.01)).toBe(false);
    expect(isHidden([0, -3], [0, 0], 0.01)).toBe(false);
  });
  it('shades about its room’s middle', () => {
    for (const line of shading([10, 10])) for (const [u, v] of line) expect(Math.hypot(u - 10, v - 10)).toBeLessThan(2.8);
  });
  it('has each thing in its own place on the picture of the pieces', () => {
    const all = [cells.pawn, cells.paw, cells.thing].flatMap((kind) => Object.values(kind));
    all.forEach(({ at: [x, y], size: [w, h] }, i) => {
      expect(x + w).toBeLessThanOrEqual(cells.wide);
      expect(y + h).toBeLessThanOrEqual(cells.high);
      for (const { at: [u, v], size: [m, n] } of all.slice(i + 1)) expect(x + w <= u || u + m <= x || y + h <= v || v + n <= y).toBe(true);
    });
  });
});
