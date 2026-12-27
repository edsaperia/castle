import { beforeAll, describe, expect, it } from 'vitest';
import { planCellsOf } from '../src/architecture/planCells';
import { createFloorPlan } from '../src/floorplan/createFloorPlan';
import type { FloorPlan, Room, Walkway } from '../src/floorplan/floorPlan';
import { stairDeck, WALKWAY_REACH } from '../src/floorplan/walkways';
import type { Point } from '../src/grid/grid';
import type { RecipeRequest } from '../src/recipe/recipe';
import { firstPlan } from '../src/castle/createCastle';
import { settle } from '../src/castle/wish';
import { gather, roomAt, spotKey, walkable, walks } from './helpers/floorPlans';
import { countSeparatePaths } from './helpers/separatePaths';

const GRAND: RecipeRequest = { floors: 6, pathsToTopRoom: 4, otherDestinationRooms: 8, roomSizes: 'large', greatArches: 2, greatTowers: 2, stairwells: 1, descents: 1 };
const PLAIN: RecipeRequest = { floors: 6, pathsToTopRoom: 4, otherDestinationRooms: 8 };
const RECIPES: [RecipeRequest, number][] = [
  ...[7, 21, 28, 42].map((seed): [RecipeRequest, number] => [GRAND, seed]), ...[14, 21, 28, 49].map((seed): [RecipeRequest, number] => [PLAIN, seed]),
  [{ ...PLAIN, symmetry: 'mirror' }, 49], [{ ...PLAIN, symmetry: 'mirror' }, 56], [{ ...PLAIN, symmetry: 'halfTurn' }, 3], [{ ...PLAIN, floors: 3, pathsToTopRoom: 2, otherDestinationRooms: 2 }, 5], [{ ...PLAIN, siteKind: 'river' }, 4],
];

const distance = ([x, y]: Point, [s, t]: Point) => Math.hypot(x - s, y - t);
const middle = ([p, q]: readonly [Point, Point]): Point => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
const place = (cell: string) => { const [u, v] = cell.split(':')[1].split(',').map(Number); return [(u + v) / 2, (v - u) / 2] as const; };

