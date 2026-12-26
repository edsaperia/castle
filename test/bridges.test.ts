import { describe, expect, it } from 'vitest';
import { channelFor, piersInChannel } from '../src/floorplan/channel';
import { canCross, createFloorPlan } from '../src/floorplan/createFloorPlan';
import { findCrossings } from '../src/floorplan/crossings';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { makeLattice } from '../src/floorplan/lattice';
import { siteEdge } from '../src/floorplan/siteEdge';
import type { RecipeRequest } from '../src/recipe/recipe';
import { generateTerrain } from '../src/terrain/terrain';
import { gather, roomAt, spotKey, spotsOf, walkable, walks } from './helpers/floorPlans';
import { countSeparatePaths } from './helpers/separatePaths';

const REQUESTS: RecipeRequest[] = [
  {}, { floors: 3 }, { floors: 6, pathsToTopRoom: 1 }, { floors: 6, pathsToTopRoom: 2 }, { floors: 5, pathsToTopRoom: 5 }, { floors: 8, otherDestinationRooms: 12 },
  { curtainWall: 'octagonal', floors: 5 }, { curtainWall: 'irregular', floors: 5 }, { symmetry: 'mirror', pathsToTopRoom: 4 }, { symmetry: 'mirror', pathsToTopRoom: 3, floors: 5 },
  { symmetry: 'mirror', symmetryDegree: 'core', pathsToTopRoom: 2, floors: 5 }, { symmetry: 'quarterTurn', symmetryDegree: 'outline', floors: 5 },
  { floors: 6, greatArches: 2, greatTowers: 2, roomSizes: 'large' }, { floors: 6, stairwells: 1, descents: 1 }, { floors: 5, scales: 2, curtainWall: 'octagonal' },
  { floors: 6, greatTowers: 3 },
];
const GORGE_ONLY: RecipeRequest[] = [{ symmetry: 'halfTurn', pathsToTopRoom: 4 }, { symmetry: 'twoMirrors', pathsToTopRoom: 4, floors: 5 }, { symmetry: 'halfTurn', symmetryDegree: 'routes', pathsToTopRoom: 2 }, { floors: 2 }];
const CASTLES = (['river', 'gorge'] as const).flatMap((siteKind) => [...REQUESTS, ...(siteKind === 'gorge' ? GORGE_ONLY : [])].flatMap((more, i) => [1, 2].map((n) => {
  const [request, seed] = [{ siteKind, ...more } satisfies RecipeRequest, 10 * i + n];
  return { request, seed, plan: createFloorPlan(request, seed) };
})));
type Castle = (typeof CASTLES)[number];

function every(check: (plan: FloorPlan, castle: Castle) => void, castles: Castle[] = CASTLES) {
  expect(castles.length).toBeGreaterThan(1);
  for (const castle of castles) {
    try {
      check(castle.plan, castle);
    } catch (error) {
      (error as Error).message = `${JSON.stringify(castle.request)}, seed ${castle.seed}: ${(error as Error).message}`;
      throw error;
    }
  }
}

/** A cell's place in steps along the way in through the gate, from the castle's middle, and across it. */
const placeOf = (cell: string) => {
  const [u, v] = cell.split(':')[1].split(',').map(Number);
  return [(u + v) / 2, (v - u) / 2] as const;
};
const row = (cell: string) => placeOf(cell)[0];
/** The side of a grid square, and so what one step along x or y is. */
const SQUARE = (1 + Math.SQRT1_2) / Math.SQRT2;
/** The same for a point in plan, in steps. */
const stepsOf = ([x, y]: readonly [number, number]) => [(x + y) / 2 / SQUARE, (y - x) / 2 / SQUARE] as const;
const isOver = (cell: string) => Math.abs(row(cell)) <= 2;

describe('piers in a channel', () => {
  const lattice = makeLattice(10);
  const block = (a0: number, a1: number, b0: number, b1: number) =>
    Array.from({ length: (a1 - a0 + 1) * (b1 - b0 + 1) }, (_, i) => lattice.at(a0 + (i % (a1 - a0 + 1)), b0 + Math.floor(i / (a1 - a0 + 1))));
  const found = (cells: number[]) => piersInChannel(lattice, cells).map((pier) => stepsOf(pier).map((n) => Math.round(n * 100) / 100 + 0)).sort((p, q) => p[1] - q[1] || p[0] - q[0]);

  it('stand in midstream, along both sides, under a bridge three cells wide', () => {
    expect(found(block(-2, 2, 4, 6))).toEqual([[0, 3.5], [0, 6.5]]);
  });

  it('have another between where the bridge is wider than an arch can be', () => {
    expect(found(block(-2, 2, 0, 4))).toEqual([[0, -0.5], [0, 2], [0, 4.5]]);
  });

  it('stand at the end of what does not reach the other bank', () => {
    expect(found(block(-2, -1, 0, 1))).toEqual([[-0.5, -0.5], [-0.5, 1.5]]);
    // Four cells from the bank are too far for one arch.
    expect(found(block(-1, 2, 0, 1))).toEqual([[-1.5, -0.5], [0.5, -0.5], [-1.5, 1.5], [0.5, 1.5]]);
  });
});

