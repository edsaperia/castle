// A polished floor for Dog's barge, found in any castle: squares of about a metre laid over a room's own floor, square to
// one of its doorways, which is the way out and has the barricade in it. In a heist that is the doorway her way goes on by.
// The stone is asked for all of it, so nothing here knows how a room was built.
import type { DressedCastle } from '../../castle/dressCastle';
import { wayThrough } from '../../castle/measures';
import { isIndoors, type Storeys } from '../../castle/storeys';
import type { Room } from '../../floorplan/floorPlan';
import type { Vec } from '../../play/vec';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { ROUNDS, type Round } from '../frame';
import { SQUARE } from '../push/measures';
import { cameraFor, joinedFrom, squareAt, type Stretch } from '../push/place';
import type { Way } from '../push/puzzle';
import { BARGE } from './measures';

export interface BargeFloor {
  readonly room: string;
  readonly width: number;
  readonly height: number;
  readonly open: Uint8Array;
  /** Where Dog begins: the square nearest the way she came in by. */
  readonly entry: number;
  readonly origin: Vec;
  readonly right: Vec;
  readonly away: Vec;
  readonly extent: Stretch;
  readonly camera: View;
  /** Behind her as she comes in, where the camera rises from. */
  readonly close: View;
  readonly door: {
    readonly square: number;
    readonly way: Way;
    /** The middle of the doorway's foot, and how wide it is, in grid units. */
    readonly at: Vec;
    readonly wide: number;
    /** From the last square's middle to where her nose is at the barricade, in squares; and how far she goes on beyond it. */
    readonly gap: number;
    readonly through: number;
  };
}

/** How many squares across and along each round's floor is. */
export type SizeOf = (round: Round) => readonly [number, number];
/** Rooms on either side of it: the one she came from, and the one she goes on to. Without them, any will do. */
export interface OnTheWay { readonly from?: string; readonly to?: string }

const LEVEL = metres(0.06);
const CLEAR = metres(1.2);
/** At least so much of the squares laid must be clear and joined. */
const ENOUGH = 0.62;
/** The nearest row's middle is this far from the doorway's own line, in squares: as near as is clear. */
const STANDS_OFF = [0.7, 0.95, 1.2, 1.45, 1.7] as const;
/** From her middle to her nose, in squares. */
const NOSE = 0.45;
const THROUGH = 1.5;
/** So many squares either side of the doorway's line, and in from it, are looked at. */
const [ASIDE, DEEP] = [10, 11];
const CLOSE = { back: metres(1.6), high: metres(1.3), pitch: -0.3 };
const INSIDE = metres(1.5);
const WALLS = metres(1.2);
const KINDS: ReadonlySet<Room['kind']> = new Set(['chamber', 'corridor', 'storeRoom', 'cellar', 'crypt', 'gateHall', 'greatHall', 'destinationRoom', 'topRoom', 'cloister'] as Room['kind'][]);

