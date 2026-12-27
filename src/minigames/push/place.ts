// A floor for Dog's push, found in any castle: squares of about a metre laid over a store room's, a cellar's or a hall's
// floor, those that are clear of walls, pillars and furniture, and a camera high over it, as over a doll's house whose
// lid is off (`castle/lid.ts`). The stone is asked for all of it, so nothing here knows how a room was built.
import type { Storeys } from '../../castle/storeys';
import { isRoom } from '../../castle/storeys';
import { wayThrough } from '../../castle/measures';
import type { ArchedWay } from '../../doorFitting';
import type { WorkRooms } from '../../castle/workRooms';
import type { Room } from '../../floorplan/floorPlan';
import { castIn } from '../../play/bolts';
import type { Vec } from '../../play/vec';
import type { Level } from '../../player/level';
import { FIELD_OF_VIEW } from '../../player/measures';
import { createRng, type Rng } from '../../rng';
import { metres } from '../../scale';
import type { View } from '../../player/walk';
import { ROUNDS, type Round } from '../frame';
import { PUSH, SQUARE } from './measures';

/** A stretch of a floor's own plane, measured along `right` and `away` from `origin`, in grid units. */
export interface Stretch { readonly left: number; readonly right: number; readonly near: number; readonly far: number }

export interface PushFloor {
  readonly round: Round;
  readonly seed: number;
  readonly room: string;
  readonly width: number;
  readonly height: number;
  /** Which squares are clear floor. */
  readonly open: Uint8Array;
  /** Where the dog comes in, on the near row. */
  readonly entry: number;
  /** The middle of the square in the near left corner, on the floor; and the ways the columns and the rows go. */
  readonly origin: Vec;
  readonly right: Vec;
  readonly away: Vec;
  /** The room's own plan, with its walls, on the floor's plane. */
  readonly extent: Stretch;
  /** High over the floor, looking down on all of it, with what is in sight worked out from inside the room. */
  readonly camera: View;
  /** Low behind the dog's shoulder as it comes in, where the camera rises from and comes down to. */
  readonly close: View;
  /** The grille the plates lift, in a doorway of the room, if it has one: where it stands, across the way, and its way. */
  readonly grille?: PushGrille;
}

/** A doorway written as the castle writes an opening. */
export interface Doorway { readonly floor: number; readonly between: readonly [string, string] }

export interface PushGrille {
  readonly doorway: Doorway;
  /** The middle of the doorway's foot, in the drawing's coordinates, and the way across it, as a turn about the upright. */
  readonly at: Vec;
  readonly yaw: number;
  readonly way: ArchedWay;
  /** Where the camera comes down to as the last crate lands, to see it go up: in the room, facing it. */
  readonly seen?: View;
  /** For each square of the floor, the view over the shoulder of a dog standing there, facing the grille, where nothing is in the way of it. */
  readonly over?: readonly (View | undefined)[];
}

/** The rooms it suits, the best first. */
const KINDS: readonly (Room['kind'] | 'store room')[] = ['storeRoom', 'cellar', 'store room', 'crypt', 'gateHall', 'greatHall', 'destinationRoom', 'chamber'];
/** Clear floor is within so much of the floor's height, and nothing stands on it up to so high. */
const LEVEL = metres(0.06);
const CLEAR = metres(1.3);
/** At least so much of the squares laid must be clear, and joined to where the dog comes in. */
const ENOUGH = 0.72;
/** How steeply the camera may look down on the floor, in degrees: steeply enough that rows are rows, not so that crates lose their sides. */
const LOOKS_DOWN = [55, 56, 57, 58, 59, 60];
/** The room's walls are so thick, at most, past the middles of the squares at its edge. */
const WALLS = metres(1.2);
/** Behind the dog's shoulder: so far back at most, so high over the floor, and looking down so much. */
const CLOSE = { back: metres(1.8), high: metres(1.3), pitch: -0.3 };
/**
 * The camera over the floor sees so many times narrower than the page's own view, from so much further off: the far rows
 * are then nearly as deep as the near ones.
 */
