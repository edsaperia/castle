// Where in a castle there is a trap floor: on the large square flagstones that some of its chambers and destination rooms
// are laid with as the castle is dressed (`src/castle/slabs.ts`), and on those very stones. It is crossed from its left to
// its right. Plain data, in the drawing's coordinates.
import type { OpenCastle } from '../../castle/createCastle';
import { chanceOf } from '../../castle/chance';
import { floorOf } from '../../castle/floorOf';
import { SLAB, slabAt, slabMiddle, SLAB_WAYS } from '../../castle/slabs';
import { isIndoors } from '../../castle/storeys';
import type { Room } from '../../floorplan/floorPlan';
import { castIn } from '../../play/bolts';
import type { View } from '../../player/walk';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { ROUNDS, type Round } from '../frame';
import { cameraFor, joinedFrom } from '../push/place';
import { factOf } from '../roomFacts';
import type { Board } from './floor';
import { STONE, TRAP } from './measures';

interface Way { readonly x: number; readonly z: number }
interface Stretch { readonly left: number; readonly right: number; readonly near: number; readonly far: number }
/** The board on the room's floor: the middle of the stone in its near left corner, the ways its columns and its rows go, and the room's own plan along those from there. */
export interface TrapGround {
  readonly room: string;
  readonly origin: { readonly x: number; readonly y: number; readonly z: number };
  readonly right: Way;
  readonly away: Way;
  readonly extent: Stretch;
  /** High over the floor, with all of the board in the picture. */
  readonly camera: View;
}
export interface TrapPlace { readonly ground: TrapGround; readonly board: Board }

/** Mouse's own height, under which a stone has to be clear; and how level with the rest it has to be. */
const HEAD = metres(1.2);
const LEVEL = metres(0.05);
/** Nothing stands so near a stone's middle: a column's foot where four stones meet is on all of them. */
const REACH = SLAB * 0.6;
/** Of a board's stones, at least so many have to be there and to be come to. */
const ENOUGH = 0.8;
/** The room's plan is this much larger than its stones, for its walls. */
const WALLS = metres(1.4);
/** Behind Mouse's shoulder: so far back at most, so high, and looking down so much. */
const CLOSE = { back: metres(1.8), high: metres(1.25), pitch: -0.32 } as const;
/** A room of fewer cells is too small for any board; and no more of the others than this are looked at. */
const [LEAST_CELLS, ROOMS_LOOKED_AT] = [3, 40];

/** The middle of a stone, by its column and row on the board, which may be between two. */
export function stoneAt({ origin, right, away }: Pick<TrapGround, 'origin' | 'right' | 'away'>, column: number, row: number): { x: number; y: number; z: number } {
  return { x: origin.x + (right.x * column + away.x * row) * STONE, y: origin.y, z: origin.z + (right.z * column + away.z * row) * STONE };
}

/** The stone at a place on the floor, if one is there. */
export function stoneOn({ origin, right, away }: TrapGround, { wide, high, open }: Board, { x, z }: { x: number; z: number }): number | undefined {
  const [dx, dz] = [x - origin.x, z - origin.z];
  const [column, row] = [Math.round((dx * right.x + dz * right.z) / STONE), Math.round((dx * away.x + dz * away.z) / STONE)];
  const stone = row * wide + column;
  return column >= 0 && row >= 0 && column < wide && row < high && open[stone] ? stone : undefined;
}

type Castle = Pick<OpenCastle, 'dressed' | 'level'>;

/** Whether a room's floor is of those stones. */
const hasSlabs = ({ storeys, workRooms }: Castle['dressed'], room: Room) => isIndoors(room) && floorOf(room, workRooms, chanceOf(storeys.plan.seed)) === 'Slab floor';

/** The stones of a room that are whole and clear, as columns and rows of the castle's lattice: measured once for each room. */
const clearIn = (castle: Castle, room: Room) => factOf(castle.dressed.storeys, castle.level, room.id, 'clear slabs', () => measureClear(castle, room));

