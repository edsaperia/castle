// A floor for Dog's push, found in any castle: squares of about a metre laid over a store room's, a cellar's or a hall's
// floor, those that are clear of walls, pillars and furniture, and a place for the camera above the near end that sees
// them all. The stone is asked for all of it, so nothing here knows how a room was built.
import type { Storeys } from '../../castle/storeys';
import { isRoom } from '../../castle/storeys';
import type { Lamp } from '../../castle/lamps';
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
  readonly camera: View;
}

/** The rooms it suits, the best first. */
const KINDS: readonly (Room['kind'] | 'store room')[] = ['storeRoom', 'cellar', 'store room', 'crypt', 'gateHall', 'greatHall', 'destinationRoom', 'chamber'];
/** Clear floor is within so much of the floor's height, and nothing stands on it up to so high. */
const LEVEL = metres(0.06);
const CLEAR = metres(1.3);
/** At least so much of the squares laid must be clear, and joined to where the dog comes in. */
const ENOUGH = 0.72;
/** The camera: how high over the floor, and how far back from the near row, to try. */
/** As high as the ceiling lets it, less a little, and no higher than this; no lower than the last. */
const HIGHEST = metres(7);
const LOWEST = metres(2.6);
const BACK = [3.6, 3, 2.4, 1.8, 1.2, 0.6];

/** So many rooms with a floor are compared. */
const ROOMS_TRIED = 5;

/** The four ways a floor can be laid: the way its rows go, away from the camera, and its columns to the right of that. */
const LAYS: readonly { away: Vec; right: Vec }[] = [
  { away: { x: 0, y: 0, z: -1 }, right: { x: 1, y: 0, z: 0 } },
  { away: { x: 1, y: 0, z: 0 }, right: { x: 0, y: 0, z: 1 } },
  { away: { x: 0, y: 0, z: 1 }, right: { x: -1, y: 0, z: 0 } },
  { away: { x: -1, y: 0, z: 0 }, right: { x: 0, y: 0, z: -1 } },
];

/** Where a square's middle is. */
export const squareAt = (floor: Pick<PushFloor, 'origin' | 'right' | 'away' | 'width'>, square: number): Vec => {
  const [column, row] = [square % floor.width, Math.floor(square / floor.width)];
  return {
    x: floor.origin.x + (floor.right.x * column + floor.away.x * row) * SQUARE,
    y: floor.origin.y,
    z: floor.origin.z + (floor.right.z * column + floor.away.z * row) * SQUARE,
  };
};

function tryRoom(storeys: Storeys, level: Level, room: Room, round: Round, seed: number, rng: Rng, isLoose: boolean, size: readonly [number, number], hangers: readonly Hanger[]): PushFloor | undefined {
  const cast = castIn(level);
  const height = (room.floor - 1) * 2;
  const cells = room.cells.map((id) => storeys.cells.get(id)!.centre);
  const others = [...storeys.cells.values()].map(({ id, centre }) => ({ id, centre }));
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
  const clear = new Uint8Array(across * along);
  for (let j = 0; j < along; j++) {
    for (let i = 0; i < across; i++) {
      const { x, z } = at(i, j);
      // In this room's cells, by the nearest cell's middle.
      let [best, nearest] = [Infinity, ''];
      for (const { id, centre: [cx, cy] } of others) {
        const far = (cx - x) ** 2 + (cy + z) ** 2;
        if (far < best) [best, nearest] = [far, id];
      }
      if (!inRoom.has(nearest)) continue;
      const q = SQUARE * 0.4;
      const isLevel = [[0, 0], [q, q], [-q, q], [q, -q], [-q, -q]].every(([dx, dz]) => {
        const floor = level.surfaceBelow(x + dx, z + dz, y + metres(0.5), y - metres(0.5));
        return floor !== undefined && Math.abs(floor - y) < LEVEL;
      });
      if (isLevel && !level.nearest(x, z, y + metres(0.08), y + CLEAR, SQUARE * 0.48)) clear[j * across + i] = 1;
    }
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
    const floor = { width, height: depth, origin, away, right, open: joined };
    const found = cameraFor(level, cast, floor, isLoose, hangers);
    if (!found || !found.seen[entry]) continue;
    const played = joinedFrom(found.seen, width, depth, entry);
    if (played.reduce((sum, one) => sum + one, 0) < ENOUGH * width * depth * 0.9) continue;
    return { round, seed, room: room.id, width, height: depth, open: played, entry, origin, right, away, camera: found.view };
  }
  return undefined;
}

