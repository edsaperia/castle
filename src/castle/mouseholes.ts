// Mouseholes: small arches at the foot of a wall, one to every three rooms or so, into the ways inside the walls
// (`insideWalls.ts`): fewer would do nobody any good, and one that is everywhere is not found. They are there in every
// castle, whether or not anybody goes in by one, and where a heist's Mouse goes, in each room of her ways. Plain data, and a little stone.
import type { Point } from '../grid/grid';
import { metres } from '../scale';
import { blindKey } from './doors';
import type { Building } from './feature';
import { frameOf } from './halfWall';
import { hollowWalls, type HollowWall, type WallsOfFloor } from './insideWalls';
import { FLOOR, HALF_WALL } from './measures';
import type { Place } from './meshData';
import { isIndoors, type Storeys } from './storeys';

export interface Mousehole {
  readonly room: string;
  readonly floor: number;
  /** The wall it leads into, by its key. */
  readonly wall: string;
  /** Its middle on that wall's own line, in plan, and the way out of it into the room. */
  readonly at: Point;
  readonly out: Point;
  /** Whether somebody is at home (`holeEyes.ts`). */
  readonly isHome: boolean;
}

/** Half its width, and how high it is up to its curve and its crown. */
export const MOUSEHOLE = { half: metres(0.24), springing: metres(0.3), top: metres(0.54) } as const;
const RIM = { wide: metres(0.07), proud: metres(0.025) } as const;
/** What stands on the floor keeps this far from one, and only what is lower than this counts. */
const CLEAR = metres(0.45);
const LOW = metres(0.7);
const KINDS = new Set(['chamber', 'destinationRoom', 'corridor', 'greatHall', 'towerRoom']);
/** A wall shorter than this has none, for the piers at its ends. */
const SHORTEST = metres(1.5);

/** The share of the rooms with space for one that has it: of any house's castle, and of the mice's own. And the share of the holes with somebody at home. */
const SHARE = { any: 0.33, mice: 0.7, home: 0.6 } as const;

/** The rooms that a heist's Mouse goes through, from stop to stop; or that the others do. */
function roomsOf({ critical }: Building['plan'], isMouse: boolean): ReadonlySet<string> {
  const own = new Set((critical?.stops ?? []).flatMap(({ asked: { id, who } }) => ((who === 'mouse') === isMouse ? [id] : [])));
  return new Set((critical?.ways ?? []).flatMap((way) => (way.given && own.has(way.asked.from) ? way.rooms : [])));
}

/** Every one of a castle, and the sides of its cells whose walls are stopped by a door that leads nowhere, by `blindKey`. */
export interface Mouseholes { readonly holes: Mousehole[]; readonly stopped: string[] }

export const roomsWithHoles = ({ mouseholes: { holes } }: { readonly mouseholes: Pick<Mouseholes, 'holes'> }): ReadonlySet<string> => new Set(holes.map(({ room }) => room));

/** The hollow walls of a floor, that the holes on it lead into. */
export function wallsBehind(storeys: Storeys, stopped: readonly string[], floor: number): WallsOfFloor {
  const all = new Set(stopped);
  return hollowWalls(storeys, floor, (cell, side) => all.has(blindKey(floor, cell, side)));
}

