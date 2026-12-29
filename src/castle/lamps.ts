// Where the castle's candles, torches and fires are, as plain data. Each room has at most `MOST_LAMPS`, so that however
// large the castle, what lights a stone is always a short list.
import { millLantern } from './machines/millPlace';
import { isBeforeSpit } from './machines/spitPlace';
import { isUnderChains } from './machines/wheelPlace';
import { walksOf } from './askedRooms';
import { spiralSteps } from '../architecture/stairs';
import { direction, distance, leftOf } from '../architecture/plan';
import { isAtLiftHead, liftPlaceOf } from './machines/liftPlace';
import { isCell, isJail, isWayThrough, type Room, type RoomPurpose } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { cornerOf } from './halfWall';
import { FLOOR, HALF_WALL, TIMBER_CEILING, VAULT_TOP } from './measures';
import type { Place } from './meshData';
import { BACK_FACE, entrancesOf, outOfFrame, PORCH_BUTTRESS } from './entrances';
import type { ClimbWindow } from './climbWindow';
import type { CastleLedge } from './ledges';
import type { CastleWindow, Peep } from './dressCastle';
import { landingOf } from './stairs';
import type { PlanCell, Side, Storeys } from './storeys';
import type { WorkRooms } from './workRooms';

export type LampKind = 'Chandelier' | 'Floor candelabrum' | 'Wall torch' | 'Lantern' | 'Fireplace';

export interface Lamp {
  kind: LampKind;
  /** The room it lights, or null for one in the open. */
  room: string | null;
  /** What it stands on, hangs from or is fixed to, in plan coordinates. */
  at: Place;
  /** The length of plain chain it hangs on, above its own. */
  chain: number;
  /** The way it faces, in radians anticlockwise from the plan's x. */
  facing: number;
  /** Where its light comes from. */
  light: Place;
  strength: number;
  /** Its light is gone at this distance. */
  reach: number;
}

/** The most lamps that light any one room. */
export const MOST_LAMPS = 6;
/** The most in the open: every stone out there is lit by each of them, so they are few. */
export const MOST_LAMPS_OUTSIDE = 8;

/** An iron lantern on its bracket: how far out from the wall it hangs, how high its flame is over the bracket's foot, and how high the whole is. */
export const LANTERN = { out: 0.3, light: 0.13, high: 0.36 } as const;
/** How high the feet of the brackets are by the front gate: over the head of whoever goes in. */
const LANTERN_HEIGHT = { gatehouse: 1.5, porch: 1.6 } as const;
/** A plain gate's are over its great doors, which stand open against the wall, and under the banners. */
const OVER_DOORS = 1.78;
/** Round the front of a gatehouse's towers, from straight out towards the gate between them, in radians. */
const ON_DRUM = 0.35;
/** Under a vine's lowest arm, beside its trunk, to shine up into its leaves. */
const BY_VINE = { aside: 0.45, height: 0.88 } as const;
/** Beside an open window, clear of its casement, which is folded back; and its flame is so high over the sill. */
const BY_WINDOW = { aside: 0.95, up: 0.75, overLedge: 0.45 } as const;

/** How high its light is over the foot of each kind (below its hook, for a chandelier), and how far out it stands. */
const LIGHT: Record<LampKind, { up: number; out: number; strength: number; reach: number }> = {
  Chandelier: { up: -0.5, out: 0, strength: 1.15, reach: 5.5 },
  'Floor candelabrum': { up: 0.85, out: 0.05, strength: 0.8, reach: 4.5 },
  'Wall torch': { up: 0.34, out: 0.3, strength: 0.75, reach: 5 },
  // Its light is close to the wall, so that it falls along the stone, and shows its colour and its courses, for some metres round.
  Lantern: { up: LANTERN.light, out: LANTERN.out, strength: 2, reach: 7 },
  Fireplace: { up: 0.3, out: 0.45, strength: 1.3, reach: 6 },
};

