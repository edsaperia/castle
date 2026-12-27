// A place for the sweep, found in any castle: a straight stretch of level floor, long and bare enough, with a ceiling over
// it for the lanterns to hang from, and room behind the start for the picture.
import { isRoom, type Storeys } from '../../castle/storeys';
import { castIn } from '../../play/bolts';
import type { Vec } from '../../play/vec';
import type { Level } from '../../player/level';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { Round } from '../frame';
import { lanesFor, lengthFor, type Lanes, type On } from './floor';
import { CAMERA, HALF, HANGS } from './measures';

export interface Gallery {
  readonly round: Round;
  readonly seed: number;
  readonly room: string;
  readonly start: Vec;
  /** The level way along it, of length 1. */
  readonly way: { readonly x: number; readonly z: number };
  readonly lanes: Lanes;
  /** How high the lanterns hang, and how far behind Fox the picture can be from the first. */
  readonly hangs: number;
  readonly behind: number;
}

const SHIFTS = [[0, 0], [0, -0.35], [0, 0.35], [-0.7, 0]] as const;

export const placeAt = ({ start, way }: Pick<Gallery, 'start' | 'way'>, { far, side }: On, up = 0): Vec =>
  ({ x: start.x + way.x * far - way.z * side, y: start.y + up, z: start.z + way.z * far + way.x * side });
export const yawOf = ({ way }: Pick<Gallery, 'way'>): number => Math.atan2(-way.x, -way.z);

export function* findGallery(storeys: Storeys, level: Level, round: Round, seed: number, inRoom?: string): Generator<void, Gallery | undefined> {
  if (!level.cast) return undefined;
  const cast = castIn(level);
  const rng = createRng((seed * 8219 + round * 353) ^ 0x7e05);
  const long = lengthFor(round);
  const STEP = metres(0.45);
  // Not under a gate's portcullis, which would hang before the picture.
  const rooms = storeys.plan.rooms.filter((room) => isRoom(room) && !room.openToSky && room.kind !== 'wallWalk' && room.kind !== 'gateHall' && (inRoom === undefined || room.id === inRoom))
    .map((room) => ({ room, worth: rng() + Math.min(8, room.cells.length) * 0.15 })).sort((a, b) => b.worth - a.worth);
  for (const { room } of rooms) {
    yield;
    const base = (room.floor - 1) * 2;
    for (const id of room.cells) {
      const [cx, cy] = storeys.cells.get(id)!.centre;
      const y = level.surfaceBelow(cx, -cy, base + metres(0.6), base - metres(1.2));
      if (y === undefined) continue;
      const turn = rng() * 7;
      for (let i = 0; i < 24 * SHIFTS.length; i++) {
        const at = turn + (i / 24) * 2 * Math.PI;
        const way = { x: Math.cos(at), z: Math.sin(at) };
        // From the middle of the cell, and from a little to either side of it and behind it.
        const [far, side] = SHIFTS[Math.floor(i / 24)];
        const start = placeAt({ start: { x: cx, y, z: -cy }, way }, { far, side });
        if (i % 8 === 7) yield;
        const frame = { start, way };
        // First of all the middle of it, which most ways fail.
        const eye = placeAt(frame, { far: 0, side: 0 }, metres(1));
        const ahead = cast(eye, { x: way.x, y: 0, z: way.z }, long + metres(0.6));
        if (ahead) continue;
        const back = cast({ ...eye, y: y + CAMERA.up }, { x: -way.x, y: 0, z: -way.z }, CAMERA.behind + metres(0.3));
        const behind = Math.min(CAMERA.behind, (back?.distance ?? 99) - metres(0.3));
        if (behind < CAMERA.nearest) continue;
        yield;
        // How wide it is bare and level, all along.
        let half = HALF.most as number;
        let hangs = HANGS.most as number;
        for (let far = 0; far <= long + metres(0.3) && half >= HALF.least; far += STEP) {
          const on = placeAt(frame, { far, side: 0 });
          const near = level.nearest(on.x, on.z, y + metres(0.06), y + metres(1.7), HALF.most + metres(0.1));
          if (near) half = Math.min(half, near.distance - metres(0.05));
          for (const side of [-half, 0, half]) {
            const there = placeAt(frame, { far, side });
            const floor = level.surfaceBelow(there.x, there.z, y + metres(0.3), y - metres(0.3));
            if (floor === undefined || Math.abs(floor - y) > metres(0.04)) half = side === 0 ? 0 : half * 0.8;
          }
          const up = cast({ ...on, y: y + metres(1) }, { x: 0, y: 1, z: 0 }, metres(9));
          if (!up) half = 0;
          else hangs = Math.min(hangs, metres(1) + up.distance - metres(0.25));
        }
        if (half < HALF.least || hangs < HANGS.least) continue;
        yield;
        const lanes = lanesFor(round, seed, half);
        if (lanes) return { round, seed, room: room.id, start, way, lanes, hangs, behind };
      }
    }
  }
  return undefined;
}