const NARROW = 4;
/** No further off than this, in grid units. */
const FURTHEST = 200;
/** At most so many rooms are tried, the kinds it suits best first, for each size. */
const ROOMS_LOOKED_AT = 400;
/** A doorway is looked through from so far either side of it, past the thickness of its wall. */
const THROUGH = metres(1.6);
/** Facing a grille over the dog's shoulder: so high over the floor, about so far from it, at most so far behind the dog, and so far to one side. */
const SEES_GRILLE = { high: metres(2), far: metres(5), back: metres(1.4), aside: metres(0.7) };
/** Where what is in sight is worked out from: over the middle of the floor, at an eye's height. */
const INSIDE = metres(1.5);


/** The four ways a floor can be laid: the way its rows go, away from the camera, and its columns to the right of that. */
const LAYS: readonly { away: Vec; right: Vec }[] = [
  { away: { x: 0, y: 0, z: -1 }, right: { x: 1, y: 0, z: 0 } },
  { away: { x: 1, y: 0, z: 0 }, right: { x: 0, y: 0, z: 1 } },
  { away: { x: 0, y: 0, z: 1 }, right: { x: -1, y: 0, z: 0 } },
  { away: { x: -1, y: 0, z: 0 }, right: { x: 0, y: 0, z: -1 } },
];

/** A floor's squares are of the size of the push's own, unless it says how wide they are. */
export interface Sided { readonly side?: number }

/** Where a square's middle is. */
export const squareAt = (floor: Pick<PushFloor, 'origin' | 'right' | 'away' | 'width'> & Sided, square: number): Vec => {
  const { side = SQUARE } = floor;
  const [column, row] = [square % floor.width, Math.floor(square / floor.width)];
  return {
    x: floor.origin.x + (floor.right.x * column + floor.away.x * row) * side,
    y: floor.origin.y,
    z: floor.origin.z + (floor.right.z * column + floor.away.z * row) * side,
  };
};