/** Torches are fixed this high over the floor: over the player's head where they stand out. */
const TORCH_HEIGHT = 0.9;
/** Over the mill's water, which stands a unit under the ground, one hangs so high. */
const OVER_WATER = -0.05;
/** Rooms that a heist's plan asked for that may have a fireplace. */
const WARM: ReadonlySet<RoomPurpose> = new Set(['great hall', 'games room', 'bath room']);
/** Two torches of one room are at least so far apart: 5 m. */
const TORCHES_APART = 2.5;
/** A doorway with no lamp nearer than this, 5 m, is hard to make out at night, and so is one further than this from the torch that is hung for it. */
const NEAR_DOOR = 2.5;
/** In a spiral stair the torch is on a wall next to the doorway, and so much higher, for the steps go up past it. One by no doorway is so high over the step before its wall as any is over a floor. */
const ON_SPIRAL = { near: 1.1, up: 0.25 } as const;
/** By the doorway at the foot of a straight flight, whose first cell rises by 2 m, it is over the middle steps. */
const UP_FLIGHT = 0.5;
/** Rooms with sky or water over or under them, and the cells of the dungeon, stay as dark as they are. */
const LEFT_DARK: ReadonlySet<Room['kind']> = new Set(['bridge', 'wallWalk']);
/** From a corner's two walls to the middle of a candelabrum. */
const FROM_WALLS = 0.24;
/** Candelabra on a stand are met as a post this thick. */
export const CANDELABRUM_RADIUS = 0.09;
/** A fireplace as the player meets it, with its hearth stone. */
export const FIREPLACE_BLOCK = { width: 0.86, depth: 0.4, height: 1.2 };

const lamp = (kind: LampKind, room: string | null, at: Place, facing: number, chain = 0): Lamp => {
  const { up, out, strength, reach } = LIGHT[kind];
  return { kind, room, at, chain, facing, light: [at[0] + Math.cos(facing) * out, at[1] + Math.sin(facing) * out, at[2] + up], strength, reach };
};

/** A candelabrum on the floor of a room. */
export const standing = (room: string, at: Place, facing: number): Lamp => lamp('Floor candelabrum', room, at, facing);

export interface LampOptions {
  storeys: Storeys;
  chance(name: string): number;
  hasVault(room: Room): boolean;
  /** How high the ceiling is over the middle of a cell, where it is not the usual vault or timber ceiling. */
  ceilingOver(room: Room, floor: number, cell: string): number | undefined;
  /** Whether a wall has a window in it on a floor. */
  hasWindow(floor: number, cell: string, side: number): boolean;
  workRooms: WorkRooms;
  windows: readonly CastleWindow[];
  /** The wall with a plant that needs a lantern to be seen by, on the darkest of castles. */
  plantWall?: Pick<Side, 'from' | 'to'>;
  /** The window that a heist's climber comes in by. */
  climbTo?: ClimbWindow;
  ledges?: readonly CastleLedge[];
  /** The openings from the spiral stairs into the rooms beside them (#213): what is seen through one is never dark. */
  peeps?: readonly Peep[];
}

