// The dungeon of a castle that is built round a heist (docs/UNDERGROUND.md): that there is one, that its ways are shut until
// they are opened, by the player's own movement, and that all a heist asks of it is where it says.
import { beforeAll, describe, expect, it } from 'vitest';
import { bothLevels, buildLand, buildStone, planFor, type Outdoors, type Planned, type Stone } from '../src/castle/createCastle';
import { openDungeon, withDungeonWays, type Dungeon, type DungeonPlaces, type ShutWay } from '../src/castle/dungeon';
import { settle } from '../src/castle/wish';
import { planCellsOf } from '../src/architecture/planCells';
import type { FloorPlan, Room } from '../src/floorplan/floorPlan';
import type { Point } from '../src/grid/grid';
import type { CriticalRoute } from '../src/recipe/criticalRoute';
import type { Level } from '../src/player/level';
import { openMeshLevel } from '../src/player/meshLevel';
import { placePlayer, tick } from '../src/player/movement';
import { metres } from '../src/scale';
import { walkTo, type Waypoint } from './helpers/walkRoutes';

describe.each([['below the ground, with a loose wall', 7, true], ['below the ground, on a river', 19, true], ['high up, for want of anything below', 14, false]] as const)('a dungeon %s, of seed %i', (_, seed, isBelow) => {
  const recipe = settle({}, seed);
  let planned: Planned;
  let stone: Stone;
  let land: Outdoors;
  let places: DungeonPlaces;
  let dungeon: Dungeon;
  let level: Level;
  beforeAll(() => { planned = planFor(recipe, seed, true); });
  beforeAll(() => { stone = buildStone(recipe, seed, planned); });
  beforeAll(() => { land = buildLand(recipe, seed, planned); });
  beforeAll(() => {
    places = stone.dressed.dungeon!.places;
    dungeon = openDungeon(places)!;
    level = withDungeonWays(bothLevels(openMeshLevel(stone.level), openMeshLevel(land.level)), places, dungeon);
  });
  const at = ({ at: [x, y], out }: ShutWay, along: number): Point => [x + out[0] * along, y + out[1] * along];
  /** From where a captive sits, out by a way: where they come to, or nothing if they can't. */
  const leave = (cell: number, way: ShutWay) => {
    const { captive } = places.cells[cell];
    try {
      return walkTo(level, placePlayer(captive.x, captive.y + 0.05, captive.z, 0), [-0.5, 0, 0.6].map((along): Waypoint => ({ at: at(way, along), height: NaN, name: `${along} through` }))).player;
    } catch { return undefined; }
  };
  const shutAll = () => { for (const { door, breach } of dungeon.cells) { door.open(0); breach?.open(0); } };

  it('lets nobody walk through whoever sits on the gaoler’s stool: the table is solid as far as that', () => {
    const { gaoler } = places;
    const [dx, dz] = [-Math.sin(gaoler.yaw), -Math.cos(gaoler.yaw)];
    // The middle of the stool, 0.51 m on from their place.
    const [x, z] = [gaoler.x + dx * metres(0.51), gaoler.z + dz * metres(0.51)];
    for (const [aside, turn] of [[0, 0], [0.5, 0.6], [-0.5, -0.6], [0.5, 0], [-0.5, 0]]) {
      let player = placePlayer(gaoler.x - dx * 0.1 + dz * aside * 0.5, gaoler.y + 0.02, gaoler.z - dz * 0.1 - dx * aside * 0.5, gaoler.yaw + turn);
      let nearest = Infinity;
      for (let k = 0; k < 120; k++) {
        player = tick(level, player, { right: 0, forward: 1, fast: true, jump: false });
        nearest = Math.min(nearest, Math.hypot(player.x - x, player.z - z));
      }
      // Two bodies side by side: 0.25 m of the player, and 0.2 m of the gaoler.
      expect(nearest, `from ${aside}, turned ${turn}`).toBeGreaterThan(metres(0.4));
    }
  });

  it('has the gaoler’s place so far behind their stool as their movements reach to it (art/guards/moves.py, STOOL)', () => {
    const { gaoler, table } = places;
    const [ahead, aside] = [-Math.sin(gaoler.yaw) * (table.x - gaoler.x) - Math.cos(gaoler.yaw) * (table.z - gaoler.z), Math.cos(gaoler.yaw) * (table.x - gaoler.x) - Math.sin(gaoler.yaw) * (table.z - gaoler.z)];
    // The stool is 0.81 m out from the wall, and the place on the table 0.33 m.
    expect(ahead * 2 + 0.33 - 0.81).toBeCloseTo(0.51, 1);
    expect(Math.abs(aside * 2)).toBeCloseTo(0.36, 1);
  });

  it('has one to three cells beside the gaoler’s room, each a room of one cell that no way of the plan goes into', () => {
    const { plan } = planned;
    const { room, floor, cells } = plan.dungeon!;
    expect(floor < 1).toBe(isBelow);
    expect(places.isBelow).toBe(isBelow);
    expect(cells.length).toBeGreaterThanOrEqual(1);
    expect(cells.length).toBeLessThanOrEqual(3);
    const gaoler = plan.rooms.find(({ id }) => id === room)!;
    for (const { room: own, cell, from } of cells) {
      expect(plan.rooms.find(({ id }) => id === own)).toMatchObject({ floor, cells: [cell], purpose: 'dungeon cell' });
      expect(gaoler.cells).toContain(from);
      expect(plan.openings.filter((one) => one.floor === floor && one.between.includes(cell))).toEqual([]);
    }
  });

  it('keeps a captive in while its door is shut or half open, and lets them out once it is open', () => {
    places.cells.forEach(({ door }, i) => {
      shutAll();
      expect(leave(i, door), `cell ${i}, shut`).toBeUndefined();
      dungeon.cells[i].door.open(0.5);
      expect(leave(i, door), `cell ${i}, half open`).toBeUndefined();
      dungeon.cells[i].door.open(1);
      expect(leave(i, door), `cell ${i}, open`).toBeDefined();
    });
  });

  it('opens one door at a time', () => {
    shutAll();
    dungeon.cells[0].door.open(1);
    places.cells.slice(1).forEach(({ door }, i) => expect(leave(i + 1, door)).toBeUndefined());
  });

  it('has a loose wall that holds until it is broken through, and then leaves the way clear', () => {
    shutAll();
    const i = places.cells.findIndex(({ hasBreach }) => hasBreach);
    expect(i >= 0).toBe(isBelow);
    if (i < 0) return;
    const { way } = places.breach!;
    expect(leave(i, way)).toBeUndefined();
    dungeon.cells[i].breach!.open(1);
    const { x, z } = leave(i, way)!;
    const { storeys } = stone.dressed;
    expect(storeys.under(x, dungeon.cells[i].captive.y, z)).toMatchObject({ id: dungeon.breachFrom });
  });

  it('is seen into, but bolts and looks stop at a shut door', () => {
    shutAll();
    const { door, room } = places.cells[0];
    const [x, y] = at(door, 0.6);
    const look = () => level.cast!(x, door.at[2] + 0.5, -y, -door.out[0], 0, door.out[1], 0.9)?.distance ?? Infinity;
    expect(look()).toBeCloseTo(0.6 - door.thick / 2, 2);
    dungeon.cells[0].door.open(1);
    expect(look()).toBeGreaterThan(0.8);
    // The castle draws a cell from the gaoler's room.
    expect(stone.dressed.storeys.grilles.filter(({ kind, between }) => kind === 'cell bars' && between.some((cell) => planned.plan.rooms.find(({ id }) => id === room)!.cells.includes(cell)))).toHaveLength(1);
  });

  it('has keys that can be taken, and all of it put back as it was', () => {
    shutAll();
    expect(dungeon.keys!.isTaken).toBe(false);
    dungeon.keys!.take();
    dungeon.cells[0].door.open(1);
    expect(dungeon.keys!.isTaken).toBe(true);
    dungeon.reset();
    expect(dungeon.keys!.isTaken).toBe(false);
    expect(dungeon.cells.map(({ door, breach }) => [door.share, breach?.share ?? 0])).toEqual(dungeon.cells.map(() => [0, 0]));
  });

  it('has the gaoler, the keys and the table in the gaoler’s room, and each captive in their own cell', () => {
    const { storeys } = stone.dressed;
    const roomAt = ({ x, z }: { x: number; z: number }) => (storeys.under(x, places.gaoler.y, z) as Room).id;
    expect(roomAt(places.gaoler)).toBe(places.room);
    expect(roomAt(places.table)).toBe(places.room);
    expect(places.table.y).toBeGreaterThan(places.gaoler.y + 0.3);
    expect(roomAt(places.keys!)).toBe(places.room);
    for (const { room, captive } of places.cells) {
      expect(roomAt(captive)).toBe(room);
      // Somebody can stand there.
      expect(level.nearest(captive.x, captive.z, captive.y + 0.21, captive.y + 0.8, 0.1)).toBeUndefined();
    }
  });
});

