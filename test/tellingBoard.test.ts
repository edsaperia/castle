// What is drawn of a telling (src/heist/telling/strokes.ts and board.ts, src/heist/scenes/paper.ts), by hand, on ways and
// plans that have only what each is about. That it is so of the castles that are played is held in test/plannedHeists*.test.ts.
import { describe, expect, it } from 'vitest';
import type { Pages } from '../src/castle/pages';
import type { NamedRoom } from '../src/heist/places';
import type { Beat, Plan } from '../src/heist/plan';
import { framed, layOut, onPage, onSide, PAGE, sideLines } from '../src/heist/scenes/paper';
import { boardOf, liesOf, withWords } from '../src/heist/telling/board';
import { crossing, fromTheSide, onSheet, onThePage, simplified, withoutKnots, type OnSheet } from '../src/heist/telling/strokes';
import { tellingOf } from '../src/heist/telling/telling';

describe('a way as a hand draws it', () => {
  // Along the ground, up a stair of two floors, and along the third.
  const graph = { x: [0, 4, 4, 4, 8], y: [0, 0, 1, 2, 2], floor: [1, 1, 2, 3, 3] };
  it('is level strokes from the side, and one dotted line for a stair, though it passes a floor', () => {
    // By hand: to the right by (x - y) / √2, and 2 up for each floor.
    expect(fromTheSide([0, 1, 2, 3, 4], graph).map(({ from, to, isDotted }) => [...from, ...to].map((one) => Number(one.toFixed(3))).concat(Number(isDotted)))).toEqual([
      [0, 0, 2.828, 0, 0], [2.828, 0, 1.414, 4, 1], [1.414, 4, 4.243, 4, 0],
    ]);
  });
  it('is on the page of a floor only what is on that, and says whether it begins there', () => {
    expect(onThePage([0, 1, 2, 3, 4], graph, 3)).toEqual({ line: [onSheet(4, 2), onSheet(8, 2)], isWhole: false });
    expect(onThePage([0, 1, 2, 3, 4], graph, 1).isWhole).toBe(true);
    expect(onThePage([0, 1], graph, 5)).toEqual({ line: [], isWhole: false });
  });
  it('leaves out the loops, and never crosses itself', () => {
    const knot: OnSheet[] = [[0, 0], [6, 0], [6, 4], [3, 4], [3, -3]];
    const line = withoutKnots(knot);
    expect(line).toEqual([[0, 0], [3, 0], [3, -3]]);
    for (let a = 0; a < line.length - 1; a++) for (let b = a + 2; b < line.length - 1; b++) expect(crossing(line[a], line[a + 1], line[b], line[b + 1])).toBeUndefined();
  });
  it('is a few strokes, however long and crooked', () => {
    const stairs = Array.from({ length: 80 }, (_, i): OnSheet => [Math.ceil(i / 2) * 3, Math.floor(i / 2) * 3]);
    expect(simplified(stairs).length).toBeLessThanOrEqual(10);
    expect([simplified(stairs)[0], simplified(stairs).at(-1)]).toEqual([stairs[0], stairs.at(-1)]);
    // Along a wall, with a step aside no wider than a pencil: one stroke.
    expect(simplified([[0, 0], [4, 0.6], [8, 0]])).toEqual([[0, 0], [8, 0]]);
  });
});

const square = (u: number, v: number, half: number): OnSheet[] => [[u - half, v - half], [u + half, v - half], [u + half, v + half], [u - half, v + half]];
const PAGES = {
  extent: { left: -20, right: 20, low: -15, top: 25 }, outline: [], floors: new Map([[1, []], [2, []]]),
  rooms: new Map([['kitchen', { floor: 1, cells: [square(-4, 0, 2)], middle: [-4, 0], things: [] }], ['hall', { floor: 2, cells: [square(6, 6, 4)], middle: [6, 6], things: [] }]]),
  side: { lowest: 0, highest: 2, blocks: [{ floor: 0, left: -5, right: 5, isTop: false }, { floor: 1, left: -20, right: 5, isTop: false }, { floor: 1, left: 5, right: 20, isTop: true }, { floor: 2, left: -20, right: 5, isTop: true }] },
} as unknown as Pages;