function tryRoom(storeys: Storeys, level: Level, room: Room, round: Round, seed: number, rng: Rng, size: readonly [number, number], grille?: Doorway): PushFloor | undefined {
  const cast = castIn(level);
  const height = (room.floor - 1) * 2;
  const cells = room.cells.map((id) => storeys.cells.get(id)!.centre);
  const inRoom = new Set(room.cells);
  const [first] = cells;
  const y = level.surfaceBelow(first[0], -first[1], height + metres(0.6), height - metres(1.2));
  if (y === undefined) return undefined;
  // A lattice of squares over the room, in the drawing's coordinates, lined up with its cells.
  const xs = cells.map(([x]) => x);
  const zs = cells.map(([, cy]) => -cy);
  const [x0, z0] = [Math.min(...xs) - 1.2, Math.max(...zs) + 1.2];
  const across = Math.ceil((Math.max(...xs) + 1.2 - x0) / SQUARE) + 1;
  const along = Math.ceil((z0 - (Math.min(...zs) - 1.2)) / SQUARE) + 1;
  const shift = rng() < 0.5 ? 0 : SQUARE / 2;
  const at = (i: number, j: number) => ({ x: x0 + shift + i * SQUARE, z: z0 - shift - j * SQUARE });
  // Only the cells near the room can be nearer a square than the room's own.
  const [left, right, near, far] = [Math.min(...xs) - 2.5, Math.max(...xs) + 2.5, Math.min(...zs) - 2.5, Math.max(...zs) + 2.5];
  const others = [...storeys.cells.values()].filter(({ centre: [cx, cy] }) => cx > left && cx < right && -cy > near && -cy < far);
  /** The squares in the room's own cells, clear or not: by the nearest cell's middle. */
  const inside: { x: number; z: number; i: number; j: number }[] = [];
  for (let j = 0; j < along; j++) {
    for (let i = 0; i < across; i++) {
      const { x, z } = at(i, j);
      let [best, nearest] = [Infinity, ''];
      for (const { id, centre: [cx, cy] } of others) {
        const away = (cx - x) ** 2 + (cy + z) ** 2;
        if (away < best) [best, nearest] = [away, id];
      }
      if (inRoom.has(nearest)) inside.push({ x, z, i, j });
    }
  }
  // Too small a room for the floor asked for is not looked at more closely.
  if (inside.length < ENOUGH * size[0] * size[1]) return undefined;
  const clear = new Uint8Array(across * along);
  for (const { x, z, i, j } of inside) {
    const q = SQUARE * 0.4;
    const isLevel = [[0, 0], [q, q], [-q, q], [q, -q], [-q, -q]].every(([dx, dz]) => {
      const floor = level.surfaceBelow(x + dx, z + dz, y + metres(0.5), y - metres(0.5));
      return floor !== undefined && Math.abs(floor - y) < LEVEL;
    });
    if (isLevel && !level.nearest(x, z, y + metres(0.08), y + CLEAR, SQUARE * 0.48)) clear[j * across + i] = 1;
  }
  const isClear = (i: number, j: number) => i >= 0 && j >= 0 && i < across && j < along && clear[j * across + i] === 1;
  const lattice = (lay: number, a: number, b: number, column: number, row: number): [number, number] =>
    [[a + column, b + row], [a + row, b - column], [a - column, b - row], [a - row, b + column]][lay] as [number, number];

  // Every window of the round's size, in every way it can be laid, by how much of it is clear.
  const [width, depth] = size;
  const windows: { lay: number; a: number; b: number; count: number }[] = [];
  for (let lay = 0; lay < 4; lay++) {
    for (let a = -width; a < across + width; a++) {
      for (let b = -width; b < along + width; b++) {
        let count = 0;
        for (let row = 0; row < depth; row++) for (let column = 0; column < width; column++) if (isClear(...lattice(lay, a, b, column, row))) count++;
        if (count >= ENOUGH * width * depth) windows.push({ lay, a, b, count });
      }
    }
  }
  windows.sort((p, q) => q.count - p.count + (rng() - 0.5) * 2);
  for (const { lay, a, b } of windows.slice(0, 30)) {
    const open = new Uint8Array(width * depth);
    for (let row = 0; row < depth; row++) for (let column = 0; column < width; column++) open[row * width + column] = isClear(...lattice(lay, a, b, column, row)) ? 1 : 0;
    // Where the dog comes in: on the near row, as near its middle as is clear.
    const entry = [...Array(width).keys()].sort((p, q) => Math.abs(p - (width - 1) / 2) - Math.abs(q - (width - 1) / 2)).find((column) => open[column]);
    if (entry === undefined) continue;
    // Only what is joined to it.
    const joined = joinedFrom(open, width, depth, entry);
    if (joined.reduce((sum, one) => sum + one, 0) < ENOUGH * width * depth) continue;
    const [i, j] = lattice(lay, a, b, 0, 0);
    const origin = { x: at(i, j).x, y, z: at(i, j).z };
    const { away, right } = LAYS[lay];
    const along = (x: number, z: number, way: Vec) => (x - origin.x) * way.x + (z - origin.z) * way.z;
    const us = inside.map(({ x, z }) => along(x, z, right));
    const vs = inside.map(({ x, z }) => along(x, z, away));
    const extent = { left: Math.min(...us) - WALLS, right: Math.max(...us) + WALLS, near: Math.min(...vs) - WALLS, far: Math.max(...vs) + WALLS };
    const floor = { width, height: depth, origin, away, right, open: joined };
    const door = grilleIn(storeys, room, { ...floor, open: joined }, cast, grille);
    const camera = cameraFor(floor);
    return { round, seed, room: room.id, width, height: depth, open: joined, entry, origin, right, away, extent, camera, close: closeTo(cast, floor, entry), grille: door };
  }
  return undefined;
}

/** The squares of `open` that can be walked to from `from`. */
export function joinedFrom(open: Uint8Array, width: number, height: number, from: number): Uint8Array {
  const joined = new Uint8Array(open.length);
  if (!open[from]) return joined;
  const queue = [from];
  joined[from] = 1;
  for (let k = 0; k < queue.length; k++) {
    const square = queue[k];
    const [column, row] = [square % width, Math.floor(square / width)];
    for (const [dc, dr] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const [c, r] = [column + dc, row + dr];
      const to = r * width + c;
      if (c >= 0 && r >= 0 && c < width && r < height && open[to] && !joined[to]) {
        joined[to] = 1;
        queue.push(to);
      }
    }
  }
  return joined;
}

const WIDE = 1.75;
/**
 * Where on the picture the floor may be, as shares of half its height from its middle: below the task and the words at its
 * top, and out of its two lower corners, where the stick, the button and the small buttons are.
 */
