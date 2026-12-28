// Two levels as one.
import type { Level } from '../player/level';

/** What is met in either of two levels. */
export function bothLevels(one: Level, other: Level): Level {
  const pieces = one.pieces ?? other.pieces;
  return {
    ...(pieces && { pieces }),
    surfaceBelow(x, z, top, bottom) {
      const [a, b] = [one.surfaceBelow(x, z, top, bottom), other.surfaceBelow(x, z, top, bottom)];
      return a === undefined || (b !== undefined && b > a) ? b : a;
    },
    nearest(x, z, bottom, top, radius) {
      const [a, b] = [one.nearest(x, z, bottom, top, radius), other.nearest(x, z, bottom, top, radius)];
      return !a || (b && b.distance < a.distance) ? b : a;
    },
    cast(x, y, z, dx, dy, dz, far) {
      const [a, b] = [one.cast?.(x, y, z, dx, dy, dz, far), other.cast?.(x, y, z, dx, dy, dz, far)];
      return !a || (b && b.distance < a.distance) ? b : a;
    },
  };
}
