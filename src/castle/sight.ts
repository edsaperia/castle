// Which rooms can be seen from where the player stands. It looks out through the ways between cells, whichever way the
// player's head is turned, so that turning never waits for a room to appear. What of the outside is seen is for `outlook.ts`.
import { frameOf } from './halfWall';
import { FLOOR, wayThrough } from './measures';
import { EYE_HEIGHT } from '../player/measures';
import type { View } from '../player/walk';
import type { CastleWindow, Peep } from './dressCastle';
import { springingOf } from './openWindow';
import { isBuilt, isIndoors, type Storeys } from './storeys';
import type { Point } from '../grid/grid';
import { metres } from '../scale';
import { ExtentMaker, type Extent } from './extents';
import { KERB, wellsOf } from './lightWells';
import { distanceTo, LOOK_AGAIN, Outlook, type Facing, type WayOut } from './outlook';

export interface Sight {
  /** The rooms with ceilings that may be seen into, by id. */
  rooms: ReadonlySet<string>;
  /** Whether any of the outside may be seen. */
  outside: boolean;
  /** Which ways it is seen, each from a direction round to another, anticlockwise in plan; null where it is all round. */
  waysOut: readonly (readonly [Point, Point])[] | null;
  /** Whether any of a ball in a room, given by its middle in plan, its height and its radius, may be seen through the ways to that room. */
  seesInRoom(room: string, x: number, y: number, z: number, radius: number): boolean;
}

/** What is seen of a room through one way into it: a direction, how far to each side of it, and between which slopes. */
interface Glimpse { middle: number; half: number; low: number; high: number }

const TURN = 2 * Math.PI;

function glimpseThrough(right: Point, left: Point, low: number, high: number): Glimpse {
  // A little to each side as well, for the step the player may take before looking again.
  const [asideRight, asideLeft] = [right, left].map((end) => Math.atan(LOOK_AGAIN / Math.max(1e-3, Math.hypot(...end))));
  const from = Math.atan2(right[1], right[0]) - asideRight;
  const across = (Math.atan2(left[1], left[0]) + asideLeft - from + 2 * TURN) % TURN;
  return { middle: from + across / 2, half: across / 2, low, high };
}

/** Looking up or down further than this, a wide view takes in what is behind. */
const STEEP = 0.6;
/** Some to spare at the edges of the view, for the step the player may take before looking again. */
const SPARE = 0.15;

/** The part of all round that is in front of an eye that faces `yaw` (as the player's), and sees `half` as far to each side; or null for all of it. */
export const facingOf = ({ yaw, pitch }: { yaw: number; pitch: number }, half: number): Facing | null =>
  (Math.abs(pitch) > STEEP ? null : { middle: yaw + Math.PI / 2, half: half + SPARE });