describe('walkways and cloisters on a plan', () => {
  /** Each castle with all it can have, and the same without. */
  const plans: FloorPlan[] = [];
  const bare: FloorPlan[] = [];
  for (const [recipe, seed] of RECIPES) {
    beforeAll(() => {
      plans.push(firstPlan({ ...recipe, walkways: 'many', cloisters: 2 }, seed));
      bare.push(createFloorPlan(recipe, plans.at(-1)!.seed));
    });
  }
  const all = () => plans.flatMap((plan) => plan.walkways.map((walkway) => ({ plan, walkway })));
  const only = (kind: Walkway['kind']) => all().filter(({ walkway }) => walkway.kind === kind);
  /** What fills a cell on a floor of a plan. */
  const fillings = new Map<FloorPlan, Map<string, Room | 'solid'>>();
  const at = (plan: FloorPlan, floor: number, cell: string) => {
    if (!fillings.has(plan)) fillings.set(plan, new Map<string, Room | 'solid'>([...roomAt(plan), ...plan.floors.flatMap((layout) => layout.solid.map((one) => [spotKey({ floor: layout.floor, cell: one }), 'solid'] as const))]));
    return fillings.get(plan)!.get(`${floor}/${cell}`);
  };

  it('leave everything else as it was: the walls, the stairs, the routes, and every room but the courts with cloisters', () => {
    plans.forEach((plan, i) => {
      const { recipe: _, rooms, openings, walkways, cloisters, ...rest } = plan;
      const { recipe: __, rooms: before, openings: ways, walkways: none, cloisters: nor, ...same } = bare[i];
      expect(rest).toEqual(same);
      expect([none, nor]).toEqual([[], []]);
      expect(walkways.length + cloisters.length).toBeGreaterThan(0);
      const others = (all: readonly Room[]) => all.filter(({ kind }) => kind !== 'courtyard' && kind !== 'cloister');
      expect(others(rooms)).toEqual(others(before));
      // The only doors that go are to rooms of the castle's own.
      const isOwn = (cell: string, floor: number) => { const room = at(bare[i], floor, cell) as Room; return room.place === null && room.connection === null; };
      const key = ({ floor, between }: FloorPlan['openings'][number]) => `${floor} ${between.join(' ')}`;
      const kept = new Set(openings.map(key));
      expect([...kept].filter((one) => !ways.some((way) => key(way) === one))).toEqual([]);
      for (const way of ways) if (!kept.has(key(way))) expect(way.between.some((cell) => isOwn(cell, way.floor)), key(way)).toBe(true);
    });
  });

  it('are none without being asked for, and more when many are', () => {
    const counts = [0, 0];
    for (const [recipe, seed] of RECIPES.slice(4, 8)) {
      (['some', 'many'] as const).forEach((walkways, k) => { counts[k] += firstPlan({ ...recipe, walkways }, seed).walkways.length; });
    }
    expect(counts[0]).toBeGreaterThan(20);
    expect(counts[1]).toBeGreaterThan(counts[0] * 1.8);
  });

  it('come in every kind', () => {
    for (const [kind, least] of [['gallery', 15], ['balcony', 100], ['outsideStair', 6]] as const) expect(only(kind).length, kind).toBeGreaterThanOrEqual(least);
    expect(only('gallery').filter(({ walkway }) => walkway.isRing).length).toBeGreaterThan(1);
    expect(plans.flatMap(({ cloisters }) => cloisters).length).toBeGreaterThan(5);
  });

  it('run along walls that follow one another, with open space beside them', () => {
    for (const { plan, walkway: { sides, isRing, floor, kind, over, doors } } of all()) {
      const cells = planCellsOf(plan.floors[0].cuts);
      sides.forEach(({ cell, edge }, i) => {
        const side = cells.get(cell)!.sides.find(({ from, to }) => distance(from, edge[0]) < 1e-6 && distance(to, edge[1]) < 1e-6);
        expect(side).toBeDefined();
        if (i > 0 || isRing) expect(distance(sides[(i + sides.length - 1) % sides.length].edge[1], edge[0])).toBeLessThan(1e-6);
        const here = at(plan, floor, cell);
        if (kind === 'gallery') expect(here).toMatchObject({ id: over });
        else expect(here).toBeUndefined();
        // A stair's lower part may be against a wall no higher than its head.
        expect(at(plan, kind === 'outsideStair' ? floor - 1 : floor, side!.beyond!)).not.toBe(here);
      });
      expect(doors.length).toBeGreaterThan(0);
      for (const door of doors) {
        expect(sides.some(({ cell, edge }) => cell === door.between[1] && distance(middle(edge), middle(door.edge)) < 1e-6)).toBe(true);
        expect(at(plan, floor, door.between[0])).toMatchObject({ floor });
      }
    }
  });

  it('leave every room within reach of the gate', () => {
    plans.forEach((plan) => {
      const roomOf = (floor: number, cell: string) => spotKey({ floor, cell });
      const joined = plan.walkways.flatMap(({ kind, over, doors }) => {
        const ends = doors.map(({ floor, between }) => roomOf(floor, between[0]));
        const foot = kind === 'outsideStair' ? [[roomOf(1, plan.rooms.find(({ id }) => id === over)!.cells[0]), ends[0]] as const] : [];
        return [...foot, ...ends.slice(1).map((end) => [ends[0], end] as const)];
      });
      const found = walkable([...walks(plan), ...joined], spotKey(plan.gate));
      const landings = new Set(plan.stairwells.flatMap(({ cells }) => cells));
      const unreached = plan.rooms.filter(({ floor, cells, kind }) => kind !== 'stairwell' && !cells.some((cell) => found.has(roomOf(floor, cell)) || landings.has(cell)));
      expect(unreached.map(({ id }) => id), JSON.stringify(plan.recipe)).toEqual([]);
    });
  });

  it('make no new way round: the separate routes are as many as before, and no walkway joins two places of the topology', () => {
    plans.forEach((plan) => {
      const rooms = roomAt(plan);
      const name = (key: string) => (['gateHall', 'topRoom'].includes(rooms.get(key)!.kind) ? rooms.get(key)!.kind : rooms.get(key)!.id);
      const links = plan.walkways.flatMap(({ kind, over, floor, doors }): (readonly [string, string])[] => {
        const ends = doors.map(({ between }) => (at(plan, floor, between[0]) as Room).id);
        return [...ends.slice(1).map((end) => [ends[0], end] as const), ...(kind === 'outsideStair' ? [[over!, ends[0]] as const] : [])];
      });
      const edges = [...gather(walks(plan), name), ...links];
      expect(countSeparatePaths(edges, 'gateHall', 'topRoom')).toBe(plan.recipe.pathsToTopRoom);
      // Take away each walkway's links in turn: what is on their far side is then cut off, so they were the only way there.
      for (const link of links) {
        const without = walkable(edges.filter((one) => one !== link), 'gateHall');
        if (without.has(link[0]) || without.has(link[1])) expect(without.has(link[0]) && without.has(link[1]), link.join(' – ')).toBe(false);
      }
    });
  });

  it('climb by steps of 20 cm in a run of 30 cm, from clear ground to the floor of their door', () => {
    for (const { plan, walkway } of only('outsideStair')) {
      const { pieces, spare } = stairDeck(walkway);
      expect(spare).toBeGreaterThanOrEqual(0.6);
      const top = (walkway.floor - 1) * 2;
      let height = 0;
      for (const { from, to, low, high } of pieces) {
        const [start, end] = walkway.footFirst ? [low, high] : [high, low];
        expect(start).toBeCloseTo(height, 6);
        expect(end).toBeGreaterThanOrEqual(start);
        if (end > start) expect((end - start) / (to - from)).toBeCloseTo(2 / 3, 6);
        height = end;
      }
      expect(height).toBeCloseTo(top, 6);
      const own = plan.rooms.find(({ id }) => id === walkway.over)!;
      expect(own.kind).toBe('courtyard');
      for (const { cell, edge } of walkway.sides) {
        expect(own.cells).toContain(cell);
        const { beyond } = planCellsOf(plan.floors[0].cuts).get(cell)!.sides.find(({ from, to }) => distance(middle([from, to]), middle(edge)) < 1e-6)!;
        // Stone or a room behind it all the way up, and no door that it would stand before.
        for (let floor = 1; floor < walkway.floor; floor++) {
          const there = at(plan, floor, beyond!);
          expect(there === 'solid' || (typeof there === 'object' && !there.openToSky)).toBe(true);
          expect(plan.openings.some((opening) => opening.floor === floor && opening.between.includes(cell) && opening.between.includes(beyond!))).toBe(false);
        }
      }
    }
  });

  it('hang balconies over open air, clear of the gates and of each other', () => {
    for (const { plan, walkway: { sides, floor } } of only('balcony')) {
      for (const { cell, edge } of sides) {
        for (const on of [floor - 1, floor + 1]) { const there = at(plan, on, cell); expect(there === undefined || (typeof there === 'object' && there.kind === 'courtyard')).toBe(true); }
        if (floor <= 4) for (const gate of plan.gates) expect(distance(middle(edge), middle(gate.edge))).toBeGreaterThan(6 - 1.8);
      }
    }
    plans.forEach(({ walkways }) => {
      const balconies = walkways.filter(({ kind }) => kind === 'balcony');
      for (const one of balconies) for (const other of balconies) if (one !== other && one.floor === other.floor) expect(distance(middle(one.doors[0].edge), middle(other.doors[0].edge))).toBeGreaterThan(2 * WALKWAY_REACH);
    });
  });

  it('make cloisters of a walk one cell wide, all the way round a garden, with ways in on its four sides and nothing close over it', () => {
    for (const plan of plans) {
      for (const { walk, garth } of plan.cloisters) {
        const [ring, garden] = [walk, garth].map((id) => plan.rooms.find((room) => room.id === id)!);
        expect([ring.kind, ring.openToSky, garden.kind, garden.openToSky]).toEqual(['cloister', false, 'courtyard', true]);
        const [as, bs] = [0, 1].map((k) => [...ring.cells, ...garden.cells].map((cell) => place(cell)[k]));
        const [a0, a1, b0, b1] = [Math.min(...as), Math.max(...as), Math.min(...bs), Math.max(...bs)];
        expect(ring.cells.length + garden.cells.length).toBe((a1 - a0 + 1) * (b1 - b0 + 1));
        for (const cell of ring.cells) { const [a, b] = place(cell); expect(a === a0 || a === a1 || b === b0 || b === b1).toBe(true); }
        for (const cell of garden.cells) { const [a, b] = place(cell); expect(a > a0 && a < a1 && b > b0 && b < b1).toBe(true); }
        const ways = plan.openings.filter(({ floor, between }) => floor === 1 && between.some((cell) => ring.cells.includes(cell)) && between.some((cell) => garden.cells.includes(cell)));
        expect(ways.map(({ kind }) => kind)).toEqual(['arcade', 'arcade', 'arcade', 'arcade']);
        for (const cell of [...ring.cells, ...garden.cells]) for (const floor of [2, 3]) expect(at(plan, floor, cell)).toBeUndefined();
      }
    }
  });

  it('are the same on every side of a symmetric castle', () => {
    const image = { mirror: ([x, y]: Point): Point => [y, x], halfTurn: ([x, y]: Point): Point => [-x, -y] };
    let compared = 0;
    for (const { recipe: { symmetry }, walkways } of plans) {
      if (symmetry !== 'mirror' && symmetry !== 'halfTurn') continue;
      const key = ({ kind, floor }: Walkway, points: readonly Point[]) => `${kind} ${floor} ${points.map((p) => p.map((v) => (Math.round(v * 100) / 100 + 0).toFixed(2)).join()).sort().join(' ')}`;
      const points = ({ sides }: Walkway) => sides.map(({ edge }) => middle(edge));
      expect(walkways.map((one) => key(one, points(one).map(image[symmetry]))).sort()).toEqual(walkways.map((one) => key(one, points(one))).sort());
      compared += walkways.length;
    }
    expect(compared).toBeGreaterThan(30);
  });

  it('leave every room a name of its own, where two cloisters are cut from one court', () => {
    for (const seed of [131, 195]) {
      const { rooms, cloisters } = firstPlan({ ...settle({}, seed), chapel: 'any', floorsBelow: 0 }, seed);
      expect(cloisters.length).toBeGreaterThan(1);
      expect(new Set(rooms.map(({ id }) => id)).size).toBe(rooms.length);
    }
  });
});
