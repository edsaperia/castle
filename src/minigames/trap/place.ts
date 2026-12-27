// Where in a castle there is a trap floor: on any floor that Dog's push could be played on (`push/place.ts`), laid with
// smaller stones and crossed from its left to its right. It needs clear floor of 6 by 4 m, and 9 by 5 m for the hardest.
import type { OpenCastle } from '../../castle/createCastle';
import { castIn } from '../../play/bolts';
import { metres } from '../../scale';
import type { View } from '../../player/walk';
import type { Round } from '../frame';
import { SQUARE } from '../push/measures';
import { pushFloorIn, type PushFloor } from '../push/place';
import type { Board } from './floor';
import { STONE, TO_EACH } from './measures';

export interface TrapPlace { readonly ground: PushFloor; readonly board: Board; readonly close: View }

/** Mouse's own height, under which a stone has to be clear. */
const HEAD = metres(1.2);
/** Behind Mouse's shoulder: so far back at most, so high, and looking down so much. */
const CLOSE = { back: metres(1.8), high: metres(1.25), pitch: -0.32 } as const;

/** The middle of a stone, by its column and row, which may be between two. */
export function stoneAt({ origin, right, away }: PushFloor, column: number, row: number): { x: number; y: number; z: number } {
  const [u, v] = [(column + 0.5) * STONE - SQUARE / 2, (row + 0.5) * STONE - SQUARE / 2];
  return { x: origin.x + right.x * u + away.x * v, y: origin.y, z: origin.z + right.z * u + away.z * v };
}

/** The stone at a place on the floor, if one is there. */
export function stoneOn({ origin, right, away }: PushFloor, { wide, high, open }: Board, { x, z }: { x: number; z: number }): number | undefined {
  const [dx, dz] = [x - origin.x, z - origin.z];
  const [column, row] = [Math.floor((dx * right.x + dz * right.z + SQUARE / 2) / STONE), Math.floor((dx * away.x + dz * away.z + SQUARE / 2) / STONE)];
  const stone = row * wide + column;
  return column >= 0 && row >= 0 && column < wide && row < high && open[stone] ? stone : undefined;
}

export function boardOn(ground: PushFloor, level: Pick<OpenCastle['level'], 'nearest'>): Board {
  const [wide, high] = [Math.floor(ground.width * TO_EACH), Math.floor(ground.height * TO_EACH)];
  const open = new Uint8Array(wide * high);
  for (let row = 0; row < high; row++) for (let column = 0; column < wide; column++) {
    // A stone may lie over two squares each way, all of which have to be clear.
    const over = [column, column + 1 - 1e-6].flatMap((c) => [row, row + 1 - 1e-6].map((r) => Math.floor(r / TO_EACH) * ground.width + Math.floor(c / TO_EACH)));
    // Where four squares meet, something may stand that is in none of them.
    const { x, y, z } = stoneAt(ground, column, row);
    open[row * wide + column] = over.every((square) => ground.open[square]) && !level.nearest(x, z, y + metres(0.08), y + HEAD, STONE * 0.45) ? 1 : 0;
  }
  return { wide, high, open };
}

export function trapPlaceIn({ dressed: { storeys, workRooms }, level }: Pick<OpenCastle, 'dressed' | 'level'>, round: Round, seed: number, room?: string): TrapPlace | undefined {
  const ground = pushFloorIn(storeys, workRooms, level, round, seed, room);
  return ground && { ground, board: boardOn(ground, level), close: ground.close };
}

/** Low behind Mouse on a stone, looking the way it is to cross, as far back as the room lets it. */
export function behind({ ground }: TrapPlace, level: OpenCastle['level'], column: number, row: number): View {
  const { right } = ground;
  const at = { ...stoneAt(ground, column, row), y: ground.origin.y + CLOSE.high };
  const free = (castIn(level)(at, { x: -right.x, y: 0, z: -right.z }, CLOSE.back + metres(0.4))?.distance ?? Infinity) - metres(0.4);
  const back = Math.max(0, Math.min(CLOSE.back, free));
  return { x: at.x - right.x * back, y: at.y, z: at.z - right.z * back, yaw: Math.atan2(-right.x, -right.z), pitch: CLOSE.pitch };
}
