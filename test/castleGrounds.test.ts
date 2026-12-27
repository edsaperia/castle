import { describe, expect, it } from 'vitest';
import { onRoad } from '../src/castle/approach';
import { fromLine, groundOf } from '../src/castle/garden';
import { DEMO_RECIPE, type Castle } from '../src/castle/createCastle';
import { entrancesOf, inFrame, outOfFrame } from '../src/castle/entrances';
import { inside, mownAt } from '../src/castle/grounds';
import type { RecipeRequest } from '../src/recipe/recipe';
import { heightAt, valueAt } from '../src/terrain/heightfield';
import { waypointsOf, walkTo, wayUp } from './helpers/walkRoutes';
import { castleInSteps } from './helpers/castleInSteps';

/** One on each kind of site, and one of each kind of entrance that has a road. */
const RECIPES: [string, RecipeRequest, number][] = [
  ['a gatehouse in a valley', { siteKind: 'valley', entrance: 'gatehouse' }, 1],
  ['a moat in a valley', { siteKind: 'valley', entrance: 'moat' }, 2],
  ['a gatehouse in a wide valley', { siteKind: 'valley', entrance: 'gatehouse' }, 2],
  ['a barbican on a crag', { siteKind: 'crag', entrance: 'barbican' }, 2],
  ['a porch on the coast', { siteKind: 'coast', entrance: 'porch' }, 3],
  ['a gatehouse over a gorge', { siteKind: 'gorge', entrance: 'gatehouse' }, 2],
  ['a moat beside a river', { siteKind: 'river', entrance: 'moat' }, 1],
];
const castles: Castle[] = [];
for (const [, recipe, seed] of RECIPES) castleInSteps({ ...DEMO_RECIPE, ...recipe }, seed, (castle) => { castles.push(castle); });
const EACH = RECIPES.map(([name], i) => [name, i] as const);

/** The castle's trees, in the plan. */
function treesOf({ ground: { terrain, toPlan } }: Castle): [number, number][] {
  const m = toPlan.elements;
  return terrain.trees.map(({ x, y }) => [m[0] * x + m[8] * -y + m[12], -(m[2] * x + m[10] * -y + m[14])]);
}
/** The land's height at a place in the plan, over the plan's zero, and where that is on the map. */
function landOf({ ground: { terrain, toPlan } }: Castle) {
  const back = toPlan.clone().invert().elements;
  const onMap = (x: number, y: number) => [back[0] * x + back[8] * -y + back[12], -(back[2] * x + back[10] * -y + back[14])] as const;
  return { onMap, height: (x: number, y: number) => heightAt(terrain.field, ...onMap(x, y)) + toPlan.elements[13] };
}

describe('the road of a finished castle', () => {
  it.each(EACH)('is walked from its start to the gate in 40 seconds at the fast pace: %s', (_, i) => {
    const { plan, level, start, ground } = castles[i];
    const places = [...wayUp(plan, ground.approach), waypointsOf(plan, plan.routes[0])[0]];
    walkTo(level, start, places);
    const far = places.slice(1).reduce((all, { at: [x, y] }, k) => all + Math.hypot(x - places[k].at[0], y - places[k].at[1]), 0);
    // 3.5 m a second is 1.75 units.
    expect(far / 1.75).toBeLessThan(40);
    expect(far / 1.75).toBeGreaterThan(12);
  });

  it.each(EACH)('starts with the player on it, looking along it: %s', (_, i) => {
    const { start, ground } = castles[i];
    const { path } = ground.approach!;
    expect(onRoad(ground.approach!, start.x, -start.z).away).toBeLessThan(1e-6);
    // The road goes on behind the player.
    expect(Math.hypot(path.at(-1)!.at[0] - start.x, path.at(-1)!.at[1] + start.z)).toBeGreaterThan(2);
    // Two metres to six straight on, they are still on its paving.
    for (const ahead of [1, 2, 3]) expect(onRoad(ground.approach!, start.x - Math.sin(start.yaw) * ahead, -(start.z - Math.cos(start.yaw) * ahead)).away).toBeLessThan(0.95);
  });

  it.each(EACH)('is clear of trees, and starts among them where a wood is near: %s', (_, i) => {
    const castle = castles[i];
    const trees = treesOf(castle);
    expect(trees.length).toBeGreaterThan(100);
    expect(Math.min(...trees.map(([x, y]) => onRoad(castle.ground.approach!, x, y).away))).toBeGreaterThan(2);
    const near = trees.filter(([x, y]) => Math.hypot(x - castle.start.x, y + castle.start.z) < 6).length;
    // Counted by eye from the pictures: a headland can have no wood within reach.
    if (castle.plan.recipe.siteKind !== 'coast') expect(near).toBeGreaterThanOrEqual(5);
  });
});

