import { beforeAll, describe, expect, it } from 'vitest';
import { planCellsOf, type PlanCell } from '../src/architecture/planCells';
import { castleNamed } from '../src/campaign/castles';
import { DEMO_RECIPE, firstPlan, planFor } from '../src/castle/createCastle';
import { settle } from '../src/castle/wish';
import { findCrossings } from '../src/floorplan/crossings';
import type { FloorPlan, Room } from '../src/floorplan/floorPlan';
import type { Point } from '../src/grid/grid';
import { readRecipe, type RecipeRequest } from '../src/recipe/recipe';
import { MOTIONS } from '../src/symmetry/symmetry';
import { gather, roomAt, spotKey, walkable, walks } from './helpers/floorPlans';
import { countSeparatePaths, type Edges } from './helpers/separatePaths';

const VALLEY = { ...DEMO_RECIPE, siteKind: 'valley' } as const;
const CASES: [string, RecipeRequest, number][] = [
  ['the demo’s castle', { ...VALLEY, floorsBelow: 1 }, 8], ['the demo’s with two floors', { ...VALLEY, floorsBelow: 2 }, 13], ['another with two', { ...VALLEY, floorsBelow: 2 }, 4],
  ['one across a river', { ...VALLEY, siteKind: 'river', floorsBelow: 2 }, 9], ['one across a gorge', { ...VALLEY, siteKind: 'gorge', floorsBelow: 2 }, 14],
  ['a plain one', { floorsBelow: 1 }, 1], ['a plain one with two floors', { floorsBelow: 2 }, 3], ['a mirrored one', { symmetry: 'mirror', floorsBelow: 2 }, 9],
  ['one that turns by quarters', { symmetry: 'quarterTurn', pathsToTopRoom: 4, floorsBelow: 2 }, 10],
  ['one whose other routes offer a short cut', { ...VALLEY, floorsBelow: 1 }, 58], ['one whose route goes down between two chambers', { floorsBelow: 2 }, 13], ['one whose routes pass over each other where one could go down', { floors: 3, pathsToTopRoom: 2, floorsBelow: 1 }, 56],
  ['one with grand rooms', { ...VALLEY, roomSizes: 'grand', floorsBelow: 1 }, 46], ['one with little earth left between its rooms', { symmetry: 'mirror', floorsBelow: 2 }, 41],
  // The page's own, where nothing is asked for.
  ['one that turns by halves, with stairs in its courts', settle({}, 13), 13], ['one with four mirrors', settle({}, 18), 18], ['an eightfold one', settle({}, 9), 9], ['one with balconies over its courts', settle({}, 10), 10],
  ['one of two floors', { floors: 2, pathsToTopRoom: 1, otherDestinationRooms: 0, floorsBelow: 2 }, 5],
];

const BELOW: readonly Room['kind'][] = ['crypt', 'cellar', 'storeRoom'];

/** Ways to walk, by the doors of walkways too: from one door of each to its others, or from its court. */
function allWalks(plan: FloorPlan): Edges {
  return [...walks(plan), ...plan.walkways.flatMap(({ kind, over, doors }) => {
    const ends = doors.map(({ floor, between: [cell] }) => spotKey({ floor, cell }));
    const court = kind === 'outsideStair' ? [spotKey({ floor: 1, cell: plan.rooms.find(({ id }) => id === over)!.cells[0] })] : [];
    const all = [...court, ...ends];
    return all.slice(1).map((end) => [all[0], end] as const);
  })];
}

/** The same between rooms, and how many ways round there are: ways that could each be shut with every room still reached. */
function waysRound(plan: FloorPlan): number {
  const at = roomAt(plan);
  // A stairwell's upper storeys are air, but for the landings that the flights reach.
  const edges = gather(allWalks(plan), (key) => at.get(key)!.id);
  const nodes = new Set(edges.flat());
  let parts = 0;
  const seen = new Set<string>();
  for (const node of nodes) if (!seen.has(node)) { parts++; for (const one of walkable(edges, node)) seen.add(one); }
  return edges.length - nodes.size + parts;
}