export function makeMouseholes(castle: Building): Mouseholes {
  const { storeys, chance, made, plan } = castle;
  const share = plan.recipe.house === 'crumb' ? SHARE.mice : SHARE.any;
  const hers = roomsOf(plan, true);
  // Where the others go Mouse is sent to a door of theirs, to go in at the tiny one in it: a hole there would be taken for that.
  const theirs = roomsOf(plan, false);
  const stopped = [...castle.blind.keys()];
  const found: Mousehole[] = [];
  const things = [made.furnishings, made.doors].flatMap(({ models, pieces }) => pieces.map(({ model, room, at }) => ({ room, at, reach: Math.hypot(models[model].width, models[model].length) / 2 })));
  const inRoom = new Map<string, typeof things>();
  for (const thing of things) { const own = inRoom.get(thing.room); if (own) own.push(thing); else inRoom.set(thing.room, [thing]); }
  for (let floor = storeys.lowest; floor <= storeys.highest; floor++) {
    const byRoom = new Map<string, { wall: HollowWall; out: Point }[]>();
    for (const wall of wallsBehind(storeys, stopped, floor).walls.values()) for (const { room, out } of wall.rooms) byRoom.set(room, [...(byRoom.get(room) ?? []), { wall, out }]);
    for (const [id, walls] of byRoom) {
      const room = storeys.plan.rooms.find((one) => one.id === id);
      if (!room || !isIndoors(room) || room.floor !== floor || !KINDS.has(room.kind) || storeys.dropOf(room)) continue;
      if (theirs.has(id) || (!hers.has(id) && chance(`has a mousehole ${id}`) >= share)) continue;
      const base = (floor - 1) * FLOOR;
      const near = (inRoom.get(id) ?? []).filter(({ at }) => at[2] - base < LOW);
      const spots = walls.filter(({ wall }) => wall.long >= SHORTEST).flatMap(({ wall, out }) => [0.5, 0.33, 0.67].map((share) => ({
        wall: wall.key, out, at: [wall.from[0] + (wall.to[0] - wall.from[0]) * share, wall.from[1] + (wall.to[1] - wall.from[1]) * share] as Point,
        by: chance(`mousehole ${id} ${wall.key} ${share}`),
      }))).sort((a, b) => a.by - b.by);
      const spot = spots.find(({ at, out }) => near.every(({ at: [x, y], reach }) => Math.hypot(x - at[0] - out[0] * HALF_WALL, y - at[1] - out[1] * HALF_WALL) > reach + CLEAR));
      if (spot) found.push({ room: id, floor, wall: spot.wall, at: spot.at, out: spot.out, isHome: chance(`at home ${id}`) < SHARE.home });
    }
  }
  for (const hole of found) drawHole(castle, hole);
  return { holes: found, stopped };
}

/** Its dark, on the face of the wall, and a worn rim of stone round it. */
function drawHole(castle: Building, { room, floor, at: [x, y], out: [ox, oy] }: Mousehole): void {
  const maker = castle.inRoom(room);
  const { half, springing, top } = MOUSEHOLE;
  // As a cell sees its side: the room is on the left of it.
  const along: Point = [oy, -ox];
  const frame = frameOf([x - along[0], y - along[1]], [x + along[0], y + along[1]], (floor - 1) * FLOOR);
  const line = (wider: number): [number, number][] => [[1 - half - wider, 0], ...Array.from({ length: 7 }, (_, i): [number, number] => {
    const turn = Math.PI * (1 - i / 6);
    return [1 + Math.cos(turn) * (half + wider), springing + Math.sin(turn) * (top - springing + wider)];
  }), [1 + half + wider, 0]];
  const [inner, outer] = [line(0), line(RIM.wide)];
  const [dark, rim] = [HALF_WALL + metres(0.004), HALF_WALL + RIM.proud];
  const on = ([s, z]: readonly [number, number], into: number): Place => frame.at(s, into, z);
  maker.face('Wrought iron', inner.map((one) => on(one, dark)));
  for (let i = 1; i < inner.length; i++) {
    maker.face('Carved stone', [on(inner[i - 1], rim), on(outer[i - 1], rim), on(outer[i], rim), on(inner[i], rim)]);
    maker.face('Carved stone', [on(inner[i], rim), on(inner[i], dark), on(inner[i - 1], dark), on(inner[i - 1], rim)]);
    maker.face('Carved stone', [on(outer[i - 1], rim), on(outer[i - 1], HALF_WALL), on(outer[i], HALF_WALL), on(outer[i], rim)]);
  }
}
