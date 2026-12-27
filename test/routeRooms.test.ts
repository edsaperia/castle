import { beforeAll, describe, expect, it } from 'vitest';
import { purposeOf } from '../src/castle/chambers';
import { DEMO_RECIPE } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { createFloorPlan } from '../src/floorplan/createFloorPlan';
import { isWayThrough, type FloorPlan, type Room, type RoomKind } from '../src/floorplan/floorPlan';
import type { RecipeRequest } from '../src/recipe/recipe';
import { createTopology } from '../src/topology/createTopology';
import { readRecipe } from '../src/recipe/recipe';
import { gather, roomAt, spotKey, walks } from './helpers/floorPlans';
import { countSeparatePaths } from './helpers/separatePaths';

/** Mirrored castles whose wings are free, in each of which the prototype made a room in two parts. */
const FREE_WINGS: [string, RecipeRequest, number][] = [
  ['the middle route on the mirror line', { roomSizes: 'grand', floors: 6, pathsToTopRoom: 4, otherDestinationRooms: 2, symmetry: 'twoMirrors', symmetryDegree: 'routes', curtainWall: 'irregular' }, 4],
  ['a route that goes down', { roomSizes: 'grand', floors: 4, pathsToTopRoom: 4, otherDestinationRooms: 0, symmetry: 'mirror', symmetryDegree: 'routes', curtainWall: 'octagonal', greatTowers: 2, descents: 1, siteKind: 'river' }, 40],
  ['a symmetric core', { roomSizes: 'grand', floors: 7, pathsToTopRoom: 2, otherDestinationRooms: 4, symmetry: 'mirror', symmetryDegree: 'core', curtainWall: 'irregular', greatTowers: 2, descents: 1, siteKind: 'gorge' }, 14],
];

/** The rooms that cannot be walked all through without going out of them. */
function inParts(plan: FloorPlan): string[] {
  const rooms = roomAt(plan);
  const inside = new Map<Room, [string, string][]>();
  for (const { floor, between } of plan.openings) {
    const [one, other] = between.map((cell) => rooms.get(spotKey({ floor, cell }))!);
    if (one === other) inside.set(one, [...(inside.get(one) ?? []), between]);
  }
  return plan.rooms.filter((room) => {
    const reached = new Set([room.cells[0]]);
    for (const here of reached) for (const pair of inside.get(room) ?? []) if (pair.includes(here)) pair.forEach((cell) => reached.add(cell));
    return room.kind !== 'stairwell' && reached.size < room.cells.length;
  }).map(({ id }) => id);
}

describe('a mirrored castle with free wings', () => {
  it.each(FREE_WINGS)('has every room in one piece: %s', (_, request, seed) => {
    const plan = createFloorPlan(request, seed);
    expect(plan.rooms.length).toBeGreaterThan(50);
    expect(inParts(plan)).toEqual([]);
  });

  it('has each room on its routes on both sides alike, but for a closet that one of them took in from its own wing', () => {
    const image = (cell: string) => cell.replace(/(-?\d+),(-?\d+)/, '$2,$1');
    for (const [, request, seed] of FREE_WINGS.slice(1)) {
      const through = createFloorPlan(request, seed).rooms.filter(isWayThrough);
      expect(through.length).toBeGreaterThan(5);
      const unlike = through.filter(({ floor, cells }) => !through.some((other) => {
        const across = new Set(other.cells.map(image));
        const shared = cells.filter((cell) => across.has(cell)).length;
        return other.floor === floor && cells.length + across.size - shared * 2 <= 2;
      }));
      expect(unlike.map(({ id }) => id)).toEqual([]);
    }
  });
});