describe.each(CASES)('below the ground of %s', (_, recipe, seed) => {
  let plan: FloorPlan;
  /** The same castle with nothing below it. */
  let bare: FloorPlan;
  let cells: ReadonlyMap<string, PlanCell>;
  let at: Map<string, Room>;
  let below: Room[];
  beforeAll(() => {
    bare = firstPlan({ ...recipe, floorsBelow: 0 }, seed);
    plan = firstPlan(recipe, bare.seed);
    cells = planCellsOf(plan.floors[0].cuts);
    at = roomAt(plan);
    below = plan.rooms.filter(({ floor }) => floor < 1);
  });
  const isNextTo = (one: string, other: string) => cells.get(one)!.sides.some(({ beyond, length }) => beyond === other && length > 0.99);
  const spread = (own: readonly string[]) => {
    const seen = new Set([own[0]]);
    for (const here of seen) for (const { beyond, length } of cells.get(here)!.sides) if (beyond !== undefined && length > 0.99 && own.includes(beyond)) seen.add(beyond);
    return seen.size;
  };

  it('there are rooms, no lower than was asked for', () => {
    expect(below.length).toBeGreaterThan(3);
    expect(below.some(({ kind }) => BELOW.includes(kind))).toBe(true);
    expect(plan.underground!.lowest).toBe(Math.min(...below.map(({ floor }) => floor)));
    expect(plan.underground!.lowest).toBeGreaterThanOrEqual(1 - recipe.floorsBelow!);
  });

  it('nothing over the ground is changed, but for the chambers that stairs take a corner of, a court with a house for one, and the corridor of a route that goes down', () => {
    const { rooms: _rooms, openings: _openings, stairs: _stairs, routes: _routes, recipe: _recipe, underground: _underground, ...rest } = plan;
    const { rooms, openings: __openings, stairs, routes, recipe: __recipe, ...same } = bare;
    expect(rest).toEqual(same);
    const now = new Map(plan.rooms.map((room) => [room.id, room]));
    const changed = rooms.filter((room) => JSON.stringify(now.get(room.id)) !== JSON.stringify(room));
    expect(changed.filter(({ kind, floor, place }) => floor !== 1 || place !== null || !['chamber', 'corridor', 'courtyard'].includes(kind))).toEqual([]);
    // Each house takes two cells of its court, and people go all round what is left.
    for (const { id, kind, cells: before } of changed) if (kind === 'courtyard') {
      const left = now.get(id)!.cells;
      expect([left.length >= 9, before.length > left.length, (before.length - left.length) % 2, spread(left)], id).toEqual([true, true, 0, left.length]);
    }
    // A house stands under no balcony.
    const carried = new Set(plan.walkways.flatMap(({ sides }) => sides.map(({ cell }) => cell)));
    expect(changed.filter(({ kind }) => kind === 'courtyard').flatMap(({ id, cells }) => cells.filter((cell) => carried.has(cell) && !now.get(id)!.cells.includes(cell)))).toEqual([]);
    // What a stair leaves of a chamber is no closet, in a castle that has none.
    if (plan.recipe.roomSizes !== 'usual') for (const { id, kind } of changed) if (kind === 'chamber' && now.has(id)) expect(now.get(id)!.cells.length).toBeGreaterThan(2);
    // A corridor is only the route's own.
    if (plan.underground!.dips.length === 0) expect(changed.filter(({ kind }) => kind === 'corridor')).toEqual([]);
    expect(plan.stairs.slice(0, stairs.length)).toEqual(stairs);
    routes.forEach((route, i) => { if (!plan.underground!.dips.includes(i)) expect(plan.routes[i]).toEqual(route); });
  });

  it('each cell is in one room, under a room or a court, and never under the curtain wall or by a river or a gorge', () => {
    const solid = new Set(plan.floors[0].solid);
    const { angle, halfWidth } = plan.channel ?? { angle: 0, halfWidth: -1 };
    const isWet = (id: string) => { const [x, y] = cells.get(id)!.centre; return Math.abs(y * Math.cos(angle) - x * Math.sin(angle)) < halfWidth; };
    const taken = new Set<string>();
    for (const { id, floor, floorsHigh, cells: own } of below) {
      for (let on = floor; on < Math.min(1, floor + floorsHigh); on++) for (const cell of own) {
        expect(taken.has(`${on} ${cell}`), `${id} ${cell}`).toBe(false);
        taken.add(`${on} ${cell}`);
        expect(at.get(`1/${cell}`), `over ${id}`).toBeDefined();
        expect(solid.has(cell)).toBe(false);
        expect([cell, ...cells.get(cell)!.sides.flatMap(({ beyond }) => beyond ?? [])].some(isWet), id).toBe(false);
      }
    }
  });

  it('its rooms hang together, and none but a passage is a closet', () => {
    for (const { id, kind, cells: own, floor } of below) {
      expect(spread(own), id).toBe(own.length);
      if (BELOW.includes(kind)) expect(own.length, id).toBeGreaterThan(1);
      const inside = plan.openings.filter((one) => one.floor === floor && one.kind === 'open' && one.between.every((cell) => own.includes(cell)));
      if (kind !== 'straightStair') expect(inside.length, id).toBe(own.flatMap((cell, i) => own.slice(i + 1).filter((other) => isNextTo(cell, other))).length);
    }
    for (const { floor, kind, between: [one, other] } of plan.openings) expect(kind === 'open', `${one} ${other} on ${floor}`).toBe(at.get(`${floor}/${one}`) === at.get(`${floor}/${other}`));
  });

  it('every stair runs straight from a door at its head to one at its foot', () => {
    const added = plan.stairs.slice(bare.stairs.length);
    expect(added.length).toBeGreaterThan(0);
    for (const { kind, room, bottom, top } of added) {
      expect(kind).toBe('straight');
      const own = plan.rooms.find(({ id }) => id === room)!;
      const foot = own.cells.find((cell) => cell !== top.cell)!;
      const doorOf = (floor: number, cell: string) => {
        const doors = plan.openings.filter((one) => one.floor === floor && one.kind !== 'open' && one.between.includes(cell));
        expect(doors, `${room} on ${floor}`).toHaveLength(1);
        return cells.get(doors[0].between.find((id) => id !== cell)!)!.centre;
      };
      expect(own).toMatchObject({ kind: 'straightStair', floor: bottom.floor, floorsHigh: 2 });
      const line = [doorOf(top.floor, top.cell), cells.get(top.cell)!.centre, cells.get(foot)!.centre, doorOf(bottom.floor, foot)];
      const steps = line.slice(1).map(([x, y], i): Point => [x - line[i][0], y - line[i][1]]);
      for (const [dx, dy] of steps) expect(Math.hypot(dx - steps[0][0], dy - steps[0][1])).toBeLessThan(1e-6);
    }
  });

  it('every room can still be reached, by no more ways round than before', () => {
    const [seen, before] = [plan, bare].map((one) => walkable(allWalks(one), spotKey(one.gate)));
    const isReached = (reached: Set<string>, { floor, floorsHigh, cells: own }: Room) => own.some((cell) => Array.from({ length: floorsHigh }, (_, i) => `${floor + i}/${cell}`).some((key) => reached.has(key)));
    const known = new Set(bare.rooms.filter((room) => !isReached(before, room)).map(({ id }) => id));
    expect(plan.rooms.filter((room) => !known.has(room.id) && !isReached(seen, room)).map(({ id }) => id)).toEqual([]);
    expect(waysRound(plan)).toBe(waysRound(bare));
  });

  it('there are just as many separate routes, and each can be walked', () => {
    const [hall, top] = (['gateHall', 'topRoom'] as const).map((kind) => plan.rooms.find((room) => room.kind === kind)!.id);
    expect(countSeparatePaths(gather(walks(plan), (key) => at.get(key)!.id), hall, top)).toBe(plan.recipe.pathsToTopRoom);
    const steps = new Set(walks(plan).flatMap(([a, b]) => [`${a} ${b}`, `${b} ${a}`]));
    const used = new Map<string, number>();
    plan.routes.forEach((route, i) => {
      expect([route[0], route.at(-1)]).toEqual([{ floor: 1, cell: plan.gate.cell }, { floor: plan.crown.floor, cell: plan.crown.cell }]);
      route.slice(1).forEach((spot, k) => expect(steps.has(`${spotKey(route[k])} ${spotKey(spot)}`), `${spotKey(route[k])} to ${spotKey(spot)}`).toBe(true));
      for (const spot of route) {
        const room = at.get(spotKey(spot))!;
        if (room.id === hall || room.id === top) continue;
        expect(used.get(spotKey(spot)) ?? i).toBe(i);
        used.set(spotKey(spot), i);
      }
      expect(route.some(({ floor }) => floor < 1)).toBe(plan.underground!.dips.includes(i));
    });
  });

  it('one route still passes over another, if one did', () => {
    if (findCrossings(bare).length > 0) expect(findCrossings(plan).length).toBeGreaterThan(0);
  });

  it('a sunken hall has steps down inside each door, a floor that hangs together, and walls to the open for its high windows', () => {
    for (const { room, depth, steps } of plan.underground!.sunkenHalls) {
      const hall = plan.rooms.find(({ id }) => id === room)!;
      expect(depth).toBe(1);
      expect(hall.floor).toBe(1);
      const doors = plan.openings.filter(({ floor, between }) => floor === 1 && between.filter((cell) => hall.cells.includes(cell)).length === 1);
      expect(steps.map(({ edge }) => JSON.stringify(edge)).sort()).toEqual(doors.map(({ edge }) => JSON.stringify(edge)).sort());
      const taken = steps.map(({ cell }) => cell);
      expect(new Set(taken).size).toBe(taken.length);
      const floor = hall.cells.filter((cell) => !taken.includes(cell));
      expect(floor.length).toBeGreaterThan(3);
      expect(spread(floor)).toBe(floor.length);
      const solid = new Set(plan.floors[0].solid);
      const open = hall.cells.flatMap((cell) => cells.get(cell)!.sides.filter(({ beyond, length }) => length > 0.99 && !solid.has(beyond!) && (at.get(`1/${beyond}`)?.openToSky ?? true)));
      expect(open.length).toBeGreaterThan(1);
      for (const cell of hall.cells) expect(at.get(`0/${cell}`), 'nothing is dug under it').toBeUndefined();
      // One leaves the steps by their foot alone, straight on from their door.
      for (const { cell, edge: [p, q] } of steps) {
        const inside = plan.openings.filter(({ floor: on, kind, between }) => on === 1 && kind === 'open' && between.includes(cell));
        expect(inside, cell).toHaveLength(1);
        const [[r, s], [x, y]] = [inside[0].edge, cells.get(cell)!.centre];
        expect(Math.hypot((p[0] + q[0] + r[0] + s[0]) / 4 - x, (p[1] + q[1] + r[1] + s[1]) / 4 - y)).toBeLessThan(1e-6);
      }
    }
  });

  it('a light well opens in a court under the sky, over its own room, and leaves a way past', () => {
    const { lightWells } = plan.underground!;
    for (const { room, court, cell, at: middle, half } of lightWells) {
      expect(at.get(`0/${cell}`)!.id).toBe(room);
      expect(at.get(`1/${cell}`)).toMatchObject({ id: court, kind: 'courtyard' });
      for (let floor = 2; floor <= plan.floors.length; floor++) expect(at.get(`${floor}/${cell}`) ?? plan.floors[floor - 1].solid.find((id) => id === cell)).toBeUndefined();
      expect(cells.get(cell)!.cell.shape).toBe('tiltedSquare');
      expect(middle).toEqual(cells.get(cell)!.centre);
      // At least 1 m between its edge and the cell's, for railings and to pass them.
      expect(1.7071 / 2 - half).toBeGreaterThan(0.4);
      const wells = lightWells.map((well) => well.cell);
      for (const other of lightWells) if (other.cell !== cell) expect(Math.hypot(other.at[0] - middle[0], other.at[1] - middle[1])).toBeGreaterThan(3.9);
      const left = plan.rooms.find(({ id }) => id === court)!.cells.filter((id) => !wells.includes(id));
      expect(spread(left)).toBe(left.length);
    }
  });

  it('it is the same on every side of a symmetry, or there is one part by itself where a whole set has no place', () => {
    const { symmetry } = plan.recipe;
    const imageOf = (motion: (typeof MOTIONS)['none'][number], id: string) => {
      const [u, v] = id.split(':')[1].split(',').map(Number);
      const [a, b] = [(u + v) / 2, (v - u) / 2];
      const [c, d] = [motion.aa * a + motion.ab * b, motion.ba * a + motion.bb * b];
      return `${(c - d) % 2 === 0 ? 'main' : 'gap'}:${c - d},${c + d}`;
    };
    /** Whether all of some things are where their images are. */
    const isEven = <T>(all: readonly T[], hasImage: (one: T, motion: (typeof MOTIONS)['none'][number]) => boolean) => MOTIONS[symmetry].every((motion) => all.every((one) => hasImage(one, motion)));
    // By the floor that a stair comes from; the ways of routes are apart.
    const stairsTo = (floor: number) => plan.stairs.filter(({ bottom, room }) => bottom.floor === floor && plan.rooms.find(({ id }) => id === room)!.connection === null);
    for (const floor of [0, -1]) {
      const all = stairsTo(floor);
      if (!isEven(all, ({ bottom }, motion) => at.get(`${floor}/${imageOf(motion, bottom.cell)}`)?.kind === 'straightStair')) expect(all.length).toBeLessThan(4);
    }
    const wells = plan.underground!.lightWells.map(({ cell }) => cell);
    if (!isEven(wells, (cell, motion) => wells.includes(imageOf(motion, cell)))) expect(wells.length).toBeLessThan(4);
    const halls = plan.underground!.sunkenHalls;
    const sunk = halls.flatMap(({ room }) => plan.rooms.find(({ id }) => id === room)!.cells);
    if (!isEven(sunk, (cell, motion) => sunk.includes(imageOf(motion, cell)))) expect(halls.length).toBeLessThan(3);
  });
});