describe('a castle on a site with neither river nor gorge', () => {
  it('has no channel', () => {
    for (const siteKind of ['valley', 'crag', 'coast'] as const) expect(createFloorPlan({ siteKind }, 1)).not.toHaveProperty('channel');
    // And it is the same castle on all three.
    const { recipe, ...valley } = createFloorPlan({}, 1);
    expect(recipe.siteKind).toBe('valley');
    expect(createFloorPlan({ siteKind: 'crag' }, 1)).toMatchObject(valley);
  });
});

describe('a castle across a river or a gorge', () => {
  it('has a channel five cells wide right across it, level with the gate’s wall', () => {
    every((plan, { request }) => {
      const { kind, lowest, cells, angle, halfWidth } = plan.channel!;
      expect([kind, lowest]).toEqual([request.siteKind, request.siteKind === 'river' ? 2 : 1]);
      expect(new Set(cells.map(row))).toEqual(new Set([-2, -1, 0, 1, 2]));
      expect(halfWidth).toBeCloseTo(2.5 * (1 + Math.SQRT1_2), 9);
      // Square to the way in.
      const [x, y] = plan.gate.inward;
      expect(Math.cos(angle) * x + Math.sin(angle) * y).toBeCloseTo(0, 9);
    });
  });

  it('has nothing on the ground where a river runs, and no court over either', () => {
    every((plan) => {
      const taken = [...plan.rooms.flatMap(spotsOf), ...plan.floors.flatMap(({ floor, solid }) => solid.map((cell) => spotKey({ floor, cell })))].filter((key) => isOver(key.split('/')[1]));
      expect(taken.length).toBeGreaterThan(20);
      if (plan.channel!.kind === 'river') expect(taken.filter((key) => key.startsWith('1/'))).toEqual([]);
      expect(plan.rooms.filter(({ kind, cells }) => kind === 'courtyard' && cells.some(isOver))).toEqual([]);
      const open = new Set(plan.air.filter(({ kind }) => kind === 'overChannel').map(({ cell }) => cell));
      const built = new Set(taken.filter((key) => key.startsWith('1/')).map((key) => key.split('/')[1]));
      expect([...open].filter((cell) => built.has(cell))).toEqual([]);
      expect(open.size + built.size).toBe(plan.channel!.cells.length);
    });
  });

  it('stands on its bridges: whatever is over the channel is on one, on a great arch, or a narrow bridge itself', () => {
    every((plan) => {
      const { bridges, lowest } = plan.channel!;
      const carried = new Set(bridges.flatMap(({ cells }) => cells));
      const onArches = new Set(plan.arches.flatMap(({ cells }) => cells));
      for (const room of plan.rooms) {
        for (const cell of room.cells) {
          // A junction or a waypoint on a narrow bridge is a corridor of one cell.
          if (!isOver(cell) || room.kind === 'bridge' || (room.kind === 'corridor' && room.place !== null)) continue;
          expect(room.floor).toBeGreaterThanOrEqual(lowest);
          expect(carried.has(cell) || onArches.has(cell)).toBe(true);
        }
      }
      expect(bridges.every(({ cells }) => cells.every(isOver))).toBe(true);
    });
  });

  it('has a great bridge right across, with at least four rooms on it', () => {
    every((plan) => {
      const across = plan.channel!.bridges.filter(({ isAcross }) => isAcross);
      expect(Math.max(...across.map(({ rooms }) => rooms.length))).toBeGreaterThanOrEqual(4);
      for (const { cells, rooms } of across) {
        expect(new Set(cells.map(row)).size).toBe(5);
        for (const id of rooms) expect(plan.rooms.find((room) => room.id === id)!.cells.some((cell) => cells.includes(cell))).toBe(true);
      }
    });
  });

  it('has piers in the channel, so that no arch is longer than three cells', () => {
    every((plan) => {
      for (const { cells, piers } of plan.channel!.bridges) {
        const places = piers.map(stepsOf);
        expect(places.every(([a]) => Math.abs(a) < 2.5)).toBe(true);
        const lines = [...new Set(places.map(([, b]) => Math.round(b * 1000) / 1000))].sort((x, y) => x - y);
        for (const cell of cells) {
          const [a, b] = placeOf(cell);
          // Along the channel, there is a line of piers on each side within three cells of each other.
          const [before, after] = [lines.filter((line) => line <= b - 0.4).at(-1), lines.find((line) => line >= b + 0.4)];
          const between = lines.find((line) => Math.abs(line - b) < 0.4);
          expect(before === undefined || after === undefined).toBe(false);
          expect((between ?? after!) - before!).toBeLessThanOrEqual(3.001);
          expect(after! - (between ?? before!)).toBeLessThanOrEqual(3.001);
          for (const line of [before!, after!]) {
            const stands = [-2.5, 2.5, ...places.filter(([, at]) => Math.abs(at - line) < 0.01).map(([at]) => at)].sort((x, y) => x - y);
            const gap = stands.slice(1).map((to, i) => [stands[i], to]).find(([from, to]) => from <= a && to >= a)!;
            expect(gap[1] - gap[0]).toBeLessThanOrEqual(3.001);
          }
        }
      }
    });
  });

  it('has its keep on the bridge or on the far bank, as it says', () => {
    every((plan) => {
      const [crown, gate] = [row(plan.crown.cell), row(plan.gate.cell)];
      expect(gate).toBeLessThan(-2);
      if (plan.channel!.keepOnBridge) expect(Math.abs(crown)).toBeLessThanOrEqual(3);
      else expect(crown).toBeGreaterThan(2);
    });
  });

  it('has the keep on the bridge about every other time, by the seed alone', () => {
    const [river, gorge] = [{ siteKind: 'river', scales: 1 }, { siteKind: 'gorge', scales: 1 }] as const;
    const isOnBridge = Array.from({ length: 400 }, (_, seed) => channelFor(gorge, seed, false)!.keepOnBridge);
    const count = isOnBridge.filter((is) => is).length;
    expect(count).toBeGreaterThan(160);
    expect(count).toBeLessThan(240);
    expect(isOnBridge).toEqual(isOnBridge.map((_, seed) => channelFor(river, seed, false)!.keepOnBridge));
    // The castles tested here have it both ways, and as the seed says.
    every((plan, { seed }) => expect(plan.channel!.keepOnBridge).toBe(isOnBridge[seed]), CASTLES.filter(({ request: { symmetry = 'none', scales } }) => ['none', 'mirror'].includes(symmetry) && !scales));
    expect(new Set(CASTLES.map(({ plan }) => plan.channel!.keepOnBridge)).size).toBe(2);
  });

  it('has a great bridge from the gatehouse to a keep on the far bank, at least three cells wide and apart from the walls', () => {
    every((plan) => {
      const carried = new Set(plan.channel!.bridges.flatMap(({ cells }) => cells.map((cell) => placeOf(cell).join())));
      const isWhole = (b: number) => [-2, -1, 0, 1, 2].every((a) => carried.has(`${a},${b}`));
      const middles = Array.from({ length: 13 }, (_, i) => i - 6);
      expect(middles.some((b) => [b - 1, b, b + 1].every(isWhole))).toBe(true);
    }, CASTLES.filter(({ plan }) => !plan.channel!.keepOnBridge));
  });

  it('can be walked all over from the gate, on both banks', () => {
    every((plan) => {
      const found = walkable(walks(plan), spotKey(plan.gate));
      const unreached = plan.rooms.filter((room) => room.kind !== 'stairwell' && !room.cells.some((cell) => found.has(spotKey({ floor: room.floor, cell }))));
      expect(unreached.map(({ id }) => id)).toEqual([]);
      for (const side of [-1, 1]) expect(plan.rooms.some(({ floor, cells }) => floor === 1 && row(cells[0]) * side > 2)).toBe(true);
    });
  });

  it('leaves no island on the far bank of a river, where a great tower and the stair down to it each lead only to the other', () => {
    // Castles that came out so before `fillIn` checked.
    every((plan) => {
      const found = walkable(walks(plan), spotKey(plan.gate));
      expect(plan.rooms.filter((room) => !room.cells.some((cell) => found.has(spotKey({ floor: room.floor, cell })))).map(({ id }) => id)).toEqual([]);
    }, ([
      [{ greatTowers: 3, floors: 5, curtainWall: 'octagonal', roomSizes: 'large', pathsToTopRoom: 2 }, 176],
      [{ greatTowers: 2, floors: 4, roomSizes: 'large', pathsToTopRoom: 3 }, 775],
      [{ greatTowers: 3, floors: 5, pathsToTopRoom: 2 }, 1661],
    ] satisfies [RecipeRequest, number][]).map(([more, seed]) => {
      const request: RecipeRequest = { siteKind: 'river', ...more };
      return { request, seed, plan: createFloorPlan(request, seed) };
    }));
  });

  it('still has exactly the separate routes asked for, all of them over the channel to a keep on the far bank', () => {
    every((plan) => {
      const rooms = roomAt(plan);
      const isEnd = (key: string) => ['gateHall', 'topRoom'].includes(rooms.get(key)!.kind);
      expect(countSeparatePaths(gather(walks(plan), (key) => (isEnd(key) ? rooms.get(key)!.kind : key)), 'gateHall', 'topRoom')).toBe(plan.recipe.pathsToTopRoom);
      const between = plan.routes.flatMap((route) => route.map(spotKey).filter((key) => !isEnd(key)));
      expect(new Set(between).size).toBe(between.length);
      if (canCross(plan.recipe)) expect(findCrossings(plan).length).toBeGreaterThan(0);
      for (const route of plan.channel!.keepOnBridge ? [] : plan.routes) {
        for (const wanted of [-2, -1, 0, 1, 2]) expect(route.some(({ floor, cell }) => row(cell) === wanted && floor >= plan.channel!.lowest)).toBe(true);
      }
    });
  });

  it('is the same again from the same recipe and seed', () => {
    every((plan, { request, seed }) => expect(createFloorPlan(request, seed)).toEqual(plan), CASTLES.filter((_, i) => i % 9 === 0));
  });

  it('has bridges that are symmetric where the castle is', () => {
    const images = { mirror: (a: number, b: number) => [a, -b], halfTurn: (a: number, b: number) => [-a, -b], twoMirrors: (a: number, b: number) => [-a, b] };
    every((plan) => {
      const image = images[plan.recipe.symmetry as keyof typeof images];
      const cells = plan.channel!.bridges.flatMap((bridge) => bridge.cells.map(placeOf));
      expect(cells.map(([a, b]) => image(a, b).map((n) => n + 0).join()).sort()).toEqual(cells.map((place) => place.join()).sort());
      const piers = plan.channel!.bridges.flatMap((bridge) => bridge.piers.map(stepsOf));
      const named = (a: number, b: number) => `${(Math.round(a * 100) + 0) / 100} ${(Math.round(b * 100) + 0) / 100}`;
      expect(piers.map(([a, b]) => image(a, b)).map(([a, b]) => named(a, b)).sort()).toEqual(piers.map(([a, b]) => named(a, b)).sort());
    }, CASTLES.filter(({ request }) => ['mirror', 'halfTurn', 'twoMirrors'].includes(request.symmetry ?? '') && request.symmetryDegree === undefined));
  });
});

