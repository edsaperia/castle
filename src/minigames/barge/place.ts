// A floor for Dog's barge: the castle's own chequered tiles (`src/grid/chequer.ts`), all of them that are clear in a hall,
// a tile a square, as far as its walls, its pillars and what stands in it. One of its doorways is the way out and has the
// barricade in it. In a heist that is the doorway her way goes on by.
// The stone is asked for all of it, so nothing here knows how a room was built.
import { chanceOf } from '../../castle/chance';
import type { DressedCastle } from '../../castle/dressCastle';
import { floorOf } from '../../castle/floorOf';
import { wayThrough } from '../../castle/measures';
import { isIndoors, type Storeys } from '../../castle/storeys';
import { isDarkTile, TILE, tileOver } from '../../grid/chequer';
import type { Room } from '../../floorplan/floorPlan';
import type { Vec } from '../../play/vec';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { Round } from '../frame';
import { cameraFor, joinedFrom, squareAt, type Stretch } from '../push/place';
import type { Way } from '../push/puzzle';
import { measuredFact } from '../roomFacts';

export interface BargeFloor {
  readonly room: string;
  readonly width: number;
  readonly height: number;
  readonly open: Uint8Array;
  /** How wide a square is, in grid units: a tile of the castle's. */
  readonly square: number;
  /** Whether the tile of its first square is a dark one. */
  readonly isDarkFirst: boolean;
  /** The tiles before the hall's other ways in, for everybody to be able to get from one to another. */
  readonly ways: readonly number[];
  /** The room beyond the way out. */
  readonly beyond?: string;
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

/** Rooms on either side of it: the one she came from, and the one she goes on to. Without them, any will do. */
export interface OnTheWay { readonly from?: string; readonly to?: string }

/** What is asked of a castle here. */
type Castle = Pick<DressedCastle, 'storeys' | 'workRooms'>;

const LEVEL = metres(0.06);
const CLEAR = metres(1.2);
/** So many tiles at least, and at most, joined to one another; and no more than so many across the picture, or into it. */
const TILES = { least: 17, most: 120, across: 17, deep: 11 } as const;
/** Of the tiles in line with the doorway, the last stands so far before its line, in tiles, or the one before it does. */
const STANDS_OFF = 0.4;
/** From her middle to her nose, in squares. */
const NOSE = 0.45;
const THROUGH = 1.5;
/** So many squares either side of the doorway's line, and in from it, are looked at. */
const [ASIDE, DEEP] = [16, 17];
const CLOSE = { back: metres(1.6), high: metres(1.3), pitch: -0.3 };
const INSIDE = metres(1.5);
const WALLS = metres(1.2);

/** Whether a room is a hall that has the chequered tiles. */
export const isChequered = ({ storeys: { plan }, workRooms }: Castle, room: Room): boolean => isIndoors(room) && floorOf(room, workRooms, chanceOf(plan.seed), plan) === 'Chequered tile floor';

/**
 * The floor of a hall, for one of its doorways. It stops now and then, for a page with pictures to draw. The barge and the
 * topple both ask for it, for every round: it is measured once for each room and way.
 */
export const findBargeFloor = (castle: Castle, level: Level, room: Room, way: OnTheWay = {}): Generator<void, BargeFloor | undefined> =>
  measuredFact(castle.storeys, level, room.id, `tiles from ${way.from ?? ''} to ${way.to ?? ''}`, () => measureFloor(castle, level, room, way));

function* measureFloor(castle: Castle, level: Level, room: Room, { from, to }: OnTheWay): Generator<void, BargeFloor | undefined> {
  if (!isChequered(castle, room)) return undefined;
  const { storeys } = castle;
  const own = new Set(room.cells);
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
    // Its middle is in the middle of a row of tiles, as every slanted one's is.
    const across = (mid.x * side.x + mid.z * side.z) / TILE;
    if (Math.abs(across - Math.round(across)) > 0.01 || Math.abs(Math.abs(out.x) - Math.SQRT1_2) > 0.01) continue;
    const height = (room.floor - 1) * 2;
    const y = level.surfaceBelow(mid.x - out.x * TILE * 1.5, mid.z - out.z * TILE * 1.5, height + metres(0.6), height - metres(1.2));
    if (y === undefined) continue;
    const isLevelAt = (x: number, z: number) => { const under = level.surfaceBelow(x, z, y + metres(0.5), y - metres(0.5)); return under !== undefined && Math.abs(under - y) < LEVEL; };
    /** Whether she fits, so far in from the doorway's line, on it. */
    const isClearLane = (inward: number) => {
      const [x, z] = [mid.x - out.x * inward, mid.z - out.z * inward];
      return isLevelAt(x, z) && !level.nearest(x, z, y + metres(0.1), y + metres(1), metres(0.32));
    };
    // The tiles in line with it, the first of them nearest it.
    const inward = (mid.x * out.x + mid.z * out.z) / TILE;
    let off = inward - Math.floor(inward);
    if (off < STANDS_OFF) off++;
    const middleAt = (u: number, v: number) => ({ x: mid.x + (side.x * u - out.x * (off + v)) * TILE, z: mid.z + (side.z * u - out.z * (off + v)) * TILE });
    const isClear = (u: number, v: number) => {
      const { x, z } = middleAt(u, v);
      let [best, nearest] = [Infinity, ''];
      for (const { id, centre: [ox, oy] } of nearby) {
        const far = (ox - x) ** 2 + (oy + z) ** 2;
        if (far < best) [best, nearest] = [far, id];
      }
      const q = TILE * 0.36;
      return own.has(nearest) && [[0, 0], [q, q], [-q, q], [q, -q], [-q, -q]].every(([a, b]) => isLevelAt(x + side.x * a + out.x * b, z + side.z * a + out.z * b))
        && !level.nearest(x, z, y + metres(0.08), y + CLEAR, TILE * 0.42);
    };
    // Nothing is to be in the doorway itself, and she comes up to it on a clear lane.
    if (!isClear(0, 0) && isClear(0, 1)) off++;
    if (!isClear(0, 0) || !isClear(0, 1)) continue;
    let isShut = false;
    for (let far = off * TILE; far > -metres(0.3) && !isShut; far -= metres(0.25)) isShut = !isClearLane(far);
    if (isShut) continue;
    const goesOn = [0.6, 1, 1.4].every((far) => isClearLane(-metres(far)));
    yield;
    // Every clear tile of the hall, and of those the ones that can be come to from the doorway's.
    const wide = 2 * ASIDE + 1;
    const clear = new Uint8Array(wide * DEEP);
    for (let v = 0; v < DEEP; v++) for (let u = -ASIDE; u <= ASIDE; u++) {
      if (isClear(u, v)) clear[v * wide + u + ASIDE] = 1;
      if ((v * wide + u) % 40 === 0) yield;
    }
    const joined = joinedFrom(clear, wide, DEEP, ASIDE);
    const tiles = [...joined.keys()].filter((i) => joined[i]).map((i): [number, number] => [(i % wide) - ASIDE, Math.floor(i / wide)]);
    if (tiles.length < TILES.least || tiles.length > TILES.most) continue;
    const [us, vs] = [tiles.map(([u]) => u), tiles.map(([, v]) => v)];
    const [left, right_, deep] = [Math.min(...us), Math.max(...us), Math.max(...vs) + 1];
    const breadth = right_ - left + 1;

    let best: { facing: 0 | 1 | 3; worth: number } | undefined;
    // The doorway ahead of the camera, to its right or to its left: never behind the near edge. The picture is wide, so the
    // floor should be; and straight ahead is best, and the right least, where the buttons are.
    for (const facing of [0, 1, 3] as const) {
      const [width, height] = facing === 0 ? [breadth, deep] : [deep, breadth];
      if (width > TILES.across || height > TILES.deep) continue;
      const worth = -Math.max(width / 2.1, height * 0.9) + (facing === 0 ? 0.8 : facing === 3 ? 0.4 : 0);
      if (!best || worth > best.worth) best = { facing, worth };
    }
    if (!best) continue;
    const { facing } = best;
    const [width, depth] = facing === 0 ? [breadth, deep] : [deep, breadth];
    /** A tile as a square of the board. */
    const squareOf = (u: number, v: number) => (facing === 0 ? (depth - 1 - v) * width + u - left : facing === 1 ? (right_ - u) * width + width - 1 - v : (u - left) * width + v);
    const open = new Uint8Array(width * depth);
    for (const [u, v] of tiles) open[squareOf(u, v)] = 1;
    const square = squareOf(0, 0);
    const right = facing === 0 ? side : facing === 1 ? out : { x: -out.x, z: -out.z };
    const away = { x: right.z, y: 0, z: -right.x };
    const first = facing === 0 ? middleAt(left, depth - 1) : facing === 1 ? middleAt(right_, width - 1) : middleAt(left, 0);
    const flat = { width, height: depth, open, square: TILE, origin: { ...first, y }, away, right: { ...right, y: 0 } };
    const cameFrom = comesIn && midOf(comesIn.edge);
    const distance = (one: number) => {
      const at = squareAt(flat, one);
      return cameFrom ? Math.hypot(at.x - cameFrom.x, at.z - cameFrom.z) : -Math.hypot(at.x - mid.x, at.z - mid.z);
    };
    const entry = [...open.keys()].filter((one) => open[one] && one !== square).reduce((a, b) => (distance(b) < distance(a) - 1e-6 ? b : a));
    // Before each of its other doorways, the nearest tile.
    const before = ways.filter((one) => one !== way).flatMap((one) => {
      const { x, z } = midOf(one.edge);
      const near = [...open.keys()].filter((square) => open[square]).map((square) => { const at = squareAt(flat, square); return { square, far: Math.hypot(at.x - x, at.z - z) }; }).reduce((a, b) => (b.far < a.far ? b : a));
      return near.far < TILE * 1.6 ? [near.square] : [];
    });
    const beyond = storeys.plan.rooms.find((one) => one !== room && one.floor === room.floor && way.between.some((cell) => !own.has(cell) && one.cells.includes(cell)));
    return seen({
      room: room.id, ...flat, ways: [...new Set(before)], ...(beyond && { beyond: beyond.id }), isDarkFirst: isDarkTile(...tileOver([first.x, -first.z])), entry, extent: extentOf(flat, room, storeys), camera: undefined!, close: undefined!,
      door: { square, way: facing, at: { x: mid.x, y, z: mid.z }, wide: wayThrough(way.kind === 'arcade' ? 'arcade' : 'doorway', long).width, gap: Math.max(0, off - NOSE), through: goesOn ? THROUGH : 0.4 },
    });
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
  const [c, r] = [(width - 1) / 2 * TILE, (height - 1) / 2 * TILE];
  const at = squareAt(floor, entry);
  const close = { x: at.x - away.x * CLOSE.back, y: at.y + CLOSE.high, z: at.z - away.z * CLOSE.back, yaw: Math.atan2(-away.x, -away.z), pitch: CLOSE.pitch };
  return { ...floor, camera: { ...camera, sightFrom: { x: origin.x + right.x * c + away.x * r, y: origin.y + INSIDE, z: origin.z + right.z * c + away.z * r } }, close };
}

/** One anywhere in a castle, for a round and a seed: in `inRoom` if one is named, and in none of `not`. The first round has a small hall, if there is one. */
export function* anyBargeFloor(castle: Castle, level: Level, round: Round, seed: number, inRoom?: string, not?: ReadonlySet<string>): Generator<void, BargeFloor | undefined> {
  const rng = createRng((seed * 6151) ^ 0x2c9);
  const rooms = castle.storeys.plan.rooms.filter((room) => (inRoom === undefined ? !not?.has(room.id) && isChequered(castle, room) : room.id === inRoom)).map((room) => ({ room, order: rng() })).sort((a, b) => a.order - b.order);
  const wants = SUITS[round];
  let nearest: { floor: BargeFloor; off: number } | undefined;
  for (const { room } of rooms) {
    const floor = yield* findBargeFloor(castle, level, room);
    if (!floor) continue;
    const off = Math.abs(Math.log(floor.open.reduce((sum, one) => sum + one, 0) / wants));
    if (off < 0.3) return floor;
    if (!nearest || off < nearest.off) nearest = { floor, off };
  }
  return nearest?.floor;
}
/** About so many tiles suit each round. */
const SUITS: Readonly<Record<Round, number>> = { 1: 32, 2: 38, 3: 46, 4: 56, 5: 64 };