/** The floor a room has for a round, or for an easier one if that is all it has. It stops now and then, for a page with pictures to draw. */
export function* findBargeFloor(storeys: Storeys, level: Level, round: Round, room: Room, { from, to }: OnTheWay = {}, sizeOf: SizeOf = (one) => BARGE[one].size): Generator<void, BargeFloor | undefined> {
  if (!isIndoors(room) || !KINDS.has(room.kind)) return undefined;
  const own = new Set(room.cells);
  const least = sizeOf(1);
  // A cell is some 20 m², so a room of one or two has not the floor.
  if (room.cells.length < 3) return undefined;
  const cellsOf = (id: string | undefined) => (id === undefined ? undefined : new Set(storeys.plan.rooms.find((one) => one.id === id)?.cells));
  const [back, on] = [cellsOf(from), cellsOf(to)];
  const ways = storeys.plan.openings.filter(({ floor, kind, between }) => floor === room.floor && kind !== 'open' && between.some((cell) => own.has(cell)) && !between.every((cell) => own.has(cell)));
  const leads = (between: readonly string[], cells: Set<string> | undefined) => cells !== undefined && between.some((cell) => cells.has(cell) && !own.has(cell));
  const midOf = ([[px, py], [qx, qy]]: readonly [readonly [number, number], readonly [number, number]]) => ({ x: (px + qx) / 2, z: -(py + qy) / 2 });
  const comesIn = ways.find(({ between }) => leads(between, back));
  const nearby = [...storeys.cells.values()].filter(({ centre: [x, y] }) => room.cells.some((id) => { const [cx, cy] = storeys.cells.get(id)!.centre; return Math.hypot(cx - x, cy - y) < 3.6; }));

  for (const way of ways) {
    if (to !== undefined ? !leads(way.between, on) : way === comesIn) continue;
    yield;
    const mid = midOf(way.edge);
    const [[px, py], [qx, qy]] = way.edge;
    const long = Math.hypot(qx - px, qy - py);
    let out = { x: (qy - py) / long, z: (qx - px) / long };
    const [cx, cy] = storeys.cells.get(way.between.find((cell) => own.has(cell))!)!.centre;
    if ((mid.x - cx) * out.x + (mid.z + cy) * out.z < 0) out = { x: -out.x, z: -out.z };
    // To the right of one who looks out through it.
    const side = { x: -out.z, z: out.x };
    const height = (room.floor - 1) * 2;
    const y = level.surfaceBelow(mid.x - out.x * SQUARE * 1.5, mid.z - out.z * SQUARE * 1.5, height + metres(0.6), height - metres(1.2));
    if (y === undefined) continue;
    const isLevelAt = (x: number, z: number) => { const under = level.surfaceBelow(x, z, y + metres(0.5), y - metres(0.5)); return under !== undefined && Math.abs(under - y) < LEVEL; };
    /** Whether she fits, so far in from the doorway's line, on it. */
    const isClearLane = (inward: number) => {
      const [x, z] = [mid.x - out.x * inward, mid.z - out.z * inward];
      return isLevelAt(x, z) && !level.nearest(x, z, y + metres(0.1), y + metres(1), metres(0.32));
    };
    let gapRow: number | undefined;
    let clear = new Map<string, boolean>();
    const isClear = (u: number, v: number, off: number) => {
      const key = `${u},${v}`;
      let known = clear.get(key);
      if (known === undefined) {
        const [x, z] = [mid.x + (side.x * u - out.x * (off + v)) * SQUARE, mid.z + (side.z * u - out.z * (off + v)) * SQUARE];
        let [best, nearest] = [Infinity, ''];
        for (const { id, centre: [ox, oy] } of nearby) {
          const far = (ox - x) ** 2 + (oy + z) ** 2;
          if (far < best) [best, nearest] = [far, id];
        }
        const q = SQUARE * 0.4;
        known = own.has(nearest) && [[0, 0], [q, q], [-q, q], [q, -q], [-q, -q]].every(([a, b]) => isLevelAt(x + side.x * a + out.x * b, z + side.z * a + out.z * b))
          && !level.nearest(x, z, y + metres(0.08), y + CLEAR, SQUARE * 0.46);
        clear.set(key, known);
      }
      return known;
    };
    for (const off of STANDS_OFF) {
      clear = new Map();
      // She comes up to it on a clear lane of a few squares at least.
      if (isClear(0, 0, off) && isClear(0, 1, off) && isClear(0, 2, off)) { gapRow = off; break; }
    }
    if (gapRow === undefined) continue;
    const off = gapRow;
    let isShut = false;
    for (let inward = off * SQUARE; inward > -metres(0.3) && !isShut; inward -= metres(0.25)) isShut = !isClearLane(inward);
    if (isShut) continue;
    const goesOn = [0.6, 1, 1.4].every((far) => isClearLane(-metres(far)));
    yield;
    let looked = 0;
    for (let v = 0; v < DEEP; v++) for (let u = -ASIDE; u <= ASIDE; u++) {
      isClear(u, v, off);
      if (++looked % 40 === 0) yield;
    }

    for (const size of ROUNDS.filter((one) => one <= round).reverse().map(sizeOf).concat([[6, 4], [5, 4], [7, 3]])) {
      let best: { floor: BargeFloor; worth: number } | undefined;
      const [width, depth] = size;
      // The doorway ahead of the camera, to its right or to its left: never behind the near edge.
      for (const facing of [0, 1, 3] as const) {
        const [along, slides] = facing === 0 ? [depth, width] : [width, depth];
        if (along < least[1] - 1) continue;
        for (let slide = 0; slide < slides; slide++) {
          /** A square of the board, on the doorway's own lattice. */
          const onLattice = (column: number, row: number): [number, number] => (facing === 0 ? [column - slide, depth - 1 - row] : facing === 1 ? [slide - row, width - 1 - column] : [row - slide, column]);
          const open = new Uint8Array(width * depth);
          for (let row = 0; row < depth; row++) for (let column = 0; column < width; column++) {
            const [u, v] = onLattice(column, row);
            open[row * width + column] = clear.get(`${u},${v}`) ? 1 : 0;
          }
          const square = facing === 0 ? (depth - 1) * width + slide : facing === 1 ? slide * width + width - 1 : slide * width;
          const joined = joinedFrom(open, width, depth, square);
          const count = joined.reduce((sum, one) => sum + one, 0);
          // Straight ahead is best, and the right least: the buttons are there.
          const worth = count - Math.abs(slide - (slides - 1) / 2) * 0.1 + (facing === 0 ? 1.5 : facing === 3 ? 1 : 0);
          if (count < ENOUGH * width * depth || (best && worth <= best.worth)) continue;
          const right = facing === 0 ? side : facing === 1 ? out : { x: -out.x, z: -out.z };
          const away = { x: right.z, y: 0, z: -right.x };
          const [u, v] = onLattice(0, 0);
          const origin = { x: mid.x + (side.x * u - out.x * (off + v)) * SQUARE, y, z: mid.z + (side.z * u - out.z * (off + v)) * SQUARE };
          const flat = { width, height: depth, open: joined, origin, away, right: { ...right, y: 0 } };
          const squares = [...joined.keys()].filter((one) => joined[one] && one !== square);
          const cameFrom = comesIn && midOf(comesIn.edge);
          const distance = (one: number) => {
            const at = squareAt(flat, one);
            return cameFrom ? Math.hypot(at.x - cameFrom.x, at.z - cameFrom.z) : -Math.hypot(at.x - mid.x, at.z - mid.z);
          };
          const entry = squares.reduce((a, b) => (distance(b) < distance(a) - 1e-6 ? b : a));
          best = { worth, floor: { room: room.id, ...flat, entry, extent: extentOf(flat, room, storeys), camera: undefined!, close: undefined!, door: { square, way: facing, at: { x: mid.x, y, z: mid.z }, wide: wayThrough(way.kind === 'arcade' ? 'arcade' : 'doorway', long).width, gap: Math.max(0, off - NOSE), through: goesOn ? THROUGH : 0.4 } } };
        }
      }
      if (best) return seen(best.floor);
      yield;
    }
  }
  return undefined;
}