/** Whether any of the outside is in front of an eye that faces `yaw` (as the player's), and sees `half` as far to each side. */
export function looksOut({ outside, waysOut }: Pick<Sight, 'outside' | 'waysOut'>, { yaw, pitch }: { yaw: number; pitch: number }, half: number): boolean {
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

/** `foot` and `top` are the heights it is open between. */
interface Way { from: Point; to: Point; foot: number; top: number; room: string | null; cell: string; /** A door is shut in it for now, and there is nothing to see through. */ isShut?: boolean }

/** A doorway with a door shut in it: the middle of its foot, in plan and its height. */
export interface ShutToSight { readonly at: readonly [x: number, y: number, z: number] }

/** A light well: its middle, how far its corners are from there, and the height of its shaft's lower edge. */
interface SeenWell { room: string; cell: string; at: Point; reach: number; foot: number; extent: Extent; /** Its right and left end, as seen from a place beside it. */ sides(x: number, y: number): [Point, Point] }

/** From this far off, a door in the open is shown dark, not looked into. */
const LOOK_IN = 18;
/** Lamps and tables this near may be drawn in full. */
const CLOSE = 6;
/** Closer to a way than this, one looks from its other side too. */
const ON_THE_WAY = 0.35;
/** Enough for any castle; it only guards against a plan that goes round for ever. */
const MOST_STEPS = 6000;

/** Ways are taken to be this much larger, and nearer, than they are: for the step the player may take before looking again. */
const SLACK = 0.12;

/** The slopes between which one sees through the height of a way, somewhere on the part of it between two places. */
function slopesOf(a: Point, b: Point, foot: number, top: number): [number, number] {
  const near = Math.max(1e-3, distanceTo(a, b) - SLACK);
  const far = Math.max(Math.hypot(...a), Math.hypot(...b)) + SLACK;
  return [foot / (foot < 0 ? near : far), top / (top > 0 ? near : far)];
}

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

/** What can be seen from where in a dressed castle, as the game sees it: through its open windows, its clear ones and its stairs' openings. */
export const sightlinesOf = ({ storeys, windows, peeps }: { storeys: Storeys; windows: readonly CastleWindow[]; peeps: readonly Peep[] }) =>
  new Sightlines(storeys, windows.filter(({ isOpen, isClear }) => isOpen || isClear), peeps);

export class Sightlines {
  readonly doors: readonly OuterDoor[];
  /** Where each of `doors` is. */
  readonly doorsAt: readonly Extent[];
  /** The ways out of each cell of each room, on all of the room's floors. */
  private readonly ways = new Map<string, Way[]>();
  /** The ways that a door is shut in now, and what was last said to be. */
  private shutNow: readonly Way[] = [];
  private shutFor: readonly ShutToSight[] = [];
  /** What of the outside is in sight from where it was last looked from. */
  readonly outlook: Outlook;

  /** The light wells, by `room cell` of the rooms under them. */
  private readonly wells: ReadonlyMap<string, SeenWell>;

  /** `open` are its windows with no glass: one sees out and in by them. */
  constructor(private readonly storeys: Storeys, open: readonly CastleWindow[] = [], peeps: readonly Peep[] = []) {
    this.wells = new Map(wellsOf(storeys).map(({ well: { room, cell, at, half }, foot }) => {
      const reach = half * Math.SQRT2;
      const maker = new ExtentMaker();
      maker.add(at[0] - reach, at[0] + reach, at[1] - reach, at[1] + reach, 0, KERB.high);
      return [`${room} ${cell}`, {
        room, cell, at, reach, foot, extent: maker.finish(),
        // As wide as it is across its corners, square on to the eye.
        sides(x, y) {
          const [dx, dy] = [at[0] - x, at[1] - y];
          const size = Math.hypot(dx, dy);
          const [ox, oy] = [(-dy / size) * reach, (dx / size) * reach];
          return [[dx - ox, dy - oy], [dx + ox, dy + oy]];
        },
      }];
    }));
    this.outlook = new Outlook(storeys);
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
              if (floor === room.floor) ways.push({ from: side.from, to: side.to, foot: (floor - 1) * FLOOR - storeys.dropOf(room), top: storeys.topFloorOf(room, id) * FLOOR, room: room.id, cell: side.beyond! });
            } else if (stand.kind === 'wall' && stand.opening) {
              // The secret passage is drawn with what is outside.
              const isOut = !isBuilt(there) || storeys.isWayUnder(floor, id, side);
              const { width, springing, top } = wayThrough(stand.opening, side.length);
              const foot = (floor - 1) * FLOOR;
              ways.push({ from: side.from, to: side.to, foot, top: foot + top, room: isIndoors(there) ? there.id : null, cell: side.beyond! });
              if (isOut) {
                doors.push({ room: room.id, floor, cell: id, from: side.from, to: side.to, width, foot, springing: foot + springing, top: foot + top });
              }
            }
          }
        }
        this.ways.set(`${room.id} ${id}`, ways);
      }
    }
    // A spiral stair's openings into the room beside it are seen through both ways.
    for (const { room, cell, side, foot, top, beyond } of peeps) {
      const { from, to } = storeys.cells.get(cell)!.sides[side];
      this.ways.get(`${room} ${cell}`)?.push({ from, to, foot, top, room: beyond.room, cell: beyond.cell });
      this.ways.get(`${beyond.room} ${beyond.cell}`)?.push({ from: to, to: from, foot, top, room, cell });
    }
    for (const { room, cell, side, floor, width, foot, top } of open) {
      const { from, to, beyond } = storeys.cells.get(cell)!.sides[side];
      this.ways.get(`${room} ${cell}`)!.push({ from, to, foot, top, room: null, cell: beyond! });
      doors.push({ room, floor, cell, from, to, width, foot, springing: springingOf({ width, top }), top });
    }
    this.doors = doors;
    this.doorsAt = doors.map(({ from: [x, y], to: [u, v], foot, top }) => {
      const maker = new ExtentMaker();
      maker.add(Math.min(x, u), Math.max(x, u), Math.min(y, v), Math.max(y, v), foot, top);
      return maker.finish();
    });
  }

  /** Says which doorways have a door shut in them now: nothing is seen through those, nor drawn that is only seen so. Whether that is news. */
  shut(doors: readonly ShutToSight[]): boolean {
    if (doors.length === this.shutFor.length && doors.every((door, i) => door === this.shutFor[i])) return false;
    this.shutFor = [...doors];
    for (const way of this.shutNow) way.isShut = false;
    const all = doors.length ? [...this.ways.values()].flat() : [];
    this.shutNow = doors.flatMap(({ at: [x, y, z] }) => all.filter(({ from, to, foot }) => Math.abs((from[0] + to[0]) / 2 - x) < 0.01 && Math.abs((from[1] + to[1]) / 2 - y) < 0.01 && Math.abs(foot - z) < 0.01));
    for (const way of this.shutNow) way.isShut = true;
    return true;
  }

  /** From an eye at a place in plan, with its feet at a height, and itself at another. `outlook` then says what is seen outside, all round or only one way. */
  from(x: number, y: number, feet: number, eye = feet + EYE_HEIGHT, facing: Facing | null = null): Sight {
    const { storeys } = this;
    const rooms = new Set<string>();
    /** How each room is seen: through some ways, or all round. */
    const glimpses = new Map<string, Glimpse[] | null>();
    let outside = false;
    let isAllRound = false;
    const waysOut: [Point, Point][] = [];
    const views: WayOut[] = [];
    let steps = 0;
    const behind = new Set<string>();
    const cell = storeys.cellAt(x, y);
    const here = storeys.at(storeys.floorAt(feet, cell), cell);

    /** Everything seen from the eye within a wedge and between two slopes, going on from a cell. */
    const look = (room: string, id: string, right: Point | null, left: Point | null, low: number, high: number, from?: string) => {
      const key = `${room} ${id}`;
      rooms.add(room);
      // Going on within a room one sees no more of it.
      if (!right || !left) glimpses.set(room, null);
      else if (from !== room && glimpses.get(room) !== null) glimpses.set(room, [...(glimpses.get(room) ?? []), glimpseThrough(right, left, low, high)]);
      // A cell that is not convex can seem to lead back to one already looked through.
      if (behind.has(key) || ++steps > MOST_STEPS) return;
      behind.add(key);
      const well = this.wells.get(key);
      if (well) {
        // Up it one sees its sides, the sky, and what stands high round the court.
        if (Math.hypot(well.at[0] - x, well.at[1] - y) < well.reach + LOOK_AGAIN) outside = isAllRound = true;
        else {
          const seen = clip(...well.sides(x, y), right, left);
          const slope = Math.max(0, well.foot - eye - SLACK) / (Math.hypot(well.at[0] - x, well.at[1] - y) + well.reach + SLACK);
          if (seen && slope < high) {
            outside = true;
            waysOut.push(seen);
            views.push({ right: seen[0], left: seen[1], low: Math.max(low, slope), high });
          }
        }
      }
      for (const way of this.ways.get(key)!) {
        if (way.isShut) continue;
        const seen = clip([way.from[0] - x, way.from[1] - y], [way.to[0] - x, way.to[1] - y], right, left);
        if (!seen) continue;
        const [a, b] = seen;
        const [foot, top] = slopesOf(a, b, way.foot - eye - SLACK, way.top - eye + SLACK);
        const [from, to] = [Math.max(low, foot), Math.min(high, top)];
        if (from >= to) continue;
        if (way.room === null) {
          outside = true;
          waysOut.push([a, b]);
          views.push({ right: a, left: b, low: from, high: to });
        } else look(way.room, way.cell, a, b, from, to, room);
      }
      behind.delete(key);
    };
    const lookFrom = (room: string, id: string) => {
      look(room, id, null, null, -Infinity, Infinity);
      for (const { from, to, room: next, cell: beyond, isShut } of this.ways.get(`${room} ${id}`)!) {
        if (isShut) continue;
        const { length } = frameOf(from, to, 0);
        if (cross([(to[0] - from[0]) / length, (to[1] - from[1]) / length], [x - from[0], y - from[1]]) > ON_THE_WAY) continue;
        if (next === null) outside = isAllRound = true;
        else look(next, beyond, null, null, -Infinity, Infinity);
      }
    };

    if (isIndoors(here)) lookFrom(here.id, cell!);
    else outside = isAllRound = true;
    if (outside) {
      const { outlook } = this;
      const isAside = ([dx, dy]: Point) => facing !== null && Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - facing.middle), Math.cos(Math.atan2(dy, dx) - facing.middle))) > facing.half;
      outlook.standAt(x, y, eye, facing);
      if (isAllRound) outlook.lookRound();
      // Out of the ways found so far and into the doors seen from there, and out again on the other side of those, and so on.
      let doors = this.doors.map((_, i) => i);
      do {
        outlook.lookThrough(views.splice(0));
        doors = doors.filter((i) => {
          const { room, cell: id, from, to, foot, top } = this.doors[i];
          const [a, b]: Point[] = [[to[0] - x, to[1] - y], [from[0] - x, from[1] - y]];
          // Seen only from its outer side, or from on its threshold.
          if (Math.hypot(...a) < 1.2) lookFrom(room, id);
          else if (cross(a, b) <= 1e-9 || Math.hypot(...a) >= LOOK_IN) return false;
          // Close by, those one does not face are looked into as well: which lamps are the nearest goes by all round.
          else if (!outlook.sees(this.doorsAt[i]) && !(isAside(a) && isAside(b) && Math.hypot(...a) < CLOSE)) return true;
          else {
            const [low, high] = slopesOf(a, b, foot - eye - SLACK, top - eye + SLACK);
            look(room, id, a, b, low, high);
          }
          return false;
        });
      } while (views.length > 0);
      // Down into the rooms under light wells.
      if (eye > 0) for (const { room, cell: id, at, reach, foot, sides, extent } of this.wells.values()) {
        const far = Math.hypot(at[0] - x, at[1] - y);
        // From further off, one sees no lower than the sides of its shaft.
        if (rooms.has(room) || far > reach + (2 * reach * (eye + SLACK)) / -foot + LOOK_AGAIN || !outlook.sees(extent)) continue;
        if (far < reach + LOOK_AGAIN) look(room, id, null, null, -Infinity, 0);
        else {
          const [a, b] = sides(x, y);
          look(room, id, a, b, -Infinity, (foot - eye) / (far + reach));
        }
      }
    }
    return {
      rooms, outside, waysOut: isAllRound ? null : waysOut,
      seesInRoom(room, px, py, pz, radius) {
        const ways = glimpses.get(room);
        if (!ways) return ways === null;
        const [dx, dy, dz] = [px - x, py - y, pz - eye];
        const away = Math.hypot(dx, dy);
        if (away <= radius + LOOK_AGAIN) return true;
        const [near, far] = [away - radius, away + radius];
        const [turn, own] = [Math.atan2(dy, dx), Math.asin(Math.min(1, radius / away))];
        const [bottom, top] = [(dz - radius) / (dz < radius ? near : far), (dz + radius) / (dz > -radius ? near : far)];
        return ways.some(({ middle, half, low, high }) => {
          const aside = Math.abs(((turn - middle) % TURN + 1.5 * TURN) % TURN - TURN / 2);
          return aside <= half + own && top >= low && bottom <= high;
        });
      },
    };
  }
}

