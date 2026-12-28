// Whether a thing is taken from where somebody stands (#408): by walking up to what it stands on, from any side of it.
import type { Level } from '../player/level';
import { HEIST } from './measures';

type At = { readonly x: number; readonly y: number; readonly z: number };

/** So far over a table, a chest or a desk there is nothing in the way but a wall: over the thing's foot, in grid units. */
const OVER = 0.3;
/** How far up or down from their feet it may be. */
const HIGH = 1.2;

/** Within `HEIST.reach`, as the plan has it; or a little further, from past the edge of a table, with no wall between. */
export function isInReach(player: At, thing: At, level: Pick<Level, 'cast'>): boolean {
  const [dx, dy, dz] = [thing.x - player.x, thing.y - player.y, thing.z - player.z];
  const far = Math.hypot(dx, dz);
  if (Math.abs(dy) >= HIGH || far > HEIST.reachOver) return false;
  if (far <= HEIST.reach) return true;
  return (level.cast?.(player.x, thing.y + OVER, player.z, dx / far, 0, dz / far, far)?.distance ?? far) >= far - 1e-3;
}