describe('the grounds of a finished castle', () => {
  const placesOf = (castle: Castle, i: number) => {
    const { at: [u, v], half: [a, b] } = castle.ground.grounds!.plots[i];
    return [-1, -0.5, 0, 0.5, 1].flatMap((s) => [-1, -0.5, 0, 0.5, 1].map((t) => [u + s * a, v + t * b] as const));
  };

  it('are laid round every castle, with plots in a valley', () => {
    for (const { ground } of castles.slice(0, 3)) expect(ground.grounds!.plots.length).toBeGreaterThanOrEqual(3);
    // The road goes through the plots before both gatehouses. Past the moat the land there is too steep for plots.
    for (const { ground } of [castles[0], castles[2]]) expect(ground.grounds!.plots.filter(({ isCrossed }) => isCrossed).length).toBeGreaterThanOrEqual(2);
    // And over 5 of lawn at least, before every one.
    for (const { ground, plan } of castles.slice(0, 3)) {
      const onLawn = ground.approach!.path.filter(({ at: [x, y] }) => mownAt(ground.grounds!, ...(inFrame(entrancesOf(plan)[0], x, y) as [number, number])) > 0.5);
      expect(onLawn.length * 0.45).toBeGreaterThan(5);
    }
    // A net of one place a unit, so 200 of them are 800 square metres.
    for (const { ground } of castles) expect(ground.grounds!.lawn.filter((share) => share > 127).length).toBeGreaterThan(200);
  });

  it.each(EACH)('are flat, dry and clear, and clear of the castle’s own stone: %s', (_, i) => {
    const castle = castles[i];
    const [front] = entrancesOf(castle.plan);
    const { height, onMap } = landOf(castle);
    const { terrain } = castle.ground;
    const trees = treesOf(castle).map(([x, y]) => inFrame(front, x, y));
    castle.ground.grounds!.plots.forEach((plot, k) => {
      const places = placesOf(castle, k).map(([u, v]) => outOfFrame(front, u, v));
      const heights = places.map(([x, y]) => height(x, y));
      // From corner to corner of a plot 5.2 across is 7.35, and nothing steeper than 0.24 is laid out.
      if (castle.ground.grounds!.plots[k].kind !== 'maze') expect(Math.max(...heights) - Math.min(...heights), `plot ${k}`).toBeLessThan(1.77);
      for (const [x, y] of places) {
        expect(valueAt(terrain.field, terrain.riverDepth, ...onMap(x, y))).toBeLessThan(0.05);
        const { storeys } = castle.dressed;
        expect(storeys.at(1, storeys.cellAt(x, y))).toBeUndefined();
      }
      expect(trees.filter(([u, v]) => inside(plot, u, v) > 0)).toEqual([]);
    });
  });

  it.each(EACH)('have pieces that stand in the ground of their plots, clear of the road, its trees and what stands before the gate: %s', (_, i) => {
    const castle = castles[i];
    const [front] = entrancesOf(castle.plan);
    const { height } = landOf(castle);
    const { grounds, approach } = castle.ground;
    // What lies on the ground, follows it (planting.test.ts); arbours stand over the paths; and the maze has a middle of its own.
    const { pieces: all, maze } = castle.onLand.planting!;
    const isLoose = ({ at, model: { kind } }: (typeof all)[number]) => !['Flower bed', 'Knot garden', 'Rose arbour'].includes(kind) && !(maze && grounds!.plots.some((plot) => plot.kind === 'maze' && inside(plot, ...(inFrame(front, ...(at as [number, number])) as [number, number])) > 0));
    const pieces = all.filter(isLoose);
    for (const { model, at, fall, facing } of all) {
      const { kind } = model;
      if (kind === 'Flower bed' || kind === 'Knot garden') continue;
      // Set 8 cm into the ground at its middle, on purpose.
      expect(-fall! - height(...(at as [number, number])), kind).toBeCloseTo(-0.04, 3);
      const { from, to, radius } = groundOf({ model, at, facing });
      for (const end of [from, to]) {
        for (let k = 0; k < 8; k++) {
          const over = -fall! - height(end[0] + radius * Math.cos((k * Math.PI) / 4), end[1] + radius * Math.sin((k * Math.PI) / 4));
          // Uphill it is a little deeper. Downhill stone has a footing of 0.3 under it, and an arbour's posts go down by 0.15; a plant has neither.
          expect(over, kind).toBeGreaterThan(-0.15);
          expect(over, kind).toBeLessThan(kind === 'Topiary' || kind === 'Rose bush' ? 0.02 : 0.1);
        }
      }
    }
    const before = castle.dressed.garden.pieces.filter(({ at }) => castle.dressed.storeys.at(1, castle.dressed.storeys.cellAt(...(at as [number, number]))) === undefined).map(groundOf);
    for (const piece of pieces) {
      const { from, to, radius } = groundOf(piece);
      const { kind } = piece.model;
      for (const end of [from, to]) {
        const [u, v] = inFrame(front, ...(end as [number, number]));
        expect(grounds!.plots.some((plot) => inside(plot, u, v) > radius - 0.02 && !plot.isCrossed && plot.kind !== 'maze'), kind).toBe(true);
        expect(onRoad(approach!, ...(end as [number, number])).away - radius, kind).toBeGreaterThan(0.95);
        for (const other of before) expect(fromLine(end as [number, number], other) - other.radius - radius, kind).toBeGreaterThan(0.2);
      }
      const { fall, at: [x, y] } = piece;
      // The player is stopped by it.
      expect(castle.level.nearest(x, -y, -fall! + 0.05, -fall! + 0.2, 1.3)).toBeDefined();
    }
    if (i < 3) expect(pieces.length).toBeGreaterThan(4);
  });

  it('have beds, squares and mazes only where the road does not go', () => {
    for (const { ground, plan } of castles) {
      const [front] = entrancesOf(plan);
      for (const { at } of ground.approach!.path) {
        const [u, v] = inFrame(front, ...(at as [number, number]));
        for (const plot of ground.grounds!.plots) if (inside(plot, u, v) > 0) expect([plot.kind, plot.beds]).toEqual(['lawn', []]);
      }
    }
  });
});
