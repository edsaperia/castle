// Whether a thing can be taken from where somebody stands (#408): from any side of what it stands on.
import { SLACK } from '../deeds/deed';
import type { Level } from '../player/level';
import { HEIST } from './measures';

type At = { readonly x: number; readonly y: number; readonly z: number };

/** So far over a table, a chest or a desk there is nothing in the way but a wall: over the thing's foot, in grid units. */
const OVER = 0.3;
/** How far up or down from their feet it may be. */
const HIGH = 1.2;

/** How far off a thing is, as a share of the reach: up to 1 it can be taken. Within `HEIST.reach`, as the plan has it; or a little further, from past the edge of a table, with no wall between. */
export function reachOf(player: At, thing: At, level: Pick<Level, 'cast'>): number {
  const [dx, dy, dz] = [thing.x - player.x, thing.y - player.y, thing.z - player.z];
  const far = Math.hypot(dx, dz);
  if (Math.abs(dy) >= HIGH || far > HEIST.reachOver * SLACK) return Infinity;
  if (far > HEIST.reach && (level.cast?.(player.x, thing.y + OVER, player.z, dx / far, 0, dz / far, far)?.distance ?? far) < far - 1e-3) return Infinity;
  return far / HEIST.reachOver;
}

export const isInReach = (player: At, thing: At, level: Pick<Level, 'cast'>): boolean => reachOf(player, thing, level) <= 1;