describe('the edge of a site with a river or a gorge', () => {
  it('is turned so that the plan’s channel lies along the land’s', () => {
    // Land that is level for 10 to each side of a channel along the map's x axis, and falls away beyond.
    const size = 161;
    const across = (i: number) => Math.abs(Math.floor(i / size) - 80);
    const heights = Float32Array.from({ length: size * size }, (_, i) => (across(i) < 4 ? -9 : across(i) <= 10 ? 0 : -20));
    const site = { x: 0, y: 0, radius: 24, height: 0, relief: 0, channel: { angle: 0, halfWidth: 4, water: -8, bed: -9 } };
    const edge = siteEdge({ field: { size, spacing: 1, heights }, site });
    // The plan's channel runs at 135°, which is the 28th of its 72 directions, and at 315°. Its gate is at 225°.
    expect([edge[27], edge[63]]).toEqual([60, 60]);
    expect([edge[9], edge[45]]).toEqual([10, 10]);
  });

  it('goes on over the channel, and the plan’s channel lies along the land’s', () => {
    for (const siteKind of ['river', 'gorge'] as const) {
      const terrain = generateTerrain({ seed: 3, siteKind });
      const edge = siteEdge(terrain);
      // The plan's channel runs at 135°, the 28th of 72 directions, and its water goes out of the site both ways.
      for (const way of [27, 63]) expect(edge[way]).toBeGreaterThanOrEqual(24);
      expect(Math.min(...edge)).toBeGreaterThanOrEqual(20);
      const plan = createFloorPlan({ siteKind, curtainWall: 'irregular', floors: 5 }, 3, { edge });
      expect(plan.channel!.halfWidth).toBeGreaterThanOrEqual(terrain.site.channel!.halfWidth);
      expect(plan.channel!.halfWidth - terrain.site.channel!.halfWidth).toBeLessThan(0.2);
    }
  });
});
