import { beforeAll, describe, expect, it } from 'vitest';
import { onRoad, type Approach } from '../src/castle/approach';
import { buildLand, castleSolids, DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { OUTDOORS } from '../src/castle/doors';
import { entrancesOf, isUnderEntrance } from '../src/castle/entrances';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import type { GardenPiece } from '../src/castle/garden';
import { fitBench, fitHedge, fitPath, fitRound, PILLAR_STATES, STATUE_FIGURES, type GardenModel } from '../src/gardenFitting';
import { createMaterialLibrary, type MaterialLibrary } from '../src/materials/library';
import type { Level } from '../src/player/level';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import type { RecipeRequest } from '../src/recipe/recipe';
import { createMeshLevel, openMeshLevel } from '../src/player/meshLevel';
import { gardenPiece, gardenShapes } from '../src/props/garden';
import { propBounds } from '../src/props/parts';
import { each } from './helpers/castleChecks';

const castles: DressedCastle[] = [];
/** The land each stands on, with its road. */
const lands: Level[] = [];
const roads: (Approach | null)[] = [];
let library: MaterialLibrary;
// One of each kind of entrance, on different sites: each planned, dressed and put on its land in a hook of its own, for
// all six in one took nearly half a minute.
const ASKED: [RecipeRequest, number][] = [
  [DEMO_RECIPE, 1], [{ ...DEMO_RECIPE, floors: 4, otherDestinationRooms: 4, entrance: 'plain' }, 7], [{ ...DEMO_RECIPE, floors: 4, symmetry: 'mirror', entrance: 'porch' }, 5],
  [{ ...DEMO_RECIPE, siteKind: 'crag', curtainWall: 'octagonal', entrance: 'barbican' }, 2], [{ ...DEMO_RECIPE, entrance: 'moat' }, 3], [{ ...DEMO_RECIPE, entrance: 'gatehouse' }, 2],
];
ASKED.forEach(([recipe, seed], i) => {
  let plan: FloorPlan;
  beforeAll(() => { plan = firstPlan(recipe, seed); });
  beforeAll(() => { castles[i] = dressCastle(plan); });
  beforeAll(() => {
    const { level, ground } = buildLand(plan.recipe, plan.seed, { plan });
    lands[i] = openMeshLevel(level);
    roads[i] = ground.approach;
  });
});
beforeAll(() => { library = createMaterialLibrary(3); });

/** How far a piece reaches from its middle, across its front and back to front, worked out from its size alone. */
const halves = ({ kind, width, height }: GardenModel): [number, number] =>
  (kind === 'Garden path' ? [width / 2, height / 2] : kind === 'Hedge' ? [width / 2, 0.1] : kind === 'Stone bench' ? [width / 2, 0.11] : [width / 2, width / 2]);
const isRound = (kind: string) => kind.includes('fountain') || kind === 'Well' || kind === 'Bird bath';
/** Places round the edge of a piece, and so far out from it. */
function* edgeOf({ model, at: [x, y], facing }: GardenPiece, out: number): Generator<[number, number]> {
  const [across, deep] = halves(model);
  const [fx, fy] = [Math.cos(facing), Math.sin(facing)];
  for (const [a, d] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]) {
    // What is round has no corners.
    const share = a && d && isRound(model.kind) ? Math.SQRT1_2 : 1;
    const [side, front] = [a * share * (across + out), d * share * (deep + out)];
    yield [x + fx * front - fy * side, y + fy * front + fx * side];
  }
}
const stands = ({ model }: GardenPiece) => model.kind !== 'Garden path';
const courtOf = ({ storeys }: DressedCastle, [x, y]: readonly [number, number]) => storeys.at(1, storeys.cellAt(x, y));

