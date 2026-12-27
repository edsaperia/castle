// The castle's chapel, as plain data: which room it is, which way is east in it, and where its furniture stands. The
// chapel is the longest tall destination room; its east end is the end of its long way farthest from its doors, where
// the altar stands against the wall. Pews face it in rows either side of a clear way down each cell's middle; the
// pulpit, the lectern, the font and a tomb take places off every route and clear of every door.
import { walksOf } from './askedRooms';
import { direction, leftOf } from '../architecture/plan';
import type { FloorPlan, Room } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import type { RoomLamp } from './daylight';
import { overlaps, strip, type Footprint } from './footprint';
import type { Lamp } from './lamps';
import type { Furnishing, Furnishings, Model } from './furnish';
import { FLOOR, HALF_WALL, wayThrough } from './measures';
import type { Side, Storeys } from './storeys';

/** The sizes of the pieces, in units, as the props make them (src/props/church.ts). */
export const PIECES = {
  Altar: { width: 1.1, depth: 0.45, height: 0.5 },
  Pew: { width: 0.46, depth: 0.375, height: 0.5 },
  // With its steps beside it.
  Pulpit: { width: 1.0, depth: 0.6, height: 1.8 },
  Font: { width: 0.5, depth: 0.5, height: 0.75 },
  Tomb: { width: 1.1, depth: 0.5, height: 0.48 },
  Lectern: { width: 0.31, depth: 0.25, height: 0.65 },
} as const;
export type ChurchKind = keyof typeof PIECES;

/** Half the clear way down a cell's middle, between the pews either side. */
export const AISLE = 0.18;
/** A window's sill stands out from its wall: what is against a wall with one stands this much off it. */
const CLEAR_OF_SILL = 0.04;
/** The floor is clear this far in from the middle of a doorway's wall. */
const BEFORE_DOORS = 0.45;
/** The pulpit's sounding board would be up in the vault of a lower room. */
const PULPIT_FLOORS = 2;
/** How close a piece may come to a corner of the plan, where a pillar may stand. */
const CLEAR_OF_PILLARS = 0.3;

export interface Chapel {
  room: string;
  /** The way east, in plan: from the doors to the altar. */
  east: Point;
  /** The altar's place on the floor, at the middle of its front. */
  altar: Point;
}

export interface Chapels extends Furnishings { chapels: Chapel[]; candles: RoomLamp[] }

/** The rooms that could be a chapel, best first: destination rooms two storeys high and six cells; or two storeys and four cells; or one storey and six. */
const TIERS: ((room: Room) => boolean)[] = [
  ({ floorsHigh, cells }) => floorsHigh >= 2 && cells.length >= 6,
  ({ floorsHigh, cells }) => floorsHigh >= 2 && cells.length >= 4,
  ({ cells }) => cells.length >= 6,
];

/**
 * How long a room is along the plan's way it is longest along, and that way. Where most of its cells are tilted squares,
 * which meet each other along the diagonals, only the diagonals are tried, for its rows to run with its cells.
 */
function longWay(storeys: Storeys, room: Room): { way: Point; length: number } {
  const centres = room.cells.map((id) => storeys.cells.get(id)!.centre);
  const squares = room.cells.filter((id) => storeys.cells.get(id)!.cell.shape === 'tiltedSquare').length;
  return (squares * 2 >= room.cells.length ? [1, 3] : [0, 1, 2, 3]).map((k) => {
    const way: Point = [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)];
    const along = centres.map(([x, y]) => x * way[0] + y * way[1]);
    return { way, length: Math.max(...along) - Math.min(...along) };
  }).reduce((best, one) => (one.length > best.length + 1e-6 ? one : best));
}

/** The rooms that could be chapels, best first: by their kind, then the longest. A castle with many destination rooms has two chapels, any other one. */
export function chapelRooms(plan: FloorPlan, storeys: Storeys): { candidates: Room[]; wanted: number } {
  // One that a heist's plan asked for is the chapel, whatever its size. No room asked for something else is.
  const asked = plan.rooms.filter(({ purpose }) => purpose === 'chapel');
  if (asked.length > 0 && plan.critical) return { candidates: asked, wanted: asked.length };
  const destinations = plan.rooms.filter(({ kind, purpose }) => kind === 'destinationRoom' && !purpose);
  const tierOf = (room: Room) => TIERS.findIndex((isFit) => isFit(room));
  const candidates = destinations.filter((room) => tierOf(room) >= 0)
    .sort((a, b) => tierOf(a) - tierOf(b) || longWay(storeys, b).length - longWay(storeys, a).length || a.id.localeCompare(b.id));
  // The one laid out as a chapel comes first.
  return { candidates: [...asked, ...candidates], wanted: asked.length + destinations.length >= 10 ? 2 : 1 };
}