describe('the dungeons of heist castles', () => {
  const plans: FloorPlan[] = [];
  for (const seeds of [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16]]) beforeAll(() => { for (const seed of seeds) plans.push(planFor(settle({}, seed), seed, true).plan); });

  it('are in every one of them', () => { for (const plan of plans) expect(plan.dungeon, `${plan.seed}`).toBeDefined(); });

  it('are dug in earth: under the castle, and in no other room', () => {
    for (const { dungeon, rooms } of plans) {
      const { floor, cells } = dungeon!;
      for (const { cell } of cells) {
        expect(rooms.filter((room) => floor >= room.floor && floor < room.floor + room.floorsHigh && room.cells.includes(cell))).toHaveLength(1);
        if (floor < 1) expect(rooms.some((room) => room.floor === 1 && room.cells.includes(cell))).toBe(true);
      }
    }
  });

  it('leave the secret passage its cellar and its way', () => {
    for (const { dungeon, underground, rooms } of plans) {
      if (!underground?.wayUnder) continue;
      expect(rooms.find(({ id }) => id === underground.wayUnder!.room)!.purpose).toBeUndefined();
      expect(dungeon!.cells.map(({ cell }) => cell)).not.toContain(underground.wayUnder.beyond);
    }
    expect(plans.filter(({ underground }) => underground?.wayUnder).length).toBeGreaterThanOrEqual(14);
  });

  it('can nearly all be broken into, from a room that can be come to without passing the bars', () => {
    const broken = plans.filter(({ dungeon }) => dungeon!.breach);
    expect(broken.length).toBeGreaterThanOrEqual(14);
    for (const { dungeon, rooms, openings, floors } of broken) {
      const { breach, floor } = dungeon!;
      expect(openings.some((one) => one.floor === floor && one.between.includes(breach!.from))).toBe(true);
      expect(rooms.find(({ id }) => id === breach!.room)!.cells).toContain(breach!.from);
      expect(planCellsOf(floors[0].cuts).get(breach!.from)!.sides.some(({ beyond }) => beyond === breach!.cell)).toBe(true);
    }
  });

  it('open their loose wall from the secret passage’s own cellar, in most castles', () => {
    expect(plans.filter(({ dungeon, underground }) => dungeon!.breach && dungeon!.breach.room === underground?.wayUnder?.room).length).toBeGreaterThanOrEqual(8);
  });

  it('are in no castle that nobody asked one of', () => { expect(planFor(settle({}, 7), 7).plan.dungeon).toBeUndefined(); });
});