// On a phone 844 by 390, the stick reaches 143 px in from the left, and the small buttons start 712 px in, 215 px down:
// 1.43 and 1.49 half-heights out from the middle, and 0.1 below it.
const FRAME = { top: 0.6, foot: -0.94, side: WIDE * 0.96, corner: 1.4, cornerTop: -0.1 } as const;

/** How much room every point has to spare in the picture from an eye, within `FRAME`; below 0 if one is out of it. */
export function roomInPicture(eye: Vec & { zoom?: number }, yaw: number, pitch: number, points: readonly Vec[]): number {
  const tan = Math.tan((FIELD_OF_VIEW * Math.PI) / 360) / (eye.zoom ?? 1);
  const [sin, cos, ps, pc] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
  let room = Infinity;
  for (const { x, y, z } of points) {
    const [across, high] = onPicture(sin, cos, ps, pc, tan, x - eye.x, y - eye.y, z - eye.z);
    if (high === undefined) return -Infinity;
    const inCorner = Math.max(FRAME.corner - Math.abs(across), high - FRAME.cornerTop);
    room = Math.min(room, FRAME.top - high, high - FRAME.foot, FRAME.side - Math.abs(across), inCorner);
  }
  return room;
}

/** Where a point is on the picture, as shares of half its height from its middle; `high` undefined if it is behind. */
function onPicture(sin: number, cos: number, ps: number, pc: number, tan: number, dx: number, dy: number, dz: number): [number, number | undefined] {
  // Into the camera's own frame: right, up and ahead; then on to the picture.
  const right = dx * cos - dz * sin;
  const level = -dx * sin - dz * cos;
  const ahead = level * pc + dy * ps;
  const up = dy * pc - level * ps;
  return ahead <= 0.05 ? [0, undefined] : [right / ahead / tan, up / ahead / tan];
}

/** What a picture of the floor must hold: every corner of every square, and the dog and the crates on the far row. */
export function cornersOf(floor: Pick<PushFloor, 'width' | 'height' | 'origin' | 'away' | 'right' | 'open'> & Sided): Vec[] {
  const { width, height, origin, away, right, open, side = SQUARE } = floor;
  const point = (column: number, row: number, up = 0) => ({
    x: origin.x + (right.x * column + away.x * row) * side,
    y: origin.y + up,
    z: origin.z + (right.z * column + away.z * row) * side,
  });
  const corners: Vec[] = [];
  for (let square = 0; square < open.length; square++) {
    if (!open[square]) continue;
    const [column, row] = [square % width, Math.floor(square / width)];
    for (const [dc, dr] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) corners.push(point(column + dc, row + dr));
    // The dog's head on the far row, hat and all, and the crates there.
    if (row === height - 1) corners.push(point(column, row, metres(1.1)));
  }
  return corners;
}

/**
 * Straight on to the floor and steeply down on it, as near as it can be with all of it in the picture, clear of the words
 * and the thumbs: of the pitches it may have, the one whose shallowest square is deepest. With the lid off, nothing is in
 * the way and no ceiling is over it.
 */
export function cameraFor(floor: Pick<PushFloor, 'width' | 'height' | 'origin' | 'away' | 'right' | 'open'> & Sided, also: readonly Vec[] = []): View {
  let best: { view: View; depth: number } | undefined;
  for (const degrees of LOOKS_DOWN) {
    const view = cameraAt(floor, (degrees * Math.PI) / 180, also);
    const depth = shallowest(view, floor);
    if (!best || depth > best.depth + 1e-9) best = { view, depth };
  }
  return best!.view;
}