/** The room's own plan, with its walls, on the floor's plane. */
function extentOf({ origin, right, away }: Pick<BargeFloor, 'origin' | 'right' | 'away'>, room: Room, storeys: Storeys): Stretch {
  const corners = room.cells.flatMap((id) => storeys.cells.get(id)!.sides.map(({ from: [x, y] }) => ({ x: x - origin.x, z: -y - origin.z })));
  const [us, vs] = [corners.map(({ x, z }) => x * right.x + z * right.z), corners.map(({ x, z }) => x * away.x + z * away.z)];
  return { left: Math.min(...us) - WALLS / 2, right: Math.max(...us) + WALLS / 2, near: Math.min(...vs) - WALLS / 2, far: Math.max(...vs) + WALLS / 2 };
}

/** With its cameras: high over all of it and the doorway, and low behind her as she comes in. */
function seen(floor: BargeFloor): BargeFloor {
  const { origin, right, away, width, height, door, entry } = floor;
  const camera = cameraFor(floor, [door.at, { ...door.at, y: door.at.y + metres(1.6) }]);
  const [c, r] = [(width - 1) / 2 * SQUARE, (height - 1) / 2 * SQUARE];
  const at = squareAt(floor, entry);
  const close = { x: at.x - away.x * CLOSE.back, y: at.y + CLOSE.high, z: at.z - away.z * CLOSE.back, yaw: Math.atan2(-away.x, -away.z), pitch: CLOSE.pitch };
  return { ...floor, camera: { ...camera, sightFrom: { x: origin.x + right.x * c + away.x * r, y: origin.y + INSIDE, z: origin.z + right.z * c + away.z * r } }, close };
}

/** One anywhere in a castle, for a round and a seed: in `inRoom` if one is named. */
export function* anyBargeFloor({ storeys }: Pick<DressedCastle, 'storeys'>, level: Level, round: Round, seed: number, inRoom?: string, sizeOf: SizeOf = (one) => BARGE[one].size): Generator<void, BargeFloor | undefined> {
  const rng = createRng((seed * 6151) ^ 0x2c9);
  const rooms = storeys.plan.rooms.filter((room) => (inRoom === undefined ? room.cells.length >= 4 && KINDS.has(room.kind) : room.id === inRoom)).map((room) => ({ room, order: rng() })).sort((a, b) => a.order - b.order);
  let small: BargeFloor | undefined;
  for (const { room } of rooms) {
    const floor = yield* findBargeFloor(storeys, level, round, room, {}, sizeOf);
    if (!floor) continue;
    if (floor.width * floor.height >= sizeOf(round)[0] * sizeOf(round)[1]) return floor;
    if (!small || floor.width * floor.height > small.width * small.height) small = floor;
  }
  return small;
}
