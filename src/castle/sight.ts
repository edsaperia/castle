// Which rooms can be seen from where the player stands. It looks out through the ways between cells, as seen in plan,
// however the player's head is turned, so that turning never waits for a room to appear.
import { frameOf } from './halfWall';
import { FLOOR, wayThrough } from './measures';
import { isBuilt, isIndoors, type Storeys } from './storeys';
import type { Point } from '../grid/grid';

export interface Sight {
  /** The rooms with ceilings that may be seen into, by id. */
  rooms: ReadonlySet<string>;
  /** Whether any of the outside may be seen. */
  outside: boolean;
  /** Which ways it is seen, each from a direction round to another, anticlockwise in plan; null where it is all round. */
  waysOut: readonly (readonly [Point, Point])[] | null;
}

/** Looking up or down further than this, a wide view takes in what is behind. */
const STEEP = 0.6;
/** Some to spare at the edges of the view, for the step the player may take before looking again. */
const SPARE = 0.15;

/** Whether any of the outside is in front of an eye that faces `yaw` (as the player's), and sees `half` as far to each side. */
export function looksOut({ outside, waysOut }: Sight, { yaw, pitch }: { yaw: number; pitch: number }, half: number): boolean {
  if (!outside) return false;
  if (!waysOut || Math.abs(pitch) > STEEP) return true;
  const facing = yaw + Math.PI / 2;
  // How far round from straight ahead a direction is, from -π to π.
  const turned = ([x, y]: Point) => {
    const angle = Math.atan2(y, x) - facing;
    return Math.atan2(Math.sin(angle), Math.cos(angle));
  };
  const reach = half + SPARE;
  return waysOut.some(([right, left]) => {
    const [from, to] = [turned(right), turned(left)];
    // One that goes past straight behind has its left end counted from the other side.
    return from <= to ? from <= reach && to >= -reach : from <= reach || to >= -reach;
  });
}

/** A way from a room into the open. */
export interface OuterDoor {
  room: string;
  floor: number;
  cell: string;
  /** Its edge, with the room on the left of the way from `from` to `to`. */
  from: Point;
  to: Point;
  width: number;
  /** The heights of its foot and of its arch's springing and point, over the plan's ground. */
  foot: number;
  springing: number;
  top: number;
}

interface Way { from: Point; to: Point; room: string | null; cell: string }

/** From this far off, a door in the open is shown dark, not looked into. */
const LOOK_IN = 18;
/** Closer to a way than this, one looks from its other side too. */
const ON_THE_WAY = 0.35;
/** Enough for any castle; it only guards against a plan that goes round for ever. */
const MOST_STEPS = 6000;

const cross = (a: Point, b: Point) => a[0] * b[1] - a[1] * b[0];

/** The part of an edge, from a to b as seen from (0, 0), that is in the wedge between two directions; null if none is, or if its back is turned. */
function clip(a: Point, b: Point, right: Point | null, left: Point | null): [Point, Point] | null {
  if (cross(a, b) <= 1e-9) return null;
  const cut = (one: Point, other: Point, inOne: number, inOther: number): Point => {
    const k = inOne / (inOne - inOther);
    return [one[0] + (other[0] - one[0]) * k, one[1] + (other[1] - one[1]) * k];
  };
  for (const inside of [right && ((p: Point) => cross(right, p)), left && ((p: Point) => cross(p, left))]) {
    if (!inside) continue;
    const [s, t] = [inside(a), inside(b)];
    if (s <= 0 && t <= 0) return null;
    if (s < 0) a = cut(a, b, s, t);
    else if (t < 0) b = cut(b, a, t, s);
  }
  return cross(a, b) > 1e-9 ? [a, b] : null;
}

export class Sightlines {
  readonly doors: readonly OuterDoor[];
  /** The ways out of each cell of each room, on all of the room's floors. */
  private readonly ways = new Map<string, Way[]>();

  constructor(private readonly storeys: Storeys) {
    const doors: OuterDoor[] = [];
    for (const room of storeys.plan.rooms) {
      if (room.openToSky) continue;
      for (const id of room.cells) {
        const ways: Way[] = [];
        for (let floor = room.floor; floor <= storeys.topFloorOf(room, id); floor++) {
          for (const side of storeys.cells.get(id)!.sides) {
            const stand = storeys.standing(floor, id, side);
            const there = storeys.at(floor, side.beyond);
            if (stand.kind === 'clear') {
              if (floor === room.floor) ways.push({ from: side.from, to: side.to, room: room.id, cell: side.beyond! });
            } else if (stand.kind === 'wall' && stand.opening) {
              const isOut = !isBuilt(there);
              ways.push({ from: side.from, to: side.to, room: isIndoors(there) ? there.id : null, cell: side.beyond! });
              if (isOut) {
                const { width, springing, top } = wayThrough(stand.opening, side.length);
                const foot = (floor - 1) * FLOOR;
                doors.push({ room: room.id, floor, cell: id, from: side.from, to: side.to, width, foot, springing: foot + springing, top: foot + top });
              }
            }
          }
        }
        this.ways.set(`${room.id} ${id}`, ways);
      }
    }
    this.doors = doors;
  }

  /** From an eye at a place in plan, with its feet at a height. */
  from(x: number, y: number, feet: number): Sight {
    const { storeys } = this;
    const rooms = new Set<string>();
    let outside = false;
    let isAllRound = false;
    const waysOut: [Point, Point][] = [];
    let steps = 0;
    const behind = new Set<string>();
    const floor = Math.floor(feet / FLOOR + 0.2) + 1;
    const cell = storeys.cellAt(x, y);
    const here = storeys.at(floor, cell);

    /** Everything seen from the eye within a wedge, going on from a cell. */
    const look = (room: string, id: string, right: Point | null, left: Point | null) => {
      const key = `${room} ${id}`;
      rooms.add(room);
      // A cell that is not convex can seem to lead back to one already looked through.
      if (behind.has(key) || ++steps > MOST_STEPS) return;
      behind.add(key);
      for (const way of this.ways.get(key)!) {
        const seen = clip([way.from[0] - x, way.from[1] - y], [way.to[0] - x, way.to[1] - y], right, left);
        if (!seen) continue;
        const [a, b] = seen;
        if (way.room === null) {
          outside = true;
          waysOut.push([a, b]);
        } else look(way.room, way.cell, a, b);
      }
      behind.delete(key);
    };
    const lookFrom = (room: string, id: string) => {
      look(room, id, null, null);
      for (const { from, to, room: next, cell: beyond } of this.ways.get(`${room} ${id}`)!) {
        const { length } = frameOf(from, to, 0);
        if (cross([(to[0] - from[0]) / length, (to[1] - from[1]) / length], [x - from[0], y - from[1]]) > ON_THE_WAY) continue;
        if (next === null) outside = isAllRound = true;
        else look(next, beyond, null, null);
      }
    };

    if (isIndoors(here)) lookFrom(here.id, cell!);
    else outside = isAllRound = true;
    if (outside) {
      for (const { room, cell: id, from, to } of this.doors) {
        const [a, b]: Point[] = [[to[0] - x, to[1] - y], [from[0] - x, from[1] - y]];
        // Seen only from its outer side, or from on its threshold.
        if (Math.hypot(...a) < 1.2) lookFrom(room, id);
        else if (cross(a, b) > 1e-9 && Math.hypot(...a) < LOOK_IN) look(room, id, a, b);
      }
    }
    return { rooms, outside, waysOut: isAllRound ? null : waysOut };
  }
}