export interface ChapelOptions {
  plan: FloorPlan;
  storeys: Storeys;
  chance(name: string): number;
  hasWindow(floor: number, cell: string, side: number): boolean;
  /** What the door leaves of a room take up, standing open. */
  leavesIn(room: string): readonly Footprint[];
  /** The castle's lamps: nothing stands against a wall with a fireplace in it. */
  lamps: readonly Lamp[];
  /** Rooms already given to something else, such as a kitchen. */
  taken?: ReadonlySet<string>;
}

/** Lays out each chapel. */
export function layOutChapels({ plan, storeys, chance, hasWindow, leavesIn, lamps, taken: given = new Set() }: ChapelOptions): Chapels {
  const models: Model[] = [];
  const keys = new Map<string, number>();
  const pieces: Furnishing[] = [];
  const candles: RoomLamp[] = [];
  const chapels: Chapel[] = [];
  const onRoute = new Set(walksOf(plan).flatMap((route) => route.map(({ floor, cell }) => `${floor} ${cell}`)));
  const waysAt = new Set(plan.openings.filter(({ kind }) => kind !== 'open').flatMap(({ floor, between }) => between.map((cell) => `${floor} ${cell}`)));
  for (const { floor, cell } of plan.gates) waysAt.add(`${floor} ${cell}`);
  for (const { floor, between } of storeys.grilles) for (const cell of between) waysAt.add(`${floor} ${cell}`);

  const add = (kind: ChurchKind, version: number, room: Room, [x, y]: Point, facing: number, isFree: boolean) => {
    const { width, depth, height } = PIECES[kind];
    const model: Model = { kind, width, length: height, version };
    const key = `${kind} ${version}`;
    if (!keys.has(key)) keys.set(key, models.push(model) - 1);
    pieces.push({ model: keys.get(key)!, room: room.id, at: [x, y, (room.floor - 1) * FLOOR], facing, block: { width, from: isFree ? -depth / 2 : 0, to: isFree ? depth / 2 : depth, height } });
  };

  const { candidates, wanted } = chapelRooms(plan, storeys);
  for (const room of candidates) {
    if (chapels.length >= wanted) break;
    if (given.has(room.id)) continue;
    const own = new Set(room.cells);
    const free = (id: string) => !onRoute.has(`${room.floor} ${id}`) && !waysAt.has(`${room.floor} ${id}`);
    const leaves = leavesIn(room.id);
    const { way } = longWay(storeys, room);
    // East is the end of the long way away from the doors.
    const doors = plan.openings.filter(({ floor, kind, between }) => floor === room.floor && kind !== 'open' && between.some((id) => own.has(id)))
      .map(({ edge: [p, q] }) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as const);
    const alongOf = ([x, y]: readonly [number, number]) => x * way[0] + y * way[1];
    const centres = room.cells.map((id) => alongOf(storeys.cells.get(id)!.centre));
    const middle = (Math.max(...centres) + Math.min(...centres)) / 2;
    const doorsAlong = doors.length ? doors.reduce((sum, door) => sum + alongOf(door), 0) / doors.length : middle;
    const east: Point = doorsAlong > middle ? [-way[0], -way[1]] : way;
    const eastOf = ([x, y]: readonly [number, number]) => x * east[0] + y * east[1];

    // The room's plain walls, by cell: no way through them.
    const walls = room.cells.flatMap((id) => storeys.cells.get(id)!.sides.flatMap((side, i) => {
      const stand = storeys.standing(room.floor, id, side);
      if (stand.kind !== 'wall' || stand.opening || side.length < 0.99) return [];
      const middle: Point = [(side.from[0] + side.to[0]) / 2, (side.from[1] + side.to[1]) / 2];
      if (lamps.some(({ kind, room: lit, at }) => kind === 'Fireplace' && lit === room.id && Math.hypot(at[0] - middle[0], at[1] - middle[1]) < 1)) return [];
      const inward = leftOf(direction(side.from, side.to));
      return [{ id, i, side, inward, middle: [(side.from[0] + side.to[0]) / 2, (side.from[1] + side.to[1]) / 2] as Point, window: hasWindow(room.floor, id, i) }];
    }));
    const corners = room.cells.flatMap((id) => storeys.cells.get(id)!.sides.map(({ from }) => from));
    const edges: Side[] = room.cells.flatMap((id) => storeys.cells.get(id)!.sides.filter((side) => storeys.standing(room.floor, id, side).kind !== 'clear'));
    // The plan's open ways between its cells are kept clear: from a little into one cell to a little into the other.
    const ways = plan.openings.filter(({ floor, kind, between }) => floor === room.floor && kind === 'open' && between.every((id) => own.has(id)))
      .map(({ edge: [p, q] }) => {
        const [nx, ny] = leftOf(direction(p, q));
        const [mx, my] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        const reach = 0.24 + 0.125 + 0.05;
        return strip([mx - nx * reach, my - ny * reach], [mx + nx * reach, my + ny * reach], 0.125 + 0.05);
      });
    // And so is the floor before each of its doorways, as wide as the way through.
    for (const { floor, kind, between, edge: [p, q] } of plan.openings) {
      const inside = between.find((id) => own.has(id));
      if (floor !== room.floor || kind === 'open' || !inside || between.every((id) => own.has(id))) continue;
      const [mx, my] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const [cx, cy] = storeys.cells.get(inside)!.centre;
      const [nx, ny] = leftOf(direction(p, q));
      const to = (cx - mx) * nx + (cy - my) * ny > 0 ? BEFORE_DOORS : -BEFORE_DOORS;
      ways.push(strip([mx, my], [mx + nx * to, my + ny * to], wayThrough(kind, Math.hypot(q[0] - p[0], q[1] - p[1])).width / 2));
    }
    const taken: { at: Point; radius: number }[] = [];
    /** Whether a piece fits: in the room, clear of its walls, of the pillars at its corners, and of what is already there. */
    const fits = (at: Point, facing: number, { width, depth }: { width: number; depth: number }, isFree: boolean) => {
      const [c, s] = [Math.cos(facing), Math.sin(facing)];
      const [from, to] = isFree ? [-depth / 2, depth / 2] : [0, depth];
      const points: Point[] = [];
      for (const k of [from, (from + to) / 2, to]) for (const w of [-width / 2, 0, width / 2]) points.push([at[0] + c * k - s * w, at[1] + s * k + c * w]);
      const reach = Math.hypot(width / 2, (to - from) / 2);
      const centre: Point = [at[0] + c * (from + to) / 2, at[1] + s * (from + to) / 2];
      return points.every((p) => own.has(storeys.cellAt(...p) ?? ''))
        && points.every((p) => (isFree ? edges : []).every((side) => distanceToSide(p, side) > HALF_WALL + 0.05))
        && points.every((p) => corners.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > CLEAR_OF_PILLARS || !isFree && Math.hypot(p[0] - q[0], p[1] - q[1]) > HALF_WALL + 0.12))
        && taken.every(({ at: q, radius }) => Math.hypot(centre[0] - q[0], centre[1] - q[1]) > radius + reach)
        && leaves.every((leaf) => !overlaps(leaf, { at: centre, run: [-s, c], long: width / 2 + 0.05, wide: (to - from) / 2 + 0.05 }))
        && ways.every((way) => !overlaps(way, { at: centre, run: [-s, c], long: width / 2, wide: (to - from) / 2 }));
    };
    const place = (kind: ChurchKind, version: number, at: Point, facing: number, isFree: boolean) => {
      add(kind, version, room, at, facing, isFree);
      const { width, depth } = PIECES[kind];
      const [c, s] = [Math.cos(facing), Math.sin(facing)];
      const k = isFree ? 0 : depth / 2;
      taken.push({ at: [at[0] + c * k, at[1] + s * k], radius: Math.hypot(width / 2, depth / 2) });
    };
    /** A place against a wall for a piece, facing into the room: walls that face `facing` best first. */
    const againstWall = (kind: ChurchKind, wanted: (wall: (typeof walls)[number]) => number) => {
      const size = PIECES[kind];
      for (const wall of [...walls].filter((one) => free(one.id) || kind === 'Altar').sort((a, b) => wanted(b) - wanted(a))) {
        if (wanted(wall) <= 0) break;
        const off = HALF_WALL + (wall.window ? CLEAR_OF_SILL : 0);
        const at: Point = [wall.middle[0] + wall.inward[0] * off, wall.middle[1] + wall.inward[1] * off];
        const facing = Math.atan2(wall.inward[1], wall.inward[0]);
        if (wall.side.length >= size.width + 0.2 && fits(at, facing, size, false)) return { at, facing, wall };
      }
      return undefined;
    };

    /** In an apse, an octagon by itself at the east end, the altar stands free, a little behind its middle. */
    function inApse(): { at: Point; facing: number } | undefined {
      const [last, next] = room.cells.map((id) => storeys.cells.get(id)!).sort((a, b) => eastOf(b.centre) - eastOf(a.centre));
      if (room.purpose !== 'chapel' || last.cell.shape !== 'octagon' || !next || eastOf(last.centre) - eastOf(next.centre) < 0.5) return undefined;
      const facing = Math.atan2(-east[1], -east[0]);
      const behind = [0.4, 0.3, 0.2].map((by): Point => [last.centre[0] + east[0] * by, last.centre[1] + east[1] * by]).find((at) => fits(at, facing, PIECES.Altar, false));
      return behind && { at: behind, facing };
    }

    // The altar in the apse, or against the east wall, best where no window is.
    const altarAt = inApse() ?? againstWall('Altar', (wall) => {
      const westward = -(wall.inward[0] * east[0] + wall.inward[1] * east[1]);
      return westward > 0.5 ? 10 + eastOf(wall.middle) + westward - (wall.window ? 0.3 : 0) : 0;
    });
    if (!altarAt) continue;
    place('Altar', Math.floor(chance(`altar ${room.id}`) * 4), altarAt.at, altarAt.facing, false);
    const [ax, ay] = altarAt.at;
    const altarTop = (room.floor - 1) * FLOOR + PIECES.Altar.height + 0.25;
    for (const side of [-1, 1]) candles.push({ room: room.id, light: [ax - east[0] * 0.25 + east[1] * side * 0.35, ay - east[1] * 0.25 - east[0] * side * 0.35, altarTop], strength: 0.5, reach: 4 });
    chapels.push({ room: room.id, east, altar: [ax, ay] });

    // The pulpit against a side wall in the east half, and a tomb against one in the west half.
    const sideways = (wall: (typeof walls)[number]) => Math.abs(wall.inward[0] * east[1] - wall.inward[1] * east[0]);
    const pulpitAt = room.floorsHigh < PULPIT_FLOORS ? undefined : againstWall('Pulpit', (wall) => (sideways(wall) > 0.6 && eastOf(wall.middle) < eastOf([ax, ay]) - 0.3 ? sideways(wall) + eastOf(wall.middle) * 0.01 - (wall.window ? 0.3 : 0) : 0));
    if (pulpitAt) place('Pulpit', 0, pulpitAt.at, pulpitAt.facing, false);
    const tombAt = againstWall('Tomb', (wall) => (sideways(wall) > 0.6 && eastOf(wall.middle) < eastOf([ax, ay]) - 0.3 ? sideways(wall) - eastOf(wall.middle) * 0.01 - (wall.window ? 0.3 : 0) : 0));
    if (tombAt) place('Tomb', 0, tombAt.at, tombAt.facing, false);

    // The lectern before the altar, to one side, facing west; the font in the westmost free cell.
    const west = Math.atan2(-east[1], -east[0]);
    for (const side of [1, -1]) {
      const at: Point = [ax - east[0] * 1.1 + east[1] * side * 0.55, ay - east[1] * 1.1 - east[0] * side * 0.55];
      if (free(storeys.cellAt(...at) ?? '') && fits(at, west, PIECES.Lectern, true)) {
        place('Lectern', 0, at, west, true);
        break;
      }
    }
    const byWest = room.cells.filter(free).sort((a, b) => eastOf(storeys.cells.get(a)!.centre) - eastOf(storeys.cells.get(b)!.centre));
    for (const id of byWest) {
      const at = storeys.cells.get(id)!.centre;
      if (eastOf(at) < eastOf([ax, ay]) - 1.5 && fits(at, west, PIECES.Font, true)) {
        place('Font', 0, at, west, true);
        break;
      }
    }

    // Pews in the free cells west of the altar, two rows to a cell, either side of the way down its middle.
    const pew = PIECES.Pew;
    const facing = Math.atan2(east[1], east[0]);
    // A cell a route goes through is only for pews if the route goes straight along the way down its middle.
    const alongAisle = (id: string) => !waysAt.has(`${room.floor} ${id}`) && walksOf(plan).every((route) => route.every((spot, i) => {
      if (spot.floor !== room.floor || spot.cell !== id) return true;
      return [route[i - 1], route[i + 1]].every((next) => {
        if (!next || next.floor !== room.floor || !own.has(next.cell)) return false;
        const [p, q] = [storeys.cells.get(id)!.centre, storeys.cells.get(next.cell)!.centre];
        return Math.abs(eastOf([q[0] - p[0], q[1] - p[1]])) > 0.99 * Math.hypot(q[0] - p[0], q[1] - p[1]);
      });
    }));
    for (const id of room.cells.filter(alongAisle)) {
      const [cx, cy] = storeys.cells.get(id)!.centre;
      if (eastOf([cx, cy]) > eastOf([ax, ay]) - 0.9) continue;
      for (const row of [-0.22, 0.22]) {
        for (const side of [-1, 1]) {
          const across = side * (AISLE + pew.width / 2);
          const at: Point = [cx + east[0] * row - east[1] * across, cy + east[1] * row + east[0] * across];
          if (fits(at, facing, pew, true)) place('Pew', 0, at, facing, true);
        }
      }
    }
  }
  return { models, pieces, candles, chapels };
}

/** How far a place is from a side, as a line between its ends. */
function distanceToSide([x, y]: Point, { from, to }: Side): number {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const t = Math.max(0, Math.min(1, ((x - from[0]) * dx + (y - from[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - from[0] - dx * t, y - from[1] - dy * t);
}