/** As near as it can be, looking down so steeply. */
function cameraAt(floor: Pick<PushFloor, 'width' | 'height' | 'origin' | 'away' | 'right' | 'open'> & Sided, down: number, also: readonly Vec[]): View {
  const { width, height, origin, away, right, side = SQUARE } = floor;
  const corners = [...cornersOf(floor), ...also];
  const yaw = Math.atan2(-away.x, -away.z);
  // Back along the way it looks.
  const back = { x: away.x * Math.cos(down), y: Math.sin(down), z: away.z * Math.cos(down) };
  let best: { far: number; room: number; eye: Vec } | undefined;
  for (let shift = -1.5; shift <= 1.5001; shift += 0.1) {
    const [column, row] = [(width - 1) / 2, (height - 1) / 2 + shift];
    const aim = { x: origin.x + (right.x * column + away.x * row) * side, y: origin.y, z: origin.z + (right.z * column + away.z * row) * side };
    // Further off, the floor is smaller in the picture, so the nearest distance at which it fits is found by halving.
    const from = (far: number) => ({ x: aim.x - back.x * far, y: aim.y + back.y * far, z: aim.z - back.z * far, zoom: NARROW });
    let [near, far] = [0.5, FURTHEST];
    if (roomInPicture(from(far), yaw, -down, corners) < 0) continue;
    while (far - near > 0.01) {
      const half = (near + far) / 2;
      if (roomInPicture(from(half), yaw, -down, corners) < 0) near = half;
      else far = half;
    }
    const eye = from(far);
    const room = roomInPicture(eye, yaw, -down, corners);
    if (!best || far < best.far - 0.02 || (far < best.far + 0.02 && room > best.room)) best = { far, room, eye };
  }
  const middle = { x: origin.x + (right.x * (width - 1) / 2 + away.x * (height - 1) / 2) * side, z: origin.z + (right.z * (width - 1) / 2 + away.z * (height - 1) / 2) * side };
  return { ...best!.eye, yaw, pitch: -down, sightFrom: { x: middle.x, y: origin.y + INSIDE, z: middle.z } };
}

/** How deep the shallowest square is on the picture, as a share of its whole height: from its near edge to its far one, through its middle. */
export function shallowest(eye: View, floor: Pick<PushFloor, 'width' | 'origin' | 'away' | 'right' | 'open'> & Sided): number {
  const { width, origin, away, right, open, side = SQUARE } = floor;
  const tan = Math.tan((FIELD_OF_VIEW * Math.PI) / 360) / (eye.zoom ?? 1);
  const [sin, cos, ps, pc] = [Math.sin(eye.yaw), Math.cos(eye.yaw), Math.sin(eye.pitch), Math.cos(eye.pitch)];
  const high = (column: number, row: number) => {
    const [x, z] = [origin.x + (right.x * column + away.x * row) * side, origin.z + (right.z * column + away.z * row) * side];
    return onPicture(sin, cos, ps, pc, tan, x - eye.x, origin.y - eye.y, z - eye.z)[1] ?? 0;
  };
  let least = Infinity;
  for (let square = 0; square < open.length; square++) {
    if (!open[square]) continue;
    const [column, row] = [square % width, Math.floor(square / width)];
    least = Math.min(least, (high(column, row + 0.5) - high(column, row - 0.5)) / 2);
  }
  return least;
}

/**
 * The grille for a room: in the doorway asked for, or else in the one of its own doorways on its floor nearest the board,
 * of those not in the front of the room, which the lid takes away, that is open and can be seen from the floor.
 * Undefined if the room has none such.
 */
function grilleIn(storeys: Storeys, room: Room, floor: Pick<PushFloor, 'width' | 'height' | 'origin' | 'right' | 'away' | 'open'>, cast: ReturnType<typeof castIn>, asked?: Doorway): PushGrille | undefined {
  const floorY = floor.origin.y;
  const own = new Set(room.cells);
  const doorways = storeys.plan.openings.filter(({ floor, kind, between }) => asked
    ? floor === asked.floor && between.every((cell) => asked.between.includes(cell))
    : floor === room.floor && kind === 'doorway' && between.some((cell) => own.has(cell)) && !between.every((cell) => own.has(cell)));
  const { origin, right, away, width, height } = floor;
  const placed = doorways.map(({ floor: floorAt, between, edge: [[px, py], [qx, qy]] }) => {
    const at = { x: (px + qx) / 2, y: floorY, z: -(py + qy) / 2 };
    const [dx, dz] = [qx - px, -(qy - py)];
    // How far it is from the board, along its rows and its columns, and whether it is in front of it.
    const [u, v] = [(at.x - origin.x) * right.x + (at.z - origin.z) * right.z, (at.x - origin.x) * away.x + (at.z - origin.z) * away.z];
    const outside = Math.max(0, -SQUARE / 2 - u, u - (width - 0.5) * SQUARE) + Math.max(0, v - (height - 0.5) * SQUARE);
    const isInFront = v < -SQUARE / 2;
    // A doorway with a door shut in it hides its grille: one that can't be seen through, straight across, will not do.
    const through = { x: -dz / Math.hypot(dx, dz), z: dx / Math.hypot(dx, dz) };
    const from = { x: at.x - through.x * THROUGH, y: floorY + metres(0.8), z: at.z - through.z * THROUGH };
    const isShut = cast(from, { x: through.x, y: 0, z: through.z }, THROUGH * 2) !== undefined;
    if (isShut && !asked) return undefined;
    const yaw = Math.atan2(-dz, dx);
    // Seen from the floor as it goes up: one nobody would see go up will not do, unless it is asked for.
    const seen = facing(cast, floor, { at, yaw });
    if (!seen.isClear && !asked) return undefined;
    return { doorway: { floor: floorAt, between }, at, yaw, way: wayThrough('doorway', Math.hypot(dx, dz)), seen: seen.view, over: seen.over, worth: (isInFront ? -100 : 0) + (seen.isClear ? 50 : 0) - outside };
  });
  const best = placed.filter((one) => one !== undefined).sort((p, q) => q.worth - p.worth)[0];
  return best && { doorway: best.doorway, at: best.at, yaw: best.yaw, way: { width: best.way.width, springing: best.way.springing, top: best.way.top }, seen: best.seen, over: best.over };
}