describe('the pieces', () => {
  const ROUND = [
    ['Statue', 0.6, 1.74], ['Pillar', 0.5, 2.3], ['Tiered fountain', 2.4, 1.44], ['Basin fountain', 1.6, 0.72], ['Bird bath', 0.4, 0.48], ['Well', 0.8, 1.08], ['Sundial', 0.5, 0.575], ['Urn', 0.4, 0.68], ['Planter', 0.5, 0.85],
  ] as const;
  // Each kind's height is a fixed share of its width: 2.9, 4.6, 0.6, 0.45, 1.2, 1.35, 1.15, 1.7 and 1.7.
  it.each(ROUND)('%s is as large as its space says, in its own proportions', (kind, width, height) => {
    const model = fitRound(kind, { width, height: 99 })!;
    expect(model.width).toBeCloseTo(width, 6);
    expect(model.height).toBeCloseTo(height, 6);
    // Limited by its height instead.
    expect(fitRound(kind, { width: 99, height })!.width).toBeCloseTo(width, 6);
    expect(fitRound(kind, { width: 0.1, height: 99 })).toBeUndefined();
    const size = propBounds(gardenPiece(library, model));
    expect(size.min.y).toBeCloseTo(0, 2);
    // A statue's staff or a dial's blade may pass its fit by a finger; water and what has fallen are not measured here.
    if (!kind.includes('fountain') && kind !== 'Bird bath') expect(Math.abs(size.max.y / height - 1)).toBeLessThan(0.05);
    expect(size.max.x - size.min.x).toBeGreaterThan(width * 0.75);
    expect(size.max.x - size.min.x).toBeLessThan(width * 1.2);
  });

  it('are whole shapes with no gaps in their numbers, whatever the design', () => {
    const models: GardenModel[] = [
      ...STATUE_FIGURES.flatMap((design) => [false, true].map((isWorn) => ({ ...fitRound('Statue', { width: 0.6, height: 9 })!, design, isWorn }))),
      ...PILLAR_STATES.flatMap((design) => [0, 1, 2].map((version) => ({ ...fitRound('Pillar', { width: 0.5, height: 9 })!, design, version }))),
      ...[0, 1, 2].flatMap((version) => (['Urn', 'Planter'] as const).map((kind) => ({ ...fitRound(kind, { width: 0.4, height: 9 })!, version }))),
      fitBench(1.2)!, fitHedge(1.4)!, fitPath({ width: 0.6, length: 3 }, 'Flags')!,
    ];
    for (const model of models) {
      let triangles = 0;
      for (const [material, geometry] of gardenShapes(model)) {
        const position = geometry.getAttribute('position');
        triangles += position.count / 3;
        for (const name of ['position', 'normal']) for (const value of geometry.getAttribute(name).array) if (!Number.isFinite(value)) throw new Error(`${model.kind} ${model.design}: ${material} has a ${name} of ${value}`);
      }
      expect(triangles, `${model.kind} ${model.design}`).toBeLessThan(5000);
    }
  });

  it('lose something when they are worn or broken', () => {
    const heightOf = (model: GardenModel) => propBounds(gardenPiece(library, model)).max.y;
    const [statue, pillar] = [fitRound('Statue', { width: 0.6, height: 9 })!, fitRound('Pillar', { width: 0.5, height: 9 })!];
    expect(heightOf({ ...statue, design: 'Angel', isWorn: true })).toBeLessThan(heightOf({ ...statue, design: 'Angel' }));
    const [whole, broken, stump] = PILLAR_STATES.map((design) => heightOf({ ...pillar, design }));
    expect(broken).toBeLessThan(whole * 0.85);
    expect(stump).toBeLessThan(broken * 0.7);
  });

  it('flow where they have water, and only there', () => {
    const flows = (model: GardenModel) => typeof gardenPiece(library, model).userData.blow === 'function';
    for (const kind of ['Tiered fountain', 'Basin fountain', 'Bird bath', 'Well'] as const) expect(flows(fitRound(kind, { width: 99, height: 99 })!)).toBe(true);
    for (const kind of ['Statue', 'Sundial', 'Urn'] as const) expect(flows(fitRound(kind, { width: 99, height: 99 })!)).toBe(false);
  });
});