export function placeLamps({ storeys, chance, hasVault, ceilingOver, hasWindow, workRooms, windows, climbTo, ledges = [], plantWall, peeps = [] }: LampOptions): Lamp[] {
  const { plan } = storeys;

  const isByGallery = (room: Room, cell: string) => plan.walkways.some(({ over, sides }) => over === room.id && sides.some((side) => side.cell === cell));

  /** The plain walls of a cell on a floor, long enough to fix something to. */
  const plainWalls = (floor: number, cell: PlanCell) => (floor === 1 && storeys.sunken.get(cell.id)?.steps ? [] : cell.sides).flatMap((side, i) => {
    const stand = storeys.standing(floor, cell.id, side);
    return stand.kind === 'wall' && !stand.opening && side.length > 0.99 && !hasWindow(floor, cell.id, i) && !isAtLiftHead(plan, floor, cell.id) ? [side] : [];
  });
  const inwardOf = ({ from, to }: Side): Point => leftOf(direction(from, to));
  const onWall = (kind: LampKind, room: string | null, side: Side, height: number): Lamp => {
    const n = inwardOf(side);
    return lamp(kind, room, [(side.from[0] + side.to[0]) / 2 + n[0] * HALF_WALL, (side.from[1] + side.to[1]) / 2 + n[1] * HALF_WALL, height], Math.atan2(n[1], n[0]));
  };
  const pick = <T>(items: readonly T[], name: string): T | undefined => items[Math.floor(chance(name) * items.length)];

  /** A torch every so many cells of a room, on its plain walls. */
  function torches(room: Room, every: number, floor: number, over: (cell: string, side: Side) => number = () => 0): Lamp[] {
    const first = Math.floor(chance(`first torch ${room.id}`) * every);
    return room.cells.flatMap((id, i) => {
      if (i % every !== first % Math.min(every, room.cells.length)) return [];
      const wall = pick(plainWalls(floor, storeys.cells.get(id)!), `torch ${room.id} ${id}`);
      return wall ? [onWall('Wall torch', room.id, wall, (floor - 1) * FLOOR + TORCH_HEIGHT + over(id, wall))] : [];
    });
  }

  /** The torch of a spiral stair by no doorway, a floor up: over the middle one of the steps before its wall. */
  const upSpiral = (room: Room, floor: number): Lamp[] => torches(room, room.cells.length, floor, (id, wall) => {
    const stair = plan.stairs.find(({ kind, bottom }) => kind === 'spiral' && bottom.floor === floor && bottom.cell === id);
    if (!stair) return 0;
    const own = storeys.cells.get(id)!;
    const { centre } = own;
    const angleOf = ([x, y]: Point) => Math.atan2(y - centre[1], x - centre[0]);
    const { steps } = spiralSteps(own.cell.outline, centre, landingOf(plan, floor, own));
    const at = angleOf([(wall.from[0] + wall.to[0]) / 2, (wall.from[1] + wall.to[1]) / 2]);
    const off = (angle: number) => Math.abs(Math.atan2(Math.sin(angle - at), Math.cos(angle - at)));
    const middles = steps.map(({ top, outline: [, middle] }) => ({ top, by: off(angleOf(middle)) })).sort((a, b) => a.by - b.by);
    // Before the landing's own wall there are none.
    return middles[0].by < 0.2 ? middles[0].top : 0;
  });

  const routes = new Set(walksOf(plan).flatMap((route) => route.map(({ floor, cell }) => `${floor} ${cell}`)));

  /**
   * In a chamber that a route goes through, torches by the way: on the plain walls nearest to where it goes, as many as a
   * corridor there would have. One that has no wall for them has candles, or a chandelier.
   */
  function byTheWay(room: Room, fires: readonly Lamp[]): Lamp[] {
    const cells = room.cells.map((id) => storeys.cells.get(id)!);
    const walked = cells.filter(({ id }) => routes.has(`${room.floor} ${id}`));
    // A link between two routes is on neither.
    const way = walked.length ? walked : cells;
    const walls = cells.flatMap((cell) => plainWalls(room.floor, cell)).map((side) => {
      const [x, y] = [(side.from[0] + side.to[0]) / 2, (side.from[1] + side.to[1]) / 2];
      return { side, at: [x, y], far: Math.min(...way.map(({ centre }) => Math.hypot(centre[0] - x, centre[1] - y))) };
    }).filter(({ at }) => fires.every((one) => Math.hypot(at[0] - one.at[0], at[1] - one.at[1]) > 1)).sort((a, b) => a.far - b.far);
    const chosen: typeof walls = [];
    for (const one of walls) {
      if (chosen.length < Math.ceil(way.length / 3) && chosen.every(({ at }) => Math.hypot(at[0] - one.at[0], at[1] - one.at[1]) > TORCHES_APART)) chosen.push(one);
    }
    if (chosen.length) return chosen.map(({ side }) => onWall('Wall torch', room.id, side, (room.floor - 1) * FLOOR + TORCH_HEIGHT));
    const candles = candelabra(room, 1);
    return candles.length ? candles : chandeliers(room, 1);
  }

  /** Candelabra in the corners of a room between two plain walls. */
  function candelabra(room: Room, most: number): Lamp[] {
    const corners = room.cells.flatMap((id) => {
      const cell = storeys.cells.get(id)!;
      const plain = new Set(plainWalls(room.floor, cell));
      return cell.sides.flatMap((side, i) => {
        const before = cell.sides[(i + cell.sides.length - 1) % cell.sides.length];
        if (!plain.has(side) || !plain.has(before)) return [];
        const { at, from, to } = cornerOf(before.from, side.from, side.to);
        const half = (to - from) / 2;
        // Not in a corner too sharp to stand in, nor round the outside of one.
        if (half < 0.7 || half > 1.3) return [];
        const out = (HALF_WALL + FROM_WALLS) / Math.sin(half);
        const facing = from + half;
        return [lamp('Floor candelabrum', room.id, [at[0] + Math.cos(facing) * out, at[1] + Math.sin(facing) * out, (room.floor - 1) * FLOOR], facing)];
      });
    });
    const order = corners.map((one, i) => ({ one, by: chance(`candelabrum ${room.id} ${i}`) })).sort((a, b) => a.by - b.by);
    return order.slice(0, most).map(({ one }) => one);
  }

  /** Chandeliers under the middles of some cells, well apart. */
  function chandeliers(room: Room, most: number, candidates = room.cells.filter((id) => !isUnderChains(storeys, room.id, id) && !isBeforeSpit(storeys, room.id, id))): Lamp[] {
    const chosen: Lamp[] = [];
    for (const id of candidates) {
      const cell = storeys.cells.get(id)!;
      const top = storeys.topFloorOf(room, id);
      const ceiling = ceilingOver(room, top, id) ?? (top - 1) * FLOOR + (hasVault(room) ? VAULT_TOP - 0.13 : TIMBER_CEILING);
      // In a high hall they hang low enough to light its floor.
      const chain = top > room.floor ? Math.max(1.1, (top - room.floor) * FLOOR - 1.4) : 0;
      const at: Place = [...cell.centre, ceiling - chain];
      // Not over a gallery along the hall's walls.
      if (isByGallery(room, id)) continue;
      if (cell.cell.shape === 'joining' || chosen.length >= most || chosen.some((other) => Math.hypot(other.at[0] - at[0], other.at[1] - at[1]) < 3)) continue;
      chosen.push(lamp('Chandelier', room.id, at, chance(`chandelier ${room.id} ${id}`) * Math.PI, chain));
    }
    return chosen;
  }

  function fire(room: Room): Lamp[] {
    const walls = room.cells.flatMap((id) => plainWalls(room.floor, storeys.cells.get(id)!)).filter(({ length }) => length > 1.5);
    const wall = pick(walls, `fire wall ${room.id}`);
    return wall ? [onWall('Fireplace', room.id, wall, (room.floor - 1) * FLOOR)] : [];
  }

  /** In an open stairwell, how high the flight from this floor is in the middle of a cell that it climbs over. */
  const upFlight = (floor: number, cell: string): number => {
    const over = plan.stairs.find((stair) => stair.kind === 'flight' && stair.bottom.floor === floor && stair.over?.includes(cell))?.over;
    return over ? ((over.indexOf(cell) + 0.5) / over.length) * FLOOR : 0;
  };

  /** A torch at each landing, and one chandelier down the open middle, half way up. */
  function wellLamps(room: Room): Lamp[] {
    const { cells, landings, from } = plan.stairwells.find((well) => well.cells.includes(room.cells[0]))!;
    const middle = storeys.cells.get(cells[4])!.centre;
    const [ceiling, half] = [(from + room.floorsHigh - 2) * FLOOR + VAULT_TOP - 0.13, (room.floorsHigh * FLOOR) / 2];
    const torch = (cells: readonly string[], i: number, name: string) => {
      const wall = pick(cells.flatMap((id) => plainWalls(from + i, storeys.cells.get(id)!).map((side) => ({ id, side }))), `${name} ${room.id} ${i}`);
      return wall ? [onWall('Wall torch', room.id, wall.side, (from + i - 1) * FLOOR + TORCH_HEIGHT + upFlight(from + i, wall.id))] : [];
    };
    const byLandings = landings.flatMap((id, i) => torch([id], i, 'torch'));
    // Where a lift goes up the middle nothing hangs there: more torches in its place, across from the landings.
    if (liftPlaceOf(plan)?.shaft === cells[4]) return [...byLandings, ...landings.flatMap((id, i) => torch(cells.filter((cell) => cell !== id), i, 'far torch'))];
    return [lamp('Chandelier', room.id, [...middle, ceiling - half], chance(`chandelier ${room.id}`) * Math.PI, half), ...byLandings];
  }

  /** Where the ways that are walked leave a room by a doorway or an arch. */
  const waysOut = (room: Room): { at: Point; floor: number; cell: string }[] => plan.openings.flatMap(({ floor, between, edge: [p, q] }) => {
    const [own, others] = [0, 1].map((k) => between.filter((cell) => (storeys.at(floor, cell) === room) === (k === 0)));
    return own.length === 1 && [...own, ...others].every((cell) => routes.has(`${floor} ${cell}`)) ? [{ at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], floor, cell: own[0] }] : [];
  });

  /**
   * With a torch by each doorway that a way goes through and no lamp is near, or a light over it where there is no wall for one, for nobody is to look for the way on in the
   * dark. The rest of the room keeps its dark corners.
   */
  function withWaysLit(room: Room, own: readonly Lamp[]): readonly Lamp[] {
    if (room.openToSky || LEFT_DARK.has(room.kind) || isCell(room)) return own;
    // A room that was asked for, a kitchen and a stable want their walls for what they are.
    if (own.length && ((room.purpose && room.purpose !== 'nursery') || workRooms.get(room.id))) return own;
    const ways = waysOut(room);
    if (!ways.length) return own;
    const lamps = [...own];
    const isSpiral = room.kind === 'stairTower';
    for (const { at: [x, y], floor, cell } of ways) {
      const isFoot = plan.stairs.some(({ kind, bottom }) => kind === 'straight' && bottom.floor === floor && bottom.cell === cell);
      const height = (floor - 1) * FLOOR + TORCH_HEIGHT + (isSpiral ? ON_SPIRAL.up : isFoot ? UP_FLIGHT : 0);
      if (lamps.length >= MOST_LAMPS || lamps.some(({ light }) => Math.hypot(light[0] - x, light[1] - y, light[2] - height) < NEAR_DOOR)) continue;
      const [nearest] = room.cells.flatMap((id) => plainWalls(floor, storeys.cells.get(id)!).map((side) => ({ id, side })))
        .map(({ id, side }) => ({ id, side, far: Math.hypot((side.from[0] + side.to[0]) / 2 - x, (side.from[1] + side.to[1]) / 2 - y) }))
        .filter(({ far }) => far < (isSpiral ? ON_SPIRAL.near : NEAR_DOOR)).sort((a, b) => a.far - b.far);
      if (nearest) lamps.push(onWall('Wall torch', room.id, nearest.side, height + upFlight(floor, nearest.id)));
      // Where every wall near it is a window, one hangs from the ceiling within it.
      else if (room.kind === 'chamber' && floor === room.floor) lamps.push(...chandeliers(room, 1, [cell]));
    }
    if (lamps.length || room.kind === 'straightStair') return lamps;
    return isSpiral ? upSpiral(room, room.floor + 1) : byTheWay(room, []).slice(0, 1);
  }

  const lampsOf = (room: Room): Lamp[] => {
    const isLit = (share: number) => chance(`lit ${room.id}`) < share;
    // A sunken hall is lit as a hall, whatever it was before: its windows are high and few.
    if (room.kind === 'chamber' && storeys.dropOf(room) > 0) return [...chandeliers(room, 2), ...fire(room), ...candelabra(room, 2)];
    // One lamp for the gaoler, and none for whoever is locked up.
    if (isJail(room)) return [...torches(room, 3, room.floor), ...chandeliers(room, 1)].slice(0, 1);
    if (isCell(room)) return [];
    // Nobody sits by a fire in there.
    if (room.purpose === 'strongroom') return [...torches(room, 3, room.floor), ...chandeliers(room, 1)].slice(0, 1);
    // A mill's works are to be seen.
    const lantern = millLantern(storeys, room.id);
    if (lantern) return [lamp('Lantern', room.id, lantern.at, lantern.facing), ...torches(room, 2, room.floor), ...candelabra(room, 1)];
    switch (workRooms.get(room.id)?.use) {
      // A kitchen has the light of its own hearth besides (`furnish.ts`), and its walls are all wanted.
      case 'kitchen': return chandeliers(room, 2);
      // Its walls are for its stalls.
      case 'stable': return chandeliers(room, 2);
      // Dim.
      case 'store room': return [];
    }
    switch (room.kind) {
      case 'topRoom':
        return [...chandeliers(room, 2, room.cells.filter((id) => id !== plan.crown.cell)), ...candelabra(room, 4)];
      case 'greatHall':
        return [...chandeliers(room, 4), ...fire(room), ...candelabra(room, 1)];
      // Dim, for they lie under the ground.
      case 'crypt':
        return [...candelabra(room, 2), ...torches(room, 4, room.floor)].slice(0, 4);
      case 'cellar':
        // The mill's water stands in this one, over where a torch would hang.
        if (room.id === plan.wetCellar?.room) return [];
        return torches(room, 3, room.floor).slice(0, 2);
      case 'storeRoom':
        return isLit(0.5) ? torches(room, 2, room.floor).slice(0, 1) : [];
      case 'gateHall':
        return [...chandeliers(room, 3), ...torches(room, 5, room.floor)];
      case 'destinationRoom':
        // Up a bell tower nothing hangs before its bells: torches by its floor, and two by the bells.
        if (room.rises) return [...torches(room, 2, room.floor).slice(0, 4), ...torches(room, 4, room.floor + Math.ceil((room.floorsHigh + room.rises) / 2)).slice(0, 2)];
        // One that a heist's plan asked for keeps its walls and corners for what it is.
        if (room.purpose && !WARM.has(room.purpose)) return chandeliers(room, 2);
        return [...(room.cells.length >= 4 ? chandeliers(room, 2) : []), ...(!hasVault(room) || room.cells.length >= 6 ? fire(room) : []), ...candelabra(room, 2)];
      case 'corridor':
        return room.cells.length > 1 || isLit(0.4) ? torches(room, 3, room.floor) : [];
      case 'cloister':
        return torches(room, 4, room.floor);
      case 'stairTower': case 'straightStair':
        // The way down to the mill's water has a torch over it, for the water is to be seen from the stair's head; and one by that.
        if (room.id === plan.wetCellar?.stair) return room.cells.flatMap((id, i) => plainWalls(room.floor + 1, storeys.cells.get(id)!).slice(0, 1).map((wall) => onWall('Wall torch', room.id, wall, i === 0 ? OVER_WATER : TORCH_HEIGHT)));
        return isLit(0.75) ? upSpiral(room, room.floor + 1) : [];
      case 'stairwell':
        return wellLamps(room);
      case 'chamber':
        if (isWayThrough(room)) {
          const fires = room.cells.length >= 6 && !hasVault(room) && isLit(0.4) ? fire(room) : [];
          return [...fires, ...byTheWay(room, fires), ...(!fires.length && isLit(0.6) ? candelabra(room, 1) : [])];
        }
        if (room.cells.length >= 4 && !hasVault(room) && isLit(0.4)) return [...fire(room), ...candelabra(room, 1)];
        return isLit(0.6) ? candelabra(room, room.cells.length >= 4 ? 2 : 1) : [];
      case 'towerRoom':
        return isLit(0.5) ? candelabra(room, 1) : [];
      default:
        return [];
    }
  };

  /** A torch either side of a gate. */
  function gateTorches(i: number): Lamp[] {
    const { edge: [p, q], inward } = plan.gates[i];
    const entrance = entrancesOf(plan)[i];
    const { gatehouse, porch, along: [ax, ay], out } = entrance;
    // In a gatehouse they light its passage, between the doors and the front arch; in a porch they are beside the door.
    if (gatehouse) return [-1, 1].map((side) => lamp('Wall torch', null, [...outOfFrame(entrance, side * gatehouse.passage.halfWidth, gatehouse.passage.length / 2), TORCH_HEIGHT], Math.atan2(-side * ay, -side * ax)));
    if (porch) return [-1, 1].map((side) => lamp('Wall torch', null, [...outOfFrame(entrance, side * 1.08, BACK_FACE), TORCH_HEIGHT], Math.atan2(out[1], out[0])));
    const along = direction(p, q);
    const middle: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    return [-1, 1].map((side) => lamp('Wall torch', null,
      [middle[0] + along[0] * side * 0.8 - inward[0] * (HALF_WALL + 0.02), middle[1] + along[1] * side * 0.8 - inward[1] * (HALF_WALL + 0.02), TORCH_HEIGHT],
      Math.atan2(-inward[1], -inward[0])));
  }

  /** A lantern either side of the front gate, on the stone that one comes up to: the towers of its gatehouse, or the buttresses on its porch's corners. */
  function gateLanterns(): Lamp[] {
    const entrance = entrancesOf(plan)[0];
    const { gatehouse, porch, out } = entrance;
    const straight = Math.atan2(out[1], out[0]);
    if (gatehouse) {
      const { aside, out: far, radius } = gatehouse.drums;
      return [-1, 1].map((side) => {
        const turned = straight + side * ON_DRUM;
        const [x, y] = outOfFrame(entrance, side * aside, far);
        return lamp('Lantern', null, [x + Math.cos(turned) * radius, y + Math.sin(turned) * radius, LANTERN_HEIGHT.gatehouse], turned);
      });
    }
    if (porch) return [-1, 1].map((side) => lamp('Lantern', null, [...outOfFrame(entrance, side * (porch.halfWidth + PORCH_BUTTRESS.aside), porch.depth + PORCH_BUTTRESS.out), LANTERN_HEIGHT.porch], straight));
    // On the wall itself they are instead of the torches.
    return [-1, 1].map((side) => lamp('Lantern', null, [...outOfFrame(entrance, side * 0.8, HALF_WALL), OVER_DOORS], straight));
  }

  /** A lantern beside the window that a heist's climber comes in by, where there is more wall. */
  function windowLantern(): Lamp[] {
    const window = windows.find(({ isOpen }) => isOpen === 'climb');
    if (!climbTo || !window) return [];
    const { from, to } = storeys.cells.get(climbTo.cell)!.sides[climbTo.side];
    const middle: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    const along = direction(from, to);
    const inwards = leftOf(along);
    // Higher up where a ledge goes from it, over whoever goes along that and out of the picture.
    const up = BY_WINDOW.up + (ledges.some(({ floor, ends }) => floor === climbTo.floor && ends.some(({ cell, side }) => cell === climbTo.cell && side === climbTo.side)) ? BY_WINDOW.overLedge : 0);
    const aside = distance(middle, climbTo.wall.to) > distance(middle, climbTo.wall.from) ? BY_WINDOW.aside : -BY_WINDOW.aside;
    return [lamp('Lantern', null, [middle[0] + along[0] * aside - inwards[0] * HALF_WALL, middle[1] + along[1] * aside - inwards[1] * HALF_WALL, window.foot + up - LANTERN.light], Math.atan2(-inwards[1], -inwards[0]))];
  }

  /** A lantern beside the vine nearest the front gate, for its leaves are lost in the dark otherwise. */
  function plantLantern(): Lamp[] {
    if (!plantWall) return [];
    const { from, to } = plantWall;
    const [along, middle]: [Point, Point] = [direction(from, to), [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]];
    // The open is on the left of the way along it.
    const out = leftOf(along);
    const [aside, far] = [Math.min(BY_VINE.aside, distance(from, to) / 2 - 0.25), HALF_WALL];
    return [lamp('Lantern', null, [middle[0] + along[0] * aside + out[0] * far, middle[1] + along[1] * aside + out[1] * far, BY_VINE.height], Math.atan2(out[1], out[0]))];
  }

  /** The lamps in the open. Where the lanterns leave too few for two torches at every other gate, each has one. */
  function outdoorLamps(): Lamp[] {
    if (!plan.gates.length) return windowLantern();
    const front = [...gateLanterns(), ...(entrancesOf(plan)[0].kind === 'plain' ? [] : gateTorches(0)), ...windowLantern(), ...plantLantern()];
    const others = plan.gates.slice(1).map((_, i) => gateTorches(i + 1));
    const each = front.length + 2 * others.length > MOST_LAMPS_OUTSIDE ? 1 : 2;
    return [...front, ...others.flatMap((torches) => torches.slice(0, each))];
  }

  /** What stands on the floor of a sunken hall, or is fixed to its walls, goes down with the floor. */
  const sunk = (one: Lamp, drop: number): Lamp => {
    const down = ([x, y, z]: Place): Place => [x, y, z - drop];
    return drop === 0 || one.kind === 'Chandelier' ? one : { ...one, at: down(one.at), light: down(one.light) };
  };

  const lamps = [...plan.rooms.flatMap((room) => withWaysLit(room, lampsOf(room).slice(0, MOST_LAMPS)).map((one) => sunk(one, storeys.dropOf(room)))), ...outdoorLamps()];
  // A room that a spiral stair's opening looks into, and that has no lamp, has a torch on the wall across from the opening,
  // which is what is seen through it (#213).
  for (const { floor, beyond: { room, cell: id, side: through } } of peeps) {
    if (lamps.some((lamp) => lamp.room === room)) continue;
    const cell = storeys.cells.get(id)!;
    const facing = inwardOf(cell.sides[through]);
    const [across] = plainWalls(floor, cell).filter((side) => side !== cell.sides[through]).sort((a, b) => dot(inwardOf(a), facing) - dot(inwardOf(b), facing));
    // Else on a wall of the room's nearest other cell that has one, turned most towards the opening.
    const [x, y] = cell.centre;
    const near = (other: PlanCell) => Math.hypot(other.centre[0] - x, other.centre[1] - y);
    const others = (plan.rooms.find(({ id: own }) => own === room)?.cells ?? []).map((other) => storeys.cells.get(other)!).filter((other) => other !== cell).sort((a, b) => near(a) - near(b));
    const elsewhere = others.map((other) => plainWalls(floor, other).sort((a, b) => toward(b, cell.centre) - toward(a, cell.centre))[0]).find(Boolean);
    const wall = across ?? elsewhere;
    if (wall) lamps.push(onWall('Wall torch', room, wall, (floor - 1) * FLOOR + TORCH_HEIGHT));
    // Else, where it has no wall to spare, a lamp hung over its middle.
    else {
      const own = plan.rooms.find(({ id: one }) => one === room)!;
      const ceiling = ceilingOver(own, floor, id) ?? (floor - 1) * FLOOR + (hasVault(own) ? VAULT_TOP - 0.13 : TIMBER_CEILING);
      lamps.push(lamp('Chandelier', room, [...cell.centre, ceiling], chance(`chandelier ${room} ${id}`) * Math.PI, 0));
    }
  }
  return lamps;

  /** How much a wall faces a point: its inward way, against the way from the wall to the point. */
  function toward(side: Side, [px, py]: Point): number {
    const [nx, ny] = inwardOf(side);
    const [mx, my] = [(side.from[0] + side.to[0]) / 2, (side.from[1] + side.to[1]) / 2];
    return (nx * (px - mx) + ny * (py - my)) / (Math.hypot(px - mx, py - my) || 1);
  }
}

const dot = ([ax, ay]: Point, [bx, by]: Point) => ax * bx + ay * by;
