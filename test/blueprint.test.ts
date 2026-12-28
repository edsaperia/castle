import { describe, expect, it } from 'vitest';
import { byHand } from '../src/castle/drawnByHand';
import { sketched } from '../src/heist/scenes/sketch';
import { blueprintOf, timetable } from '../src/castle/blueprint';
import { DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { USUAL_RECIPE } from './helpers/usualRecipe';

const PRINTS = [
  // The demo's great towers go on two floors over the top room, in this one.
  { recipe: USUAL_RECIPE, seed: 1 }, { recipe: DEMO_RECIPE, seed: 1 }, { recipe: { ...USUAL_RECIPE, curtainWall: 'concentric', symmetry: 'eightfold' } as const, seed: 1 },
].map(({ recipe, seed }) => blueprintOf(firstPlan(recipe, seed)));

describe('a castle’s blueprint', () => {
  it('has the whole outer edge: every piece of it joins the next', () => {
    for (const { outline } of PRINTS) {
      const ends = new Map<string, number>();
      for (const line of outline) for (const [x, y] of line) {
        const key = `${Math.round(x * 100)} ${Math.round(y * 100)}`;
        ends.set(key, (ends.get(key) ?? 0) + 1);
      }
      expect(outline.length).toBeGreaterThan(30);
      expect([...ends.values()].every((count) => count % 2 === 0)).toBe(true);
    }
  });

  it('has walls on each floor, and paths from the front gate at the foot of the sheet to the crown', () => {
    expect(PRINTS.map(({ floors }) => floors.length)).toEqual([6, 8, 6]);
    for (const { floors, paths, crown, extent } of PRINTS) {
      for (const lines of floors) expect(lines.length).toBeGreaterThan(10);
      expect(paths).toHaveLength(4);
      for (const path of paths) {
        const [[x, y]] = path;
        expect(x).toBeCloseTo(0, 6);
        // On the castle's edge, at its foot.
        expect(y - extent.low).toBeLessThan(2);
        expect(path.at(-1)).toEqual(crown);
        // Each step is to a cell beside the last, whose middles are never more than an octagon and a half apart.
        for (let i = 1; i < path.length; i++) expect(Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])).toBeLessThan(2.5);
      }
    }
  });

  it('is drawn in its maker’s order: the wall, the floors from the ground up, the stairs, then the paths, and all of the time is used', () => {
    const stages = timetable(PRINTS[0]);
    expect(stages.map(({ stage }) => ('number' in stage ? `${stage.kind} ${stage.number}` : stage.kind))).toEqual([
      'outline', 'floor 1', 'floor 2', 'floor 3', 'floor 4', 'floor 5', 'floor 6', 'stairs', 'path 1', 'path 2', 'path 3', 'path 4',
    ]);
    expect(stages[0].from).toBe(0);
    expect(stages.at(-1)!.to).toBeCloseTo(1, 9);
    stages.slice(1).forEach(({ from }, i) => expect(from).toBe(stages[i].to));
  });
});

it('is in pencil: the same strokes on the table, on the way down and between two scenes, and near what they are of', () => {
  const print = PRINTS[0];
  const own = byHand(print);
  // The table's has only its ground floor, and more sheet round it.
  expect(byHand({ ...print, floors: print.floors.slice(0, 1), extent: { left: -99, right: 99, low: -99, top: 99 } })).toBe(own);
  expect(own.outline).toEqual(sketched(print.outline));
  expect(own.floor(0)).toEqual(sketched(print.floors[0]));
  // Every wheel is about its own stair, and not quite round.
  const spots = own.stairs.flatMap(({ points }) => points);
  for (const { at: [x, y], radius } of print.stairs) {
    const mine = spots.filter(([u, v]) => Math.hypot(u - x, v - y) < radius * 1.3).map(([u, v]) => Math.hypot(u - x, v - y) / radius);
    expect(mine.length).toBeGreaterThan(20);
    expect(new Set(mine.map((far) => far.toFixed(3))).size).toBeGreaterThan(10);
  }
  // A way strays from the ruled line, and still ends where it ends.
  own.paths.forEach((path, i) => {
    expect(path.length).toBeGreaterThan(print.paths[i].length);
    path.at(-1)!.forEach((one, k) => expect(one).toBeCloseTo(print.paths[i].at(-1)![k]));
  });
});