/** What hangs in a room and is not in the level, but hides what is behind it: a chandelier, as a ball. */
export interface Hanger { readonly x: number; readonly y: number; readonly z: number; readonly radius: number }

/** The castle's chandeliers, each as a ball round its candles and arms. */
export const hangersOf = (lamps: readonly Lamp[]): Hanger[] => lamps
  .filter(({ kind }) => kind === 'Chandelier')
  .map(({ at: [x, y, z] }) => ({ x, y: z - metres(0.6), z: -y, radius: metres(1) }));

/** Whether a line from `from` along `unit`, `far` long, passes through a ball. */
function passesBy(from: Vec, unit: Vec, far: number, { x, y, z, radius }: Hanger): boolean {
  const [dx, dy, dz] = [x - from.x, y - from.y, z - from.z];
  const along = Math.max(0, Math.min(far, dx * unit.x + dy * unit.y + dz * unit.z));
  return Math.hypot(dx - unit.x * along, dy - unit.y * along, dz - unit.z * along) < radius;
}

/** The squares of `open` that can be walked to from `from`. */
function joinedFrom(open: Uint8Array, width: number, height: number, from: number): Uint8Array {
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

/** How wide the picture is for its height, at least: a phone held sideways is wider still, a tablet about so. */
const WIDE = 1.75;
/**
 * Where on the picture the floor may be, as shares of half its height from its middle: below the task and the words at its
 * top, and out of its two lower corners, where the stick, the button and the small buttons are. Looser where nothing fits.
 */
const FRAME = {
  tight: { top: 0.6, foot: -0.94, side: WIDE * 0.96, corner: 1.2, cornerTop: -0.08 },
  loose: { top: 0.78, foot: -0.97, side: WIDE * 0.98, corner: 1.4, cornerTop: -0.35 },
} as const;

/**
 * The pitch at which every point is in the picture, within `FRAME`, with the most room to spare; undefined if there is none.
 */
function framing(eye: Vec, yaw: number, points: readonly Vec[], half: number, isLoose: boolean): number | undefined {
  const frame = isLoose ? FRAME.loose : FRAME.tight;
  const tan = Math.tan(half);
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  let best: { pitch: number; room: number } | undefined;
  for (let pitch = -1.4; pitch <= -0.3; pitch += 0.02) {
    const [ps, pc] = [Math.sin(pitch), Math.cos(pitch)];
    let room = Infinity;
    for (const { x, y, z } of points) {
      const [dx, dy, dz] = [x - eye.x, y - eye.y, z - eye.z];
      // Into the camera's own frame: right, up and ahead; then on to the picture.
      const right = dx * cos - dz * sin;
      const level = -dx * sin - dz * cos;
      const ahead = level * pc + dy * ps;
      const up = dy * pc - level * ps;
      if (ahead <= 0.05) {
        room = -Infinity;
        break;
      }
      const [across, high] = [right / ahead / tan, up / ahead / tan];
      const inCorner = Math.max(frame.corner - Math.abs(across), high - frame.cornerTop);
      room = Math.min(room, frame.top - high, high - frame.foot, frame.side - Math.abs(across), inCorner);
    }
    if (room >= 0 && (!best || room > best.room)) best = { pitch, room };
  }
  return best?.pitch;
}

/** A place above the near end that sees all the floor, under the ceiling and clear of the walls; undefined if there is none. */
function cameraFor(level: Level, cast: ReturnType<typeof castIn>, floor: Pick<PushFloor, 'width' | 'height' | 'origin' | 'away' | 'right' | 'open'>, isLoose: boolean, hangers: readonly Hanger[]): { view: View; seen: Uint8Array } | undefined {
  const { width, height, origin, away, right, open } = floor;
  const point = (column: number, row: number, up = 0) => ({
    x: origin.x + (right.x * column + away.x * row) * SQUARE,
    y: origin.y + up,
    z: origin.z + (right.z * column + away.z * row) * SQUARE,
  });
  const middle = (width - 1) / 2;
  const yaw = Math.atan2(-away.x, -away.z);
  const corners: Vec[] = [];
  for (let square = 0; square < open.length; square++) {
    if (!open[square]) continue;
    const [column, row] = [square % width, Math.floor(square / width)];
    for (const [dc, dr] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) corners.push(point(column + dc, row + dr));
    // The dog standing on the far row, up to its middle, and the crates there.
    if (row === height - 1) corners.push(point(column, row, metres(0.9)));
  }
  const half = (FIELD_OF_VIEW * Math.PI) / 360;
  // How high the room is over the near end of the floor, where the camera goes.
  const under = point(middle, 0, metres(0.3));
  const ceiling = (cast(under, { x: 0, y: 1, z: 0 }, HIGHEST + metres(1))?.distance ?? HIGHEST + metres(1)) + metres(0.3);
  const highs: number[] = [];
  for (let high = Math.min(HIGHEST, ceiling - metres(0.5)); high >= LOWEST; high -= metres(0.4)) highs.push(high);
  for (const high of highs) {
    for (const back of BACK) {
      const eye = point(middle, -back, high);
      if (level.nearest(eye.x, eye.z, eye.y - metres(0.3), eye.y + metres(0.3), metres(0.35))) continue;
      // Not through a wall from the floor's own near end, and not up in the vault.
      const from = point(middle, 0, high);
      const to = { x: eye.x - from.x, y: 0, z: eye.z - from.z };
      const far = Math.hypot(to.x, to.z);
      if (far > 0 && cast(from, { x: to.x / far, y: 0, z: to.z / far }, far + metres(0.2))) continue;
      if (cast(eye, { x: 0, y: 1, z: 0 }, metres(0.3))) continue;
      // Every corner of every square on the floor, and the tops of crates on the far row, in the picture, clear of the words
      // at its top and the buttons at its foot: the camera's pitch with the most room to spare.
      const pitch = framing(eye, yaw, corners, half, isLoose);
      if (pitch === undefined) continue;
      // Every square in sight, at the height of a crate's middle and of its top: a pillar outside the floor can hide it.
      const isSeen = (column: number, row: number, up: number) => {
        const at = point(column, row, up);
        const way = { x: at.x - eye.x, y: at.y - eye.y, z: at.z - eye.z };
        const size = Math.hypot(way.x, way.y, way.z);
        const unit = { x: way.x / size, y: way.y / size, z: way.z / size };
        return !cast(eye, unit, size - metres(0.25)) && !hangers.some((hanger) => passesBy(eye, unit, size, hanger));
      };
      // What it cannot see is not played on: it is stone, for the puzzle. Too much of that, and this place will not do.
      const seen = new Uint8Array(open.length);
      let hidden = 0;
      for (let square = 0; square < open.length; square++) {
        if (!open[square]) continue;
        const [column, row] = [square % width, Math.floor(square / width)];
        if (isSeen(column, row, metres(0.4)) && isSeen(column, row, metres(0.8))) seen[square] = 1;
        else hidden++;
      }
      if (hidden > open.length * (isLoose ? 0.2 : 0.08)) continue;
      return { view: { ...eye, yaw, pitch }, seen };
    }
  }
  return undefined;
}

/** The floor a castle has for a round and a seed, in `room` if one is named. The same castle, round and seed always give the same. */
export function pushFloorIn(storeys: Storeys, workRooms: WorkRooms, level: Level, round: Round, seed: number, inRoom?: string, hangers: readonly Hanger[] = []): PushFloor | undefined {
  if (!level.cast) return undefined;
  const rng = createRng((seed * 6113 + round * 3307) ^ 0x51d0);
  const kindOf = (room: Room) => (workRooms.get(room.id)?.use === 'store room' ? 'store room' : room.kind);
  const rooms = storeys.plan.rooms
    .filter((room) => (inRoom === undefined ? KINDS.includes(kindOf(room)) : room.id === inRoom) && isRoom(room) && !room.openToSky)
    .map((room) => ({ room, worth: KINDS.indexOf(kindOf(room)) + rng() * 1.5 }))
    .sort((p, q) => p.worth - q.worth);
  // Of the first few rooms that have one, the one with the clearest floor and the camera highest over it: pillars and
  // furniture hide the squares behind them, and a low camera makes the far rows small.
  // The round's own size first, then smaller ones, where a castle has no room for it.
  const sizes = ROUNDS.filter((one) => one <= round).reverse().map((one) => PUSH[one].size);
  let best: { floor: PushFloor; worth: number } | undefined;
  for (const size of sizes) {
    for (const isLoose of [false, true]) {
      let found = 0;
      for (const { room } of rooms.slice(0, 16)) {
        const floor = tryRoom(storeys, level, room, round, seed, rng, isLoose, size, hangers);
        if (!floor) continue;
        const clear = floor.open.reduce((sum, one) => sum + one, 0) / floor.open.length;
        const worth = clear * 10 + (floor.camera.y - floor.origin.y) * 2 - KINDS.indexOf(kindOf(room)) * 0.2;
        if (!best || worth > best.worth) best = { floor, worth };
        if (++found >= ROOMS_TRIED) break;
      }
      if (best) return best.floor;
    }
  }
  return best?.floor;
}