describe('a castle with large rooms', () => {
  let plans: FloorPlan[];
  beforeAll(() => { plans = [1, 2, 3, 4, 5, 6].map((seed) => createFloorPlan(DEMO_RECIPE, seed)); }, 60_000);

  const ROOMS: ReadonlySet<RoomKind> = new Set(['chamber', 'greatHall', 'destinationRoom']);

  it('has about half of what its routes walk between the hall, the stairs and the top room in rooms', () => {
    const shares = plans.map((plan) => {
      const rooms = roomAt(plan);
      const kinds = plan.routes.flat().map((spot) => rooms.get(spotKey(spot))!.kind).filter((kind) => ROOMS.has(kind) || kind === 'corridor' || kind === 'bridge' || kind === 'wallWalk');
      return kinds.filter((kind) => ROOMS.has(kind)).length / kinds.length;
    });
    const mean = shares.reduce((sum, share) => sum + share, 0) / shares.length;
    expect(mean).toBeGreaterThan(0.42);
    expect(mean).toBeLessThan(0.65);
    expect(Math.min(...shares)).toBeGreaterThan(0.25);
  });

  it('has them grow along the way: the smallest after a stair, and the largest before a destination room', () => {
    const [after, before]: number[][] = [[], []];
    for (const plan of plans) {
      const rooms = roomAt(plan);
      for (const room of plan.rooms.filter(isWayThrough)) {
        const beside = new Set(plan.openings.filter(({ floor, between }) => floor === room.floor && between.some((cell) => room.cells.includes(cell))).flatMap(({ floor, between }) => between.map((cell) => rooms.get(spotKey({ floor, cell }))!.kind)));
        const [isAfter, isBefore] = [beside.has('stairTower') || beside.has('straightStair'), beside.has('destinationRoom') || beside.has('topRoom')];
        if (isAfter && !isBefore) after.push(room.cells.length);
        if (isBefore && !isAfter) before.push(room.cells.length);
      }
    }
    expect(Math.min(after.length, before.length)).toBeGreaterThan(15);
    const mean = (sizes: number[]) => sizes.reduce((sum, size) => sum + size, 0) / sizes.length;
    expect(mean(before)).toBeGreaterThan(mean(after) + 1);
  });

  it('has none of them as small as a closet, nor over nothing', () => {
    for (const plan of plans) {
      const [rooms, solid] = [roomAt(plan), new Set(plan.floors.flatMap(({ floor, solid: cells }) => cells.map((cell) => spotKey({ floor, cell }))))];
      const through = plan.rooms.filter(isWayThrough);
      expect(through.length).toBeGreaterThan(20);
      expect(through.filter(({ cells }) => cells.length < 4)).toEqual([]);
      expect(through.filter(({ floor, cells }) => floor > 1 && cells.some((cell) => !rooms.has(spotKey({ floor: floor - 1, cell })) && !solid.has(spotKey({ floor: floor - 1, cell }))))).toEqual([]);
    }
  });

  it('has a room at about half of its junctions, and every place of its topology once', () => {
    let [junctions, inRooms] = [0, 0];
    for (const plan of plans) {
      const reading = readRecipe(DEMO_RECIPE);
      if (!reading.ok) throw new Error('refused');
      const { places } = createTopology(reading.recipe, plan.seed);
      expect(plan.rooms.flatMap(({ place, floor }) => (place ? [`${place} on ${floor}`] : [])).sort()).toEqual(places.map(({ id, floor }) => `${id} on ${floor}`).sort());
      for (const { id } of places.filter(({ kind }) => kind === 'junction')) {
        junctions++;
        if (plan.rooms.find(({ place }) => place === id)!.kind === 'chamber') inRooms++;
      }
    }
    expect(junctions).toBeGreaterThan(50);
    expect(inRooms / junctions).toBeGreaterThan(0.4);
  });

  it('has as many separate routes as it was asked for, when no two may go through the same room', () => {
    for (const plan of plans) {
      const rooms = roomAt(plan);
      const end = (kind: RoomKind) => plan.rooms.find((room) => room.kind === kind)!.id;
      expect(countSeparatePaths(gather(walks(plan), (key) => rooms.get(key)!.id), end('gateHall'), end('topRoom'))).toBe(4);
    }
  });
});

describe('a room that a route goes through', () => {
  let castle: DressedCastle;
  let through: Room[];
  beforeAll(() => {
    castle = dressCastle(createFloorPlan(DEMO_RECIPE, 2));
    through = castle.plan.rooms.filter(isWayThrough);
  }, 60_000);

  it('has a light', () => {
    expect(through.length).toBeGreaterThan(20);
    const lit = new Set(castle.lamps.map(({ room }) => room));
    expect(through.filter(({ id }) => !lit.has(id)).map(({ id }) => id)).toEqual([]);
  });

  it('is never a store room or a bath room', () => {
    for (const { id } of through) expect(castle.workRooms.get(id)?.use).not.toBe('store room');
    const { models, pieces } = castle.furnishings;
    const has = (kind: string) => new Set(pieces.filter(({ model }) => models[model].kind === kind).map(({ room }) => room));
    expect(has('Bath').size).toBeGreaterThan(0);
    expect(through.filter(({ id }) => has('Bath').has(id))).toEqual([]);
    const own = { kind: 'chamber', floor: 3, place: 'junction-1', connection: null } as Room;
    const all = (room: Room) => new Set(Array.from({ length: 200 }, (_, k) => purposeOf(room, 6, new Set(['bedchamber']), k / 200)));
    expect(all(own)).toEqual(new Set(['parlour', 'study', 'games room', 'bedchamber']));
    expect(all({ ...own, floor: 1 })).toEqual(new Set(['parlour', 'study', 'games room']));
  });
});
