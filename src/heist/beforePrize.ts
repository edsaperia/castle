// Whether somebody is walking up to the great prize that their beat is for, so that the camera leans over their shoulder and
// their own back doesn't hide it (`FOLLOW.peek` in `src/player/followCamera.ts`, as it does for what can fall).
import { metres } from '../scale';
import type { Level } from '../player/level';
import type { Player } from '../player/movement';
import { isGreatPrize } from '../play/carry';
import type { Beat } from './plan';

/** So far ahead, and so far to each side of where they face. */
const BEFORE = { far: metres(8), wide: metres(1) } as const;

export function isBeforePrize(beat: Pick<Beat, 'item'> | undefined, { x, y, z, yaw }: Pick<Player, 'x' | 'y' | 'z' | 'yaw'>, level: Pick<Level, 'cast'>): boolean {
  if (!beat?.item || !isGreatPrize(beat.item.kind)) return false;
  const { at } = beat.item;
  const [dx, dy, dz] = [at.x - x, at.y + 0.1 - (y + 0.7), at.z - z];
  const [ahead, aside] = [-dx * Math.sin(yaw) - dz * Math.cos(yaw), Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw))];
  if (ahead <= 0 || ahead > BEFORE.far || aside > BEFORE.wide || Math.abs(at.y - y) > 1.5) return false;
  const far = Math.hypot(dx, dy, dz);
  // What it stands on may be in the way of its foot, but no wall, and no great door.
  return level.cast?.(x, y + 0.7, z, dx / far, dy / far, dz / far, Math.max(0, far - 0.3)) === undefined;
}