describe('a castle whose heist is to spring somebody', () => {
  /** Fox alone, over the wall, to the jail and out again. */
  const criticalRoute: CriticalRoute = {
    stops: [
      { id: 'in', who: 'fox', wayIn: 'over the wall', purpose: 'wall-walk', where: { height: 'ground' }, rank: 'must' },
      { id: 'jail', who: 'fox', purpose: 'dungeon', round: 1, where: { height: 'ground' }, rank: 'must' },
      { id: 'crown', who: 'fox', purpose: 'crown room', round: 2, where: { height: 'top' }, rank: 'must' },
    ],
    ways: [{ from: 'in', to: 'jail', climb: 'down', mostRooms: 30, rank: 'must' }, { from: 'jail', to: 'crown', climb: 'up', mostRooms: 60, rank: 'must' }],
  };
  let plans: FloorPlan[];
  beforeAll(() => { plans = [3, 5, 8, 14].map((seed) => planFor({ ...settle({}, seed), symmetryDegree: 'outline', criticalRoute }, seed).plan); });

  it('has the jail as a stop on the way, though nobody asked for a dungeon besides', () => {
    for (const { critical, dungeon, seed } of plans) {
      const [, jail] = critical!.stops;
      expect(jail, `${seed}`).toMatchObject({ given: true, room: dungeon!.room, floor: dungeon!.floor });
      for (const way of critical!.ways) expect(way, `${seed}`).toMatchObject({ given: true });
      expect(critical!.waysOut.find(({ round }) => round === 1)!.rooms[0]).toBe(dungeon!.room);
    }
  });
});