function measureClear({ dressed: { storeys }, level }: Castle, room: Room): { y: number; from: readonly [number, number]; wide: number; high: number; clear: Uint8Array; inside: Uint8Array } | undefined {
  const own = new Set(room.cells);
  const corners = room.cells.flatMap((id) => storeys.cells.get(id)!.cell.outline.map(slabAt));
  const [columns, rows] = [corners.map(([column]) => column), corners.map(([, row]) => row)];
  const from = [Math.min(...columns), Math.min(...rows)] as const;
  const [wide, high] = [Math.max(...columns) - from[0] + 1, Math.max(...rows) - from[1] + 1];
  const height = (room.floor - 1) * 2;
  const [cx, cy] = storeys.cells.get(room.cells[0])!.centre;
  const y = level.surfaceBelow(cx, -cy, height + metres(0.6), height - metres(0.6));
  if (y === undefined) return undefined;
  const [clear, inside] = [new Uint8Array(wide * high), new Uint8Array(wide * high)];
  const [[ax, ay], [bx, by]] = SLAB_WAYS;
  const reach = SLAB * 0.47;
  for (let row = 0; row < high; row++) for (let column = 0; column < wide; column++) {
    const [px, py] = slabMiddle(from[0] + column, from[1] + row);
    if (!([[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const).every(([a, b]) => own.has(storeys.cellAt(px + (ax * a + bx * b) * reach, py + (ay * a + by * b) * reach) ?? ''))) continue;
    inside[row * wide + column] = 1;
    const at = level.surfaceBelow(px, -py, y + metres(0.5), y - metres(0.5));
    if (at !== undefined && Math.abs(at - y) < LEVEL && !level.nearest(px, -py, y + metres(0.08), y + HEAD, REACH)) clear[row * wide + column] = 1;
  }
  return { y, from, wide, high, clear, inside };
}

/** The four ways a board can lie on the lattice: how many columns and rows of the lattice a step to the right and a step away are. */
const LAYS = [[[1, 0], [0, 1]], [[0, 1], [-1, 0]], [[-1, 0], [0, -1]], [[0, -1], [1, 0]]] as const;

/** The best board of a size in a room: as many of its stones there as can be, all joined to where Mouse begins, with a way out at the far side. */
function boardIn(castle: Castle, room: Room, [wide, high]: readonly [number, number], seed: number): TrapPlace | undefined {
  const found = clearIn(castle, room);
  if (!found || found.clear.reduce((sum, one) => sum + one, 0) < ENOUGH * wide * high) return undefined;
  const { y, from, clear } = found;
  const isClear = (column: number, row: number) => column >= 0 && row >= 0 && column < found.wide && row < found.high && clear[row * found.wide + column] === 1;
  const rng = createRng(seed * 911 + [...room.id].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7));
  let best: { lay: (typeof LAYS)[number]; at: readonly [number, number]; worth: number; open: Uint8Array } | undefined;
  for (const lay of LAYS) for (let column = 0; column < found.wide; column++) for (let row = 0; row < found.high; row++) {
    const [[rc, rr], [ac, ar]] = lay;
    const open = new Uint8Array(wide * high);
    let count = 0;
    for (let v = 0; v < high; v++) for (let u = 0; u < wide; u++) if (isClear(column + rc * u + ac * v, row + rr * u + ar * v)) { open[v * wide + u] = 1; count++; }
    if (count < ENOUGH * wide * high) continue;
    const worth = count + rng() * 2;
    if (best && worth <= best.worth) continue;
    const start = [...Array(high).keys()].filter((v) => open[v * wide]).sort((a, b) => Math.abs(a - (high - 1) / 2) - Math.abs(b - (high - 1) / 2))[0];
    if (start === undefined) continue;
    const joined = joinedFrom(open, wide, high, start * wide);
    if (joined.reduce((sum, one) => sum + one, 0) < ENOUGH * wide * high || !joined.some((one, stone) => one && stone % wide === wide - 1)) continue;
    best = { lay, at: [column, row], worth, open: joined };
  }
  if (!best) return undefined;
  const { lay: [[rc, rr], [ac, ar]], at: [column, row], open } = best;
  const [[ax, ay], [bx, by]] = SLAB_WAYS;
  const wayOf = (c: number, r: number): Way => ({ x: ax * c + bx * r, z: -(ay * c + by * r) });
  const [right, away] = [wayOf(rc, rr), wayOf(ac, ar)];
  const [ox, oy] = slabMiddle(from[0] + column, from[1] + row);
  const origin = { x: ox, y, z: -oy };
  const camera = cameraFor({ width: wide, height: high, origin, right: { ...right, y: 0 }, away: { ...away, y: 0 }, open, square: STONE });
  const along = castle.dressed.storeys.cells;
  const outline = room.cells.flatMap((id) => along.get(id)!.cell.outline.map(([x, z]) => [x - origin.x, -z - origin.z] as const));
  const [us, vs] = [right, away].map((way) => outline.map(([x, z]) => x * way.x + z * way.z));
  const extent = { left: Math.min(...us) - WALLS, right: Math.max(...us) + WALLS, near: Math.min(...vs) - WALLS, far: Math.max(...vs) + WALLS };
  return { ground: { room: room.id, origin, right, away, extent, camera }, board: { wide, high, open } };
}

/** The floor for a round and a seed, in `room` if one is named: of the round's own size, or else of an easier round's. */
export function trapPlaceIn(castle: Castle, round: Round, seed: number, inRoom?: string): TrapPlace | undefined {
  const { dressed } = castle;
  const order = createRng((seed * 6113) ^ 0x3c5);
  const rooms = dressed.storeys.plan.rooms.filter((room) => (inRoom === undefined ? room.cells.length >= LEAST_CELLS : room.id === inRoom) && hasSlabs(dressed, room))
    .map((room) => ({ room, by: order() })).sort((a, b) => a.by - b.by).slice(0, ROOMS_LOOKED_AT);
  for (const size of ROUNDS.filter((one) => one <= round).reverse().map((one) => TRAP[one].size)) for (const { room } of rooms) {
    const place = boardIn(castle, room, size, seed);
    if (place) return place;
  }
  return undefined;
}

/** Low behind Mouse on a stone, looking the way it is to cross, as far back as the room lets it. */
export function behind({ ground }: TrapPlace, level: OpenCastle['level'], column: number, row: number): View {
  const { right } = ground;
  const at = { ...stoneAt(ground, column, row), y: ground.origin.y + CLOSE.high };
  const free = (castIn(level)(at, { x: -right.x, y: 0, z: -right.z }, CLOSE.back + metres(0.4))?.distance ?? Infinity) - metres(0.4);
  const back = Math.max(0, Math.min(CLOSE.back, free));
  return { x: at.x - right.x * back, y: at.y, z: at.z - right.z * back, yaw: Math.atan2(-right.x, -right.z), pitch: CLOSE.pitch };
}