describe('the castle’s courts and forecourts', () => {
  it('have benches in the usual castle too, where the courts are small', () => {
    // These two are made from the front page's own recipe.
    expect([castles[0], castles[4]].flatMap(({ garden }) => garden.pieces.map(({ model }) => model.kind))).toContain('Stone bench');
  });

  it('have pieces of every sort between them, and most have one in the middle', () => {
    const kinds = new Set(castles.flatMap(({ garden }) => garden.pieces.map(({ model }) => model.kind)));
    for (const kind of ['Statue', 'Pillar', 'Tiered fountain', 'Basin fountain', 'Bird bath', 'Sundial', 'Stone bench', 'Urn', 'Planter', 'Hedge', 'Garden path'] as const) expect(kinds).toContain(kind);
    let [courts, dressed] = [0, 0];
    each(castles, (castle) => {
      const outside = castle.garden.pieces.filter(({ at }) => courtOf(castle, at) === undefined);
      // There is room for only one pair before a moat.
      expect(outside.length).toBeGreaterThanOrEqual(2);
      for (const room of castle.plan.rooms.filter(({ kind, cells }) => kind === 'courtyard' && cells.length >= 9)) {
        courts++;
        if (castle.garden.pieces.some((piece) => stands(piece) && courtOf(castle, piece.at) === room)) dressed++;
      }
    });
    expect(courts).toBeGreaterThan(8);
    expect(dressed / courts).toBeGreaterThan(0.7);
  });

  it('are under the sky, on the ground, clear of every wall and of each other', () => {
    each(castles, (castle) => {
      const { garden: { pieces }, storeys } = castle;
      for (const piece of pieces) {
        const court = courtOf(castle, piece.at);
        expect(court === undefined || (typeof court === 'object' && court.kind === 'courtyard')).toBe(true);
        // 0.12 of wall and then 0.18 of air at least. Paths run up to the paving.
        for (const [x, y] of edgeOf(piece, stands(piece) ? 0.3 : -0.02)) {
          const id = storeys.cellAt(x, y);
          if (storeys.at(1, id) !== court) throw new Error(`${piece.model.kind} at ${piece.at} is at a wall`);
          for (let floor = 2; stands(piece) && floor <= storeys.highest; floor++) if (storeys.at(floor, id) !== undefined) throw new Error(`${piece.model.kind} at ${piece.at} is under floor ${floor}`);
        }
      }
      const solid = pieces.filter(stands);
      solid.forEach((one, i) => solid.slice(i + 1).forEach((other) => {
        if (one.model.kind === 'Hedge' && other.model.kind === 'Hedge') return;
        for (const [a, b] of [[one, other], [other, one]]) {
          const [across, deep] = halves(b.model);
          for (const [x, y] of edgeOf(a, 0)) {
            const [dx, dy] = [x - b.at[0], y - b.at[1]];
            const [front, side] = [dx * Math.cos(b.facing) + dy * Math.sin(b.facing), dy * Math.cos(b.facing) - dx * Math.sin(b.facing)];
            if (isRound(b.model.kind) ? Math.hypot(front, side) < across : Math.abs(front) < deep && Math.abs(side) < across) throw new Error(`${a.model.kind} at ${a.at} is in ${b.model.kind} at ${b.at}`);
          }
        }
      }));
    });
  });

  it('stand before every kind of entrance, clear of its stone, and with their feet on the real ground: neither over it nor deep in it', () => {
    const before = { plain: 0, gatehouse: 0, moat: 0, barbican: 0, porch: 0 };
    castles.forEach(({ garden, plan, storeys }, i) => {
      const [{ kind, bridge, barbican }] = entrancesOf(plan);
      for (const { at, model, fall = 0, footing = 0 } of garden.pieces) {
        if (storeys.at(1, storeys.cellAt(...at)) !== undefined) continue;
        before[barbican ? 'barbican' : bridge ? 'moat' : kind]++;
        const reach = model.width / 2;
        for (let k = 0; k < 8; k++) {
          const [x, y] = [at[0] + reach * Math.cos((k * Math.PI) / 4), at[1] + reach * Math.sin((k * Math.PI) / 4)];
          const where = `${model.kind} at ${at} before a ${kind}, castle ${i}`;
          // Nothing of the entrance, nor its path, within a hand's breadth.
          expect(isUnderEntrance(plan, x, y, 0.1), where).toBe(false);
          // The road is 0.95 wide either side of its middle, and bends as far as the land lets it.
          if (roads[i]) expect(onRoad(roads[i], x, y).away, where).toBeGreaterThan(0.95 + 0.15);
          const ground = lands[i].surfaceBelow(x, -y, 2, -6)! + fall;
          // The whole land is drawn 0.02 low. Beside a road it can lean, and there the stone goes on down.
          expect(ground, where).toBeGreaterThan(footing ? 0.05 - footing : -0.03);
          expect(ground, where).toBeLessThan(0.05);
        }
      }
    });
    for (const [kind, count] of Object.entries(before)) expect(count, kind).toBeGreaterThanOrEqual(2);
  });

  it('keep clear of the piers that carry great arches and bridges, and stand under none of what those carry', () => {
    let piers = 0;
    each(castles, ({ garden, standing, storeys }) => {
      piers += standing.length;
      for (const piece of garden.pieces.filter(stands)) {
        for (const [x, y] of edgeOf(piece, 0)) {
          // A pier is 0.35 thick at its foot at most, and the player 0.25 across.
          for (const pier of standing) if (Math.hypot(pier[0] - x, pier[1] - y) < 0.35 + 0.25) throw new Error(`${piece.model.kind} at ${piece.at} is at the pier at ${pier}`);
          for (let floor = 2; floor <= storeys.highest; floor++) if (storeys.at(floor, storeys.cellAt(x, y)) !== undefined) throw new Error(`${piece.model.kind} at ${piece.at} is under floor ${floor}`);
        }
      }
    });
    expect(piers).toBeGreaterThan(10);
  });

  it('leave room to walk past railings, posts and open gates, and stand inside the railed land and out', () => {
    const [stood, met] = [{ inside: 0, outside: 0 }, { 'Railing post': 0, 'Iron gate leaf': 0 }];
    each(castles, ({ garden, railings, doors, storeys }) => {
      const railed = new Set(railings.forecourts.flatMap(({ cells }) => cells));
      const irons = [railings, doors].flatMap(({ models, pieces }) => pieces.filter(({ room, at }) => room === OUTDOORS && at[2] < 0.5).map((one) => ({ ...one, kind: models[one.model].kind })));
      for (const { kind } of irons) if (kind === 'Railing post' || kind === 'Iron gate leaf') met[kind]++;
      for (const piece of garden.pieces.filter(stands)) {
        if (railed.size && storeys.at(1, storeys.cellAt(...piece.at)) === undefined) stood[railed.has(storeys.cellAt(...piece.at)!) ? 'inside' : 'outside']++;
        for (const { kind, at: [x, y], facing, block } of irons) {
          if (!block) continue;
          for (const [px, py] of edgeOf(piece, 0)) {
            const [dx, dy] = [px - x, py - y];
            const [front, side] = [dx * Math.cos(facing) + dy * Math.sin(facing), dy * Math.cos(facing) - dx * Math.sin(facing)];
            const gap = Math.hypot(Math.max(0, block.from - front, front - block.to), Math.max(0, Math.abs(side) - block.width / 2));
            // The player's body is 0.25 across.
            if (gap < 0.25) throw new Error(`${piece.model.kind} at ${piece.at} is ${gap.toFixed(2)} from ${kind} at ${[x, y]}`);
          }
        }
      }
    });
    for (const count of [...Object.values(stood), ...Object.values(met)]) expect(count).toBeGreaterThanOrEqual(4);
  });

  /** Each court on the ground, with the middles of its doors, for the courts with two doors or more. */
  const courtsWithDoors = ({ plan }: DressedCastle) => plan.rooms.filter(({ kind, floor }) => kind === 'courtyard' && floor === 1).map((room) => ({
    room,
    ways: plan.openings.filter(({ floor, kind, between }) => floor === 1 && kind !== 'open' && between.filter((id) => room.cells.includes(id)).length === 1).map(({ edge: [p, q] }) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as const),
  })).filter(({ ways }) => ways.length > 1);

  it('stand in courts with doors enough between them to be a test of the way through', () => {
    expect(castles).toHaveLength(6);
    expect(castles.flatMap(courtsWithDoors).flatMap(({ ways }) => ways).length).toBeGreaterThan(60);
  });

  // A test for each castle, for each to have vitest's own time for one.
  it.each([0, 1, 2, 3, 4, 5])('let the player get from every door of a court to every other, past the real stone and leaves: castle %i', (index) => {
    /** Whether a player's body fits with its middle there, on the ground: 0.125 wide, from a step's height, 0.2, up to 0.875. */
    const fits = (level: Level, x: number, y: number) => level.nearest(x, -y, 0.2, 0.875, 0.125) === undefined;
    const castle = castles[index];
    const level = createMeshLevel(castleSolids(castle));
    const { storeys } = castle;
    for (const { room, ways } of courtsWithDoors(castle)) {
      const key = (i: number, j: number) => `${i},${j}`;
      const step = 0.1;
      const seen = new Set<string>();
      const next = [[Math.round(ways[0][0] / step), Math.round(ways[0][1] / step)]];
      seen.add(key(next[0][0], next[0][1]));
      while (next.length) {
        const [i, j] = next.pop()!;
        for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
          if (seen.has(key(a, b))) continue;
          const [x, y] = [a * step, b * step];
          // Only through this court itself, or in the thickness of its doors.
          if (storeys.at(1, storeys.cellAt(x, y)) !== room && ways.every((way) => Math.hypot(way[0] - x, way[1] - y) > 0.3)) continue;
          if (!fits(level, x, y)) continue;
          seen.add(key(a, b));
          next.push([a, b]);
        }
      }
      for (const [x, y] of ways) {
        if (!seen.has(key(Math.round(x / step), Math.round(y / step)))) throw new Error(`in ${room.id}, no way from the door at ${ways[0]} to the one at ${[x, y]}`);
      }
    }
  });

  it('are met as solid things, but for the paths', () => {
    const [castle] = castles;
    const level = createMeshLevel(castleSolids(castle));
    for (const { model, at, facing, fall = 0 } of castle.garden.pieces) {
      const [across, deep] = halves(model);
      // Walking at the middle of each of its four sides, and touching it there. A path is trodden, not met.
      for (const [side, front] of [[across, 0], [-across, 0], [0, deep], [0, -deep]]) {
        const [x, y] = [at[0] + Math.cos(facing) * front - Math.sin(facing) * side, at[1] + Math.sin(facing) * front + Math.cos(facing) * side];
        const met = level.nearest(x, -y, 0.2 - fall, 0.875 - fall, 0.125);
        if (model.kind === 'Garden path') { if (side) expect(level.surfaceBelow(x, -y, 0.3, -0.5) ?? 0).toBeLessThan(0.02); } else expect(met, model.kind).toBeTruthy();
      }
    }
  });

  it('cost no draws for their stone, and one each for the few other things they are made of', () => {
    let count = 0;
    each(castles, ({ outside }) => {
      const own = outside.filter((meshes) => meshes.some(({ material }) => material === 'Box hedge' || material === 'Water' || material === 'Gravel'));
      expect(own.length).toBeLessThanOrEqual(1);
      // Where every piece is of stone there are none.
      if (own.length === 0) return;
      count++;
      // Each of these once, whichever of them its pieces have.
      const others = own[0].map(({ material }) => material);
      expect(['Box hedge', 'Flowers', 'Gravel', 'Rough timber', 'Water', 'Wrought iron']).toEqual(expect.arrayContaining(others));
      expect(new Set(others).size).toBe(others.length);
      expect(own[0].reduce((sum, { index }) => sum + index.length / 3, 0)).toBeLessThan(12_000);
    });
    expect(count).toBeGreaterThan(castles.length - 2);
  });

  let again: ReturnType<typeof dressCastle>;
  beforeAll(() => { again = dressCastle(firstPlan(DEMO_RECIPE, 1)); });

  it('are the same for the same castle, and different for another', () => {
    expect(again.garden).toEqual(castles[0].garden);
    expect(castles[4].garden).not.toEqual(castles[0].garden);
  });
});
