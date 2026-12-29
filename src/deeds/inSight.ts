// Whether something that can be done is in sight, or behind stone.
import type { Level } from '../player/level';
import { metres } from '../scale';
import type { Place } from './deed';

/** What is on a wall or in one, a key or a lock, has it so near behind it; and a table's edge may be before a thing too. */
const NEAR_STONE = metres(0.7);

/** Whether nothing of the castle is between an eye and a place, but for what is right at it. A door that stands open is none: the camera sees through its leaf (`src/castle/seeThrough.ts`). */
export function isInSight(level: Pick<Level, 'cast' | 'pastLeaves'> | undefined, eye: Place, { x, y, z }: Place): boolean {
  const [dx, dy, dz] = [x - eye.x, y - eye.y, z - eye.z];
  const long = Math.hypot(dx, dy, dz);
  if (long <= NEAR_STONE) return true;
  return (level?.pastLeaves ?? level)?.cast?.(eye.x, eye.y, eye.z, dx / long, dy / long, dz / long, long - NEAR_STONE) === undefined;
}