/**
 * Where the camera stands to see a grille go up: over the shoulder of a dog on one of the floor's squares, facing it, with
 * nothing in the way of its foot or its middle. For every square, that view where it is clear; and the best of them,
 * about `SEES_GRILLE.far` from it and straight before it, or over the middle of the floor where none is.
 */
function facing(cast: ReturnType<typeof castIn>, floor: Pick<PushFloor, 'width' | 'height' | 'origin' | 'right' | 'away' | 'open'>, { at, yaw }: Pick<PushGrille, 'at' | 'yaw'>): { view: View; isClear: boolean; over: (View | undefined)[] } {
  const { width, open } = floor;
  const look = (square: number): View => {
    const { x, z } = squareAt(floor, square);
    const far = Math.max(0.01, Math.hypot(at.x - x, at.z - z));
    const back = { x: -(at.x - x) / far, y: 0, z: -(at.z - z) / far };
    // Back from the dog, away from the grille, as far as the room lets it.
    const from = { x, y: floor.origin.y + SEES_GRILLE.high, z };
    const hit = cast(from, back, SEES_GRILLE.back + metres(0.4));
    const behind = Math.max(0, Math.min(SEES_GRILLE.back, (hit?.distance ?? Infinity) - metres(0.4)));
    // And a little to one side, so that the dog stands to one side of the picture and not before the grille: whichever
    // side the room has room for, or neither.
    const behindAt = { x: x + back.x * behind, y: from.y, z: z + back.z * behind };
    const side = [1, -1].map((hand) => hand * SEES_GRILLE.aside).find((aside) => {
      const way = { x: -back.z * Math.sign(aside), y: 0, z: back.x * Math.sign(aside) };
      return !cast(behindAt, way, Math.abs(aside) + metres(0.4));
    }) ?? 0;
    const eye = { x: behindAt.x - back.z * side, y: from.y, z: behindAt.z + back.x * side };
    // A little down, at the grille's middle, so that what the camera looks at is on the floor beyond it.
    const [ex, ez] = [at.x - eye.x, at.z - eye.z];
    return { ...eye, yaw: Math.atan2(-ex, -ez), pitch: Math.atan2(at.y + metres(0.5) - eye.y, Math.hypot(ex, ez)) };
  };
  // Its foot and its middle, and both its sides, with nothing in the way: a pillar half across it will not do.
  const across = { x: Math.cos(yaw), z: -Math.sin(yaw) };
  const half = metres(0.6);
  const marks = [[0, 0.1], [0, 0.8], [-half, 0.8], [half, 0.8]];
  const isClear = (view: View) => marks.every(([side, up]) => {
    const to = { x: at.x + across.x * side - view.x, y: at.y + metres(up) - view.y, z: at.z + across.z * side - view.z };
    const far = Math.hypot(to.x, to.y, to.z);
    const hit = cast(view, { x: to.x / far, y: to.y / far, z: to.z / far }, far);
    return hit === undefined || hit.distance > far - metres(0.6);
  });
  const over = [...open.keys()].map((square) => {
    if (!open[square]) return undefined;
    const view = look(square);
    return isClear(view) ? view : undefined;
  });
  // Straight in front of it best, for it stands in the middle of a thick wall, and from aside the jambs hide it.
  const best = [...open.keys()].filter((square) => over[square])
    .map((square) => {
      const { x, z } = squareAt(floor, square);
      const far = Math.hypot(x - at.x, z - at.z);
      const aside = Math.abs(((x - at.x) * across.x + (z - at.z) * across.z) / Math.max(far, 0.01));
      return { square, off: Math.abs(far - SEES_GRILLE.far) + aside * 6 };
    })
    .sort((p, q) => p.off - q.off)[0];
  return best ? { view: over[best.square]!, isClear: true, over } : { view: look(Math.floor(floor.height / 2) * width + Math.floor(width / 2)), isClear: false, over };
}