describe('a route that somebody has asked for as it is', () => {
  // Each has a route that would go down.
  const KEPT: [RecipeRequest, number][] = [[{ ...VALLEY, floorsBelow: 1 }, 8], [{ floorsBelow: 2 }, 13], [{ ...VALLEY, floorsBelow: 2 }, 13]];
  it.each(KEPT)('is neither moved nor cut by what is dug under %o, seed %i', (recipe, seed) => {
    const bare = firstPlan({ ...recipe, floorsBelow: 0 }, seed);
    const dug = firstPlan(recipe, bare.seed);
    const moved = bare.routes.flatMap((route, i) => (JSON.stringify(route) === JSON.stringify(dug.routes[i]) ? [] : [i]));
    expect(moved.length).toBeGreaterThan(0);
    const keptRoutes = [moved[0]];
    const kept = firstPlan(recipe, bare.seed, { keptRoutes });
    expect(kept.routes[moved[0]]).toEqual(bare.routes[moved[0]]);
    expect(kept.underground!.dips).not.toContain(moved[0]);
    const at = roomAt(kept);
    const before = roomAt(bare);
    for (const spot of kept.routes[moved[0]]) expect(at.get(spotKey(spot))!.cells).toEqual(before.get(spotKey(spot))!.cells);
    const steps = new Set(walks(kept).flatMap(([a, b]) => [`${a} ${b}`, `${b} ${a}`]));
    kept.routes[moved[0]].slice(1).forEach((spot, k) => expect(steps.has(`${spotKey(kept.routes[moved[0]][k])} ${spotKey(spot)}`)).toBe(true));
  }, 5000);
});