describe('the plan on the table', () => {
  const NAMES = new Map(['kitchen', 'hall'].map((name) => [name, { room: name, name, short: name, isOnly: true, isNotable: true } as unknown as NamedRoom]));
  const graph = { x: [0, 1, 2, 3], y: [0, 0, 0, 0], height: [0, 0, 2, 2], floor: [1, 1, 2, 2], room: ['start', 'kitchen', 'hall', 'hall'] };
  const beat = (who: Beat['who'], room: string, path: number[], more: object = {}) => ({ kind: 'walk', who, round: 1, hour: 20, target: 9, where: { room, floor: room === 'hall' ? 2 : 1 }, route: { path, length: 4, through: [] }, ...more }) as unknown as Beat;
  const at = { x: 3, y: 2, z: 0 };
  const plan = { seed: 1, crew: ['mouse', 'bat', 'fox'], windows: [{ room: 'hall', at, by: 0, for: 2 }], beats: [
    beat('mouse', 'hall', [0, 1, 2, 3], { kind: 'unlatch' }), beat('fox', 'kitchen', [0, 1], { kind: 'pick up', item: { kind: 'Crown', on: 'the table', at: { x: 1, y: 0.4, z: 0 } } }), beat('bat', 'hall', [3, 2], { comesIn: { name: 'glide', round: 1, seed: 1 } }),
  ] } as unknown as Plan;
  const tokens = (done: number, soFar = {}) => liesOf(plan, done, NAMES, graph, soFar).map(({ id, state }) => `${id} ${state}`);

  it('has all there is to take from the first, and what is set up from its scene until the one that uses it', () => {
    expect(tokens(0)).toEqual(['thing Crown there']);
    expect(tokens(1)).toEqual(['thing Crown there', 'window 2 set up']);
    expect(tokens(3)).toEqual(['thing Crown there']);
  });
  it('has nothing of what was taken, nor of what came to nothing', () => {
    expect(tokens(1, { undone: new Set([0]) })).toEqual(['thing Crown there']);
    expect(tokens(1, { isTaken: () => true })).toEqual(['window 2 set up']);
  });
  it('has a step for each phrase: a page with the room, its line as the rooms on the way are named, and through the air from over the roofs', () => {
    const told = (i: number) => { const telling = tellingOf(plan, i, NAMES, graph); return { telling, board: boardOf(plan, i, telling, NAMES, graph, PAGES) }; };
    const first = told(0);
    expect(first.board.steps).toHaveLength(first.telling.phrases.length);
    expect(first.board.steps[0]).toMatchObject({ page: { floor: 2, room: 'hall', name: 'hall' }, line: [] });
    expect(first.board.steps[1]).toMatchObject({ words: 'Through the kitchen.', rooms: [{ room: 'kitchen', floor: 1 }] });
    expect(first.board.steps[1].line.length).toBeGreaterThan(1);
    const flies = told(2).board.steps;
    expect(flies.slice(0, 2).map(({ page, isAir }) => [page?.floor, isAir])).toEqual([['roofs', true], [2, undefined]]);
    expect(flies[0].tokens).toMatchObject([{ id: 'window 2', state: 'used' }]);
    // One that is said first, for which nothing is drawn, keeps the rest in step.
    expect(withWords(first.board, 'Luckily.').steps.map(({ words }) => words)).toEqual(['Luckily.', ...first.telling.phrases.map(({ words }) => words)]);
  });
  it('is laid out so that the side view and the page are beside each other, and all told of is on it', () => {
    const { scale, lines, floors } = sideLines(PAGES);
    for (const beside of [0, 1]) for (const u of [scale.left, scale.right]) for (const high of [scale.low, scale.top]) {
      const [x, y] = onSide(layOut(scale, beside), [u, high]);
      expect(Math.abs(x)).toBeLessThanOrEqual(0.451);
      expect(Math.abs(y - 0.06)).toBeLessThanOrEqual(0.2251);
      if (beside) expect(x).toBeLessThan(PAGE.at[0] - PAGE.wide / 2 + 0.03);
    }
    // No wall where one part of a floor goes on into the next, and a line between the floors.
    expect(lines.filter(([[a], [b]]) => a === 5 && b === 5 )).not.toContainEqual([[5, 0], [5, 2 * scale.steep]]);
    expect(floors.length).toBeGreaterThan(0);
    const step = { words: '', who: 'fox' as const, side: [], line: [onSheet(0, 0), onSheet(9, -9)], isWhole: true, tokens: [], page: { floor: 1, room: 'kitchen' } };
    const seen = framed(PAGES, step, [step]);
    for (const place of [...step.line, ...square(-4, 0, 2)]) {
      const [x, y] = onPage(seen, place, 0);
      expect(Math.abs(x - PAGE.at[0])).toBeLessThan(PAGE.wide / 2);
      expect(Math.abs(y - PAGE.at[1])).toBeLessThan(PAGE.high / 2);
    }
  });
});