/** Low behind the dog's shoulder on the square where it comes in, as far back as the room lets it. */
function closeTo(cast: ReturnType<typeof castIn>, floor: Pick<PushFloor, 'origin' | 'away' | 'right' | 'width'>, entry: number): View {
  const { origin, away, right } = floor;
  const at = { x: origin.x + right.x * entry * SQUARE, y: origin.y + CLOSE.high, z: origin.z + right.z * entry * SQUARE };
  const hit = cast(at, { x: -away.x, y: 0, z: -away.z }, CLOSE.back + metres(0.4));
  const back = Math.max(0, Math.min(CLOSE.back, (hit?.distance ?? Infinity) - metres(0.4)));
  return { x: at.x - away.x * back, y: at.y, z: at.z - away.z * back, yaw: Math.atan2(-away.x, -away.z), pitch: CLOSE.pitch };
}

/** The floor a castle has for a round and a seed, in `room` if one is named. The same castle, round and seed always give the same. */
export function pushFloorIn(storeys: Storeys, workRooms: WorkRooms, level: Level, round: Round, seed: number, inRoom?: string, grille?: Doorway): PushFloor | undefined {
  if (!level.cast) return undefined;
  // The rooms in an order that is the seed's alone, the kinds it suits best first, so that every round of one heist
  // looks along the same order, each from another place in it: rounds 1, 3 and 5 are not in one room where there are
  // rooms enough.
  const order = createRng((seed * 6113) ^ 0x51d0);
  const kindOf = (room: Room) => (workRooms.get(room.id)?.use === 'store room' ? 'store room' : room.kind);
  const rooms = storeys.plan.rooms
    .filter((room) => (inRoom === undefined ? KINDS.includes(kindOf(room)) : room.id === inRoom) && isRoom(room) && !room.openToSky)
    .map((room) => ({ room, worth: KINDS.indexOf(kindOf(room)) + order() * 1.5 }))
    .sort((p, q) => p.worth - q.worth)
    .slice(0, ROOMS_LOOKED_AT);
  // Each room tried with its own numbers, so that whether it has a floor does not hang on the rooms tried before it.
  const tried = (room: Room, size: readonly [number, number], own: Round) => tryRoom(storeys, level, room, own, seed, createRng((seed * 6113 + own * 3307 + [...room.id].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7)) ^ 0x51d0), size, grille);
  /** The first room in the order with a floor for a round, not one of `avoid` if another will do; its own size first. */
  const first = (own: Round, avoid: ReadonlySet<string>): PushFloor | undefined => {
    for (const size of ROUNDS.filter((one) => one <= own).reverse().map((one) => PUSH[one].size)) {
      let fallback: PushFloor | undefined;
      for (const { room } of rooms) {
        if (avoid.has(room.id) && fallback) continue;
        const floor = tried(room, size, own);
        if (!floor) continue;
        if (!avoid.has(room.id)) return floor;
        fallback = floor;
      }
      if (fallback) return fallback;
    }
    return undefined;
  };
  // Round 3 is not where round 1 was, and round 5 is where neither was, where the castle has rooms enough; the rounds
  // between avoid what the round before them avoided, and so are mostly where it was.
  if (inRoom !== undefined) return first(round, new Set());
  const avoid = new Set<string>();
  for (const odd of ROUNDS.filter((one) => one % 2 === 1 && one < round - (round % 2 === 0 ? 1 : 0))) {
    const room = first(odd, avoid)?.room;
    if (room) avoid.add(room);
  }
  return first(round, avoid);
}