describe('floors below ground', () => {
  it('are none unless they are asked for, and at most two', () => {
    const plan = firstPlan({}, 1);
    expect(plan.recipe.floorsBelow).toBe(0);
    expect('underground' in plan).toBe(false);
    expect(plan.rooms.every(({ floor }) => floor > 0)).toBe(true);
    const refusals = (floorsBelow: number) => { const reading = readRecipe({ floorsBelow }); return reading.ok ? [] : reading.refusals; };
    expect(refusals(-1)).toEqual(['A castle cannot have fewer than 0 floors below ground. This recipe asks for -1.']);
    expect(refusals(3)).toEqual(['The generator makes at most 2 floors below ground for now. This recipe asks for 3.']);
  });

  /** What each kind of castle has below ground, over some seeds. */
  const SEEDS = Array.from({ length: 8 }, (_, i) => i + 1);
  const plans: FloorPlan[] = [];
  for (const seed of SEEDS) beforeAll(() => { plans.push(firstPlan({ ...VALLEY, floorsBelow: 2 }, seed)); });
  it('have crypts, cellars, store rooms, sunken halls, light wells and routes that go down', () => {
    const count = (least: number, of: (plan: FloorPlan) => number) => expect(plans.reduce((sum, plan) => sum + Number(of(plan) > 0), 0), of.toString()).toBeGreaterThanOrEqual(least);
    for (const kind of BELOW) count(5, ({ rooms }) => rooms.filter((room) => room.kind === kind).length);
    count(5, ({ underground }) => Number(underground!.lowest === -1));
    count(3, ({ underground }) => underground!.sunkenHalls.length);
    count(3, ({ underground }) => underground!.lightWells.length);
    count(3, ({ underground }) => underground!.dips.length);
  });
});

