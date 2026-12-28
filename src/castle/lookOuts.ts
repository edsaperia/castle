// Where Mouse walks to a room to take something, two mouseholes for a way inside the walls instead: in at one of a room that
// she comes through on that floor, by a wall from which the thing is seen, and out in its own room. So she sees by a crack
// what she is coming for (`src/minigames/walls/glimpse.ts`). Only the holes are made for it. Plain data, in plan coordinates.
import type { HeistStop } from '../heist/ask';
import { placeOn } from '../heist/placeOn';
import type { Room } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { metres } from '../scale';
import { choicesOn } from './crawled';
import type { Building } from './feature';
import { waysInside, waysPast, type HollowWall } from './insideWalls';
import { HALF_WALL } from './measures';
import { wallsBehind } from './mouseholes';
import { isIndoors, type Storeys } from './storeys';

/** How long such a way may be; how near and how far off a thing may be, and how far round from square to the wall; and how many of a room's places for a hole are tried. */
const LOOKS = { least: metres(7), most: metres(28), near: metres(2.2), far: metres(11), round: 0.75, tries: 4 } as const;

export interface HoleSpot { readonly wall: string; readonly at: Point; readonly out: Point }
/** Free places for a hole in one wall of a room. */
type FreeIn = (room: Room, wall: { readonly wall: HollowWall; readonly out: Point }) => readonly HoleSpot[];

export function holesToLook(castle: Building, stopped: readonly string[], freeIn: FreeIn): (HoleSpot & { readonly room: string })[] {
  const { storeys, plan: { critical, rooms }, made } = castle;
  // Hers too where she has only just been sprung, and the castle was asked for it on another's way.
  const hers = new Set((critical?.stops ?? []).flatMap(({ asked }) => { const { id, who, playedBy = who, thing } = asked as HeistStop; return thing && playedBy === 'mouse' ? [id] : []; }));
  const known = new Map(rooms.map((room) => [room.id, room]));
  const found = new Map<string, HoleSpot & { room: string }>();
  for (const way of critical?.ways ?? []) {
    // One that goes by a passage has its own game.
    if (!way.given || !hers.has(way.asked.to) || way.stretches?.length) continue;
    const last = known.get(way.rooms[way.rooms.length - 1]);
    if (!last || !isIndoors(last)) continue;
    const things = placesIn(last);
    if (!things.length) continue;
    const walls = wallsBehind(storeys, stopped, last.floor);
    const beside = (room: string) => [...walls.walls.values()].flatMap((wall) => wall.rooms.flatMap((one) => (one.room === room ? [{ wall, out: one.out }] : [])));
    const its = beside(last.id);
    const seeing = its.filter((one) => things.some((thing) => isSeenFrom(storeys, last, one, thing))).map(({ wall }) => wall);
    if (!seeing.length) continue;
    const holesOf = (room: Room) => beside(room.id).sort((a, b) => b.wall.long - a.wall.long || (a.wall.key < b.wall.key ? -1 : 1)).flatMap((one) => [...freeIn(room, one)].slice(0, 1)).slice(0, LOOKS.tries).map((spot) => ({ ...spot, room: room.id }));
    const goals = holesOf(last);
    const come = [...new Set(way.rooms)].flatMap((id) => { const room = known.get(id); return room && id !== last.id && room.floor === last.floor && isIndoors(room) && !storeys.dropOf(room) ? [room] : []; });
    let best: { worth: number; ends: (HoleSpot & { room: string })[] } | undefined;
    for (const [i, room] of come.entries()) for (const end of holesOf(room)) {
      for (const ways of [waysInside(walls, end, goals, LOOKS.most), ...seeing.filter(({ key }) => key !== end.wall).map((wall) => waysPast(walls, end, wall, goals, LOOKS.most))]) for (const one of ways) {
        const seen = one.along.slice(1, -1).filter((wall) => seeing.includes(wall)).length;
        if (one.long < LOOKS.least || !seen) continue;
        const choices = choicesOn(walls, [end.at, ...one.corners, one.hole.at], one.along);
        if (!choices) continue;
        // From as far back on her way as may be, for then it is a way on and not a detour.
        const worth = Math.min(3, seen) + 2 * Math.min(2, choices) - 2 * (i / come.length) - one.long / LOOKS.most;
        if (!best || worth > best.worth) best = { worth, ends: [end, one.hole] };
      }
    }
    for (const end of best?.ends ?? []) if (!found.has(end.room)) found.set(end.room, end);
  }
  return [...found.values()];

  /** Where in a room something can stand to be taken, as the heist finds it (`src/heist/places.ts`). */
  function placesIn(room: Room): Point[] {
    if (room.kind === 'topRoom') return [castle.plan.crown.at];
    // In the chapel it is on the altar, which is no piece of furniture.
    return [made.furnishings, made.chapel].flatMap((props) => props?.pieces.flatMap((piece) => { const at = piece.room === room.id && !piece.isLoose ? placeOn({ piece, model: props.models[piece.model] }) : undefined; return at ? [[at.x, -at.z] as Point] : []; }) ?? []);
  }
}

/** Whether a thing is seen from somewhere on a wall, near enough and squarely enough, with no wall between. */
function isSeenFrom(storeys: Storeys, room: Room, { wall: { from, to, long }, out: [ox, oy] }: { wall: HollowWall; out: Point }, [tx, ty]: Point): boolean {
  for (const share of [0.5, 0.3, 0.7]) {
    const [x, y] = [from[0] + (to[0] - from[0]) * share + ox * HALF_WALL * 1.2, from[1] + (to[1] - from[1]) * share + oy * HALF_WALL * 1.2];
    const far = Math.hypot(tx - x, ty - y);
    if (long < metres(1) || far < LOOKS.near || far > LOOKS.far || Math.acos(Math.min(1, ((tx - x) * ox + (ty - y) * oy) / far)) > LOOKS.round) continue;
    const isAcross = room.cells.some((cell) => storeys.cells.get(cell)!.sides.some((side) => storeys.standing(room.floor, cell, side).kind === 'wall' && crosses([x, y], [tx, ty], side.from, side.to)));
    if (!isAcross) return true;
  }
  return false;
}
const turn = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const crosses = (a: Point, b: Point, c: Point, d: Point) => turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;