/**
 * The height of the feet of somebody whose eye is where a picture is drawn from: which floor they are on goes by it. A camera
 * low over a floor, as where one looks up, is on that floor, and not on the one below, where nothing of the castle was drawn.
 */
export const standsAt = ({ y, over = -Infinity }: Pick<View, 'y' | 'over'>): number => Math.max(y - EYE_HEIGHT, over);

/** What is seen from any of several places. */
export const sightOfAll = (all: readonly Sight[]): Sight => ({
  rooms: new Set(all.flatMap(({ rooms }) => [...rooms])),
  outside: all.some(({ outside }) => outside),
  waysOut: all.some(({ waysOut }) => waysOut === null) ? null : all.flatMap(({ waysOut }) => waysOut ?? []),
  seesInRoom: (...asked) => all.some((one) => one.seesInRoom(...asked)),
});

/** A camera this near to whoever is played has their room in its picture, but for a scene's, which may look at something else. */
const BY_THEM = metres(5);

/**
 * What a picture shows from a camera that follows whoever is played, whose eye is at `player`. What is seen goes by the cell
 * that the camera is in, and close by a wall that can be one from which there is no way into their room: in the stone, or out
 * over the bridge beside a corridor. Then the castle was gone, with the sky behind (#541). So where their room is not among
 * those seen, what they see from where they stand is drawn as well.
 */
export function sightBy(sightlines: Sightlines, storeys: Storeys, view: View, player: Pick<View, 'x' | 'y' | 'z'>, facing: Facing | null): Sight {
  const look = () => sightlines.from(view.x, -view.z, standsAt(view), view.y, facing);
  const sight = look();
  const own = storeys.under(player.x, player.y - EYE_HEIGHT, player.z);
  if (!isIndoors(own) || sight.rooms.has(own.id)) return sight;
  if (sight.rooms.size && Math.hypot(view.x - player.x, view.y - player.y, view.z - player.z) > BY_THEM) return sight;
  const theirs = sightlines.from(player.x, -player.z, player.y - EYE_HEIGHT, player.y);
  // From the camera last, for `outlook` to say what is seen outside from there.
  return sightOfAll([theirs, look()]);
}
