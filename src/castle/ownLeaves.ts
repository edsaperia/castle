// The castle's own open leaf at a doorway, found again among its doors, for whoever shuts that doorway with it (a heist's
// barred door): where its hinge is and how it stands. Plain data, in plan coordinates.
import type { Point } from '../grid/grid';
import { DOOR, fitLeaves, fitMouseDoor, type ArchedWay } from '../doorFitting';
import type { Doors } from './doors';
import { HALF_WALL } from './measures';

export interface OwnLeaf {
  /** Which of the castle's doors it is: its place in `doors.pieces`. */
  readonly piece: number;
  /** The room that it stands open in. */
  readonly room: string;
  readonly hand: 'left' | 'right';
  readonly isGrand: boolean;
  readonly way: ArchedWay;
  /** Its hinge, and how it is turned as it stands: as the drawing turns `doorLeaf`, about the upright. */
  readonly hinge: Point;
  readonly turn: number;
}

/** A hinge is no further from its doorway's side than this: the depth of the wall's face, its moulding and a pier's foot. */
const BY_THE_SIDE = 0.34;

/** The leaves that stand open at a doorway: `at` is the middle of its foot, `out` the way through it and `half` its half width. */
export function ownLeavesAt({ models, pieces }: Pick<Doors, 'models' | 'pieces'>, { at: [x, y, z], out: [ox, oy], half, room, other }: { readonly at: readonly [number, number, number]; readonly out: readonly [number, number]; readonly half: number; readonly room: string; readonly other: string }): OwnLeaf[] {
  const sides = [-1, 1].map((side): Point => [x + oy * half * side, y - ox * half * side]);
  return pieces.flatMap(({ model, room: own, at: [px, py, pz], facing }, piece) => {
    const { door, width } = models[model];
    if (!door || door.kind !== 'door' || door.isRaised || Math.abs(pz - z) > 0.01 || (own !== room && own !== other)) return [];
    // It runs from its hinge along its own back, its front to one side.
    const way = door.hand === 'left' ? 1 : -1;
    const run: Point = [-Math.sin(facing) * way, Math.cos(facing) * way];
    const hinge: Point = [px - (run[0] * width) / 2, py - (run[1] * width) / 2];
    return sides.some(([sx, sy]) => Math.hypot(sx - hinge[0], sy - hinge[1]) < BY_THE_SIDE) ? [{ piece, room: own, hand: door.hand, isGrand: door.isGrand, way: door.way, hinge, turn: facing + Math.PI / 2 }] : [];
  });
}

/** A doorway that is kept shut, and the castle's own leaves that shut it: one, or a pair. */
export interface ShutDoorway { readonly at: readonly [number, number, number]; readonly out: readonly [number, number]; readonly half: number; readonly high: number; readonly room: string; readonly leaves?: readonly OwnLeaf[] }
/** How a leaf hangs, shut or open: where its hinge is in plan, and how it is turned. */
export interface Pose { readonly x: number; readonly y: number; readonly turn: number }
export interface HungLeaf { readonly hand: 'left' | 'right'; readonly leaves: 1 | 2; readonly isGrand: boolean; readonly way: ArchedWay; readonly shut: Pose; readonly open: Pose; /** It has the mouse door, if the doorway is to have one: the right one of a pair. */ readonly hasMouses: boolean; /** Along it from its hinge, in plan, as it is shut. */ readonly run: Point }

/** Shut, a leaf's back is this far from the middle of the wall: a little in from its face. */
export const FACE = HALF_WALL * 0.8;
/** One that is none of the castle's swings this far open. */
const SWING = (95 * Math.PI) / 180;

/** Whether a doorway's leaves open into the room that it is barred from. Their fronts are to the other side. */
export const opensInward = ({ leaves, room }: Pick<ShutDoorway, 'leaves' | 'room'>): boolean => !leaves?.length || leaves[0].room === room;

/** The leaves that shut a doorway: the castle's own, from where they stand open, or a plain one. */
export function hungAt(doorway: ShutDoorway): HungLeaf[] {
  const { at: [x, y], out, half, high, leaves } = doorway;
  const into = opensInward(doorway) ? out : [-out[0], -out[1]];
  const turn = Math.atan2(-into[0], into[1]);
  const own: readonly Partial<OwnLeaf>[] = leaves?.length ? leaves : [{}];
  return own.map(({ hand = 'left', isGrand = false, way = { width: half * 2, springing: high - half * Math.sqrt(3), top: high }, hinge, turn: stands }) => {
    const side = hand === 'left' ? 1 : -1;
    const run: Point = [Math.cos(turn) * side, Math.sin(turn) * side];
    const shut = { x: x - run[0] * (half - DOOR.gap) + into[0] * FACE, y: y - run[1] * (half - DOOR.gap) + into[1] * FACE, turn };
    // The short way round to where it stands.
    const open = hinge && stands !== undefined ? { x: hinge[0], y: hinge[1], turn: turn + Math.atan2(Math.sin(stands - turn), Math.cos(stands - turn)) } : { ...shut, turn: turn + side * SWING };
    return { hand, isGrand, way, leaves: own.length === 2 ? 2 : 1, shut, open, run, hasMouses: own.length === 1 || hand === 'right' };
  });
}

/** How far a doorway's mouse door is from its middle, in plan, or nothing if none of its leaves is wide enough for one. */
export function mouseDoorAside(doorway: ShutDoorway): Point | undefined {
  const hung = hungAt(doorway).find(({ hasMouses }) => hasMouses);
  const fit = hung && fitLeaves(hung.way, hung.leaves);
  const hole = fit && fitMouseDoor(fit);
  if (!hung || !hole) return undefined;
  const along = hole.from + hole.width / 2 - (doorway.half - DOOR.gap);
  return [hung.run[0] * along, hung.run[1] * along];
}

/** Those of a castle's doors that are not drawn just now, for somebody else draws them as they move. */
const away = new Map<string, { castle: object; pieces: readonly number[] }>();
const NONE: ReadonlySet<number> = new Set();
let all: { castle: object; pieces: ReadonlySet<number> } | undefined;
/** `by` says who draws them, for there can be several: each has its own, and only its own, to take down and put back. */
export function takeDown(by: string, castle: object | undefined, pieces: Iterable<number> = []): void {
  if (castle) away.set(by, { castle, pieces: [...pieces] });
  else away.delete(by);
  all = undefined;
}
export function takenDown(castle: object): ReadonlySet<number> {
  if (!away.size) return NONE;
  if (all?.castle !== castle) all = { castle, pieces: new Set([...away.values()].flatMap((one) => (one.castle === castle ? one.pieces : []))) };
  return all.pieces;
}