describe('a stair up a wall of a court, solid from the ground up', () => {
  const asked = castleNamed('goosemere')!.recipe;
  /** Goosemere has such stairs in three castles of four. In its 61st the stair down to the cellar, with the jail beyond it, had its door behind one. */
  const SEEDS = [1, 4, 8, 61, 62, 63] as const;
  const plans = new Map<number, FloorPlan>();
  for (const seed of SEEDS) beforeAll(() => { plans.set(seed, planFor(settle(asked, seed), seed, true).plan); }, 60_000);
  it('has no door of the ground floor behind it', () => {
    const middle = ([[ax, ay], [bx, by]]: readonly [Point, Point]) => [(ax + bx) / 2, (ay + by) / 2];
    const stairs = SEEDS.flatMap((seed) => plans.get(seed)!.walkways.flatMap(({ kind, sides }) => (kind === 'outsideStair' ? sides.map(({ edge }) => ({ seed, at: middle(edge) })) : [])));
    expect(stairs.length).toBeGreaterThan(6);
    for (const { seed, at: [x, y] } of stairs) for (const { floor, edge, between } of plans.get(seed)!.openings) {
      const [u, v] = middle(edge);
      if (floor === 1) expect(Math.hypot(u - x, v - y), `seed ${seed}, ${between.join(' to ')}`).toBeGreaterThan(0.1);
    }
  });
  it('leaves the castle its jail and the way down to it', () => {
    for (const seed of SEEDS) expect(plans.get(seed)!.dungeon, `seed ${seed}`).toBeTruthy();
  });
});
