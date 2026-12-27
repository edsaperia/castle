// A polished floor for Dog's barge, found in any castle as the push's is, and where on its edge a way out can be: where the
// room's own floor goes on beyond it, so that she can go through.
import type { Storeys } from '../../castle/storeys';
import type { WorkRooms } from '../../castle/workRooms';
import type { Level } from '../../player/level';
import { metres } from '../../scale';
import type { Round } from '../frame';
import { SQUARE } from '../push/measures';
import { pushFloorIn, squareAt, type PushFloor } from '../push/place';
import { AHEAD, next, WAYS } from '../push/puzzle';
import type { Exit } from './lay';
import { BARGE } from './measures';

export interface BargeFloor extends PushFloor { readonly exits: readonly Exit[]; /** Whether there is floor beyond them. */ readonly goesOn: boolean }

export function bargeFloorIn(storeys: Storeys, workRooms: WorkRooms, level: Level, round: Round, seed: number, room?: string): BargeFloor | undefined {
  const floor = pushFloorIn(storeys, workRooms, level, round, seed, room, undefined, (one) => BARGE[one].size);
  if (!floor) return undefined;
  const edges = [...floor.open.keys()].filter((square) => floor.open[square]).flatMap((square) => WAYS.filter((way) => {
    const beyond = next(floor, square, way);
    // Not in the near edge: the camera would look at its back.
    return way !== 2 && (beyond < 0 || !floor.open[beyond]);
  }).map((way) => ({ square, way })));
  const isClearBeyond = ({ square, way }: Exit) => {
    const { x, y, z } = squareAt(floor, square);
    const [c, r] = AHEAD[way];
    const [dx, dz] = [(floor.right.x * c + floor.away.x * r) * SQUARE, (floor.right.z * c + floor.away.z * r) * SQUARE];
    return [0.6, 1, 1.4].every((far) => {
      const [px, pz] = [x + dx * far, z + dz * far];
      const under = level.surfaceBelow(px, pz, y + metres(0.5), y - metres(0.5));
      return under !== undefined && Math.abs(under - y) < metres(0.06) && !level.nearest(px, pz, y + metres(0.08), y + metres(1.1), SQUARE * 0.4);
    });
  };
  const clear = edges.filter(isClearBeyond);
  return { ...floor, exits: clear.length ? clear : edges.filter(({ way }) => way === 0), goesOn: clear.length > 0 };
}
