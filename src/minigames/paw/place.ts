// A place for the steady paw, found in any castle: a piece of bare wall in a room with a ceiling, wide enough for a table
// and somebody asleep at it, and with room behind him for a fox and the picture.
import { isRoom, type Storeys } from '../../castle/storeys';
import { fits } from '../../play/body';
import { castIn } from '../../play/bolts';
import type { Vec } from '../../play/vec';
import type { Level } from '../../player/level';
import { STEP_HEIGHT } from '../../player/measures';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { Round } from '../frame';
import { prizeHookIn } from '../../castle/bellHook';
import { crownHookIn } from '../../castle/crownHook';
import type { CrewName } from '../../heist/ask';
import { OUT, TABLE } from './measures';

export interface Table {
  readonly round: Round;
  readonly seed: number;
  readonly room: string;
  /** The foot of the wall behind the table's middle, and the level way out of it. */
  readonly wall: Vec;
  readonly out: { readonly x: number; readonly z: number };
  /** What hangs on the hook: a ring of keys on some sleeper's, unless it is Foxhall's crown (#407) or Belfry Crag's bell (bellHook.ts), or those of the jail on its gaoler's. */
  readonly takes?: 'crown' | 'bell' | 'the jail’s keys';
  /** Whose paw it is, if not Fox's. */
  readonly who?: CrewName;
}
/** So much is clear to each side of its middle and out from the wall. */
const CLEAR = { side: metres(0.8), out: metres(2.75) } as const;

/** A place so far out from the wall, so far to the right as he faces it from behind, and so high. */
export const placeAt = ({ wall, out }: Table, far: number, right = 0, up = 0): Vec =>
  // Facing the wall, along -out, the right is (out.z, -out.x).
  ({ x: wall.x + out.x * far + out.z * right, y: wall.y + up, z: wall.z + out.z * far - out.x * right });
/** Steps so long are tried, and floor so much is looked over at most, for a way out of a room. */
const STEP = metres(0.12);
const MOST = 12_000;
/** Whether one can walk out of a room from a place in it. Furniture can shut a part of it off: a long table did, and a player who was set down behind it ran out of time there. */
export function canLeave(storeys: Storeys, level: Level, room: string, from: Vec): boolean {
  const seen = new Set(['0 0']);
  const open: [number, number, number][] = [[0, 0, from.y]];
  for (let next = 0; next < open.length && open.length < MOST; next++) {
    const [i, k, y] = open[next];
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const key = `${i + di} ${k + dk}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const [x, z] = [from.x + (i + di) * STEP, from.z + (k + dk) * STEP];
      const floor = level.surfaceBelow(x, z, y + STEP_HEIGHT, y - STEP_HEIGHT);
      if (floor === undefined || !fits(level, { x, y: floor, z })) continue;
      const under = storeys.under(x, floor + metres(0.5), z);
      if (!isRoom(under) || under.id !== room) return true;
      open.push([i + di, k + dk, floor]);
    }
  }
  return false;
}
/** The way somebody faces who looks at the wall. */
export const facing = ({ out }: Table): number => Math.atan2(out.x, out.z);

/** Whether it is the castle's great prize that hangs there, over or behind somebody of the castle's own. */
export const isPrizes = (table: Pick<Table, 'takes'> | undefined): boolean => table?.takes === 'crown' || table?.takes === 'bell';

/** The table in the family's vault, whose floor is kept clear for it, with the crown on its hook, or as if one were under the bat with the bell; nothing in a castle without. */
export function crownTable(storeys: Storeys, level: Level, round: Round, seed: number): Table | undefined {
  const own = prizeHookIn(storeys);
  if (!own) return undefined;
  const { room, at: [x, z], out: [ox, oz], base } = own;
  const y = level.surfaceBelow(x + ox * OUT.guard, -(z + oz * OUT.guard), base + metres(0.6), base - metres(1.2));
  return y === undefined ? undefined : { round, seed, room, wall: { x, y, z: -z }, out: { x: ox, z: -oz }, takes: crownHookIn(storeys) ? 'crown' : 'bell' };
}
/** Where Fox stands for it: a little nearer than anywhere else, where the room ends there. */
export const feetAt = (table: Table, level: Level): Vec =>
  [0, 0.15, 0.3, 0.45].map((nearer) => placeAt(table, OUT.feet - metres(nearer))).find((at) => fits(level, at)) ?? placeAt(table, OUT.feet);

export function* findTable(storeys: Storeys, level: Level, round: Round, seed: number, inRoom?: string): Generator<void, Table | undefined> {
  if (!level.cast) return undefined;
  const cast = castIn(level);
  const rng = createRng((seed * 7351 + round * 1237) ^ 0x19c3);
  const rooms = storeys.plan.rooms.filter((room) => isRoom(room) && !room.openToSky && room.kind !== 'wallWalk' && (inRoom === undefined || room.id === inRoom))
    .map((room) => ({ room, worth: rng() })).sort((a, b) => b.worth - a.worth);
  for (const { room } of rooms) {
    yield;
    const base = (room.floor - 1) * 2;
    for (const id of room.cells) {
      const [cx, cy] = storeys.cells.get(id)!.centre;
      const y = level.surfaceBelow(cx, -cy, base + metres(0.6), base - metres(1.2));
      if (y === undefined) continue;
      for (let turn = rng() * 7, i = 0; i < 16; i++) {
        const way = { x: Math.cos(turn + i * 0.3927), y: 0, z: Math.sin(turn + i * 0.3927) };
        const hit = cast({ x: cx, y: y + metres(1), z: -cy }, way, metres(5));
        if (!hit || Math.abs(hit.ny) > 0.1) continue;
        const size = Math.hypot(hit.nx, hit.nz);
        const out = { x: hit.nx / size, z: hit.nz / size };
        const table: Table = { round, seed, room: room.id, wall: { x: cx + way.x * hit.distance, y, z: -cy + way.z * hit.distance }, out };
        // Flat wall behind all of it, a level floor before it, and nothing standing there.
        const isFlat = [-1, -0.5, 0.5, 1].every((side) => [0.4, 1.1].every((up) => {
          const from = placeAt(table, metres(0.7), side * TABLE * 0.5, metres(up));
          const wall = cast(from, { x: -out.x, y: 0, z: -out.z }, metres(1));
          return wall !== undefined && Math.abs(wall.distance - metres(0.7)) < metres(0.06);
        }));
        if (!isFlat) continue;
        const isBare = [0.42, 1, 1.55, 2.1, 2.6].every((far) => [-0.6, 0, 0.6].every((side) => {
          const at = placeAt(table, metres(far), side * metres(1));
          const floor = level.surfaceBelow(at.x, at.z, y + metres(0.3), y - metres(0.3));
          return floor !== undefined && Math.abs(floor - y) < metres(0.03) && !level.nearest(at.x, at.z, y + metres(0.08), y + metres(1.9), metres(0.32));
        }));
        if (!isBare || !fits(level, placeAt(table, OUT.feet))) continue;
        const beside = storeys.under(table.wall.x + out.x * CLEAR.out * 0.5, y + metres(0.5), table.wall.z + out.z * CLEAR.out * 0.5);
        if (!isRoom(beside) || beside.id !== room.id) continue;
        if (!canLeave(storeys, level, room.id, placeAt(table, OUT.feet))) continue;
        return table;
      }
    }
  }
  return undefined;
}
