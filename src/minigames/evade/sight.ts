// Whether anything solid stands between two places, asked of the level.
import type { IsClear } from '../../guards/senses';
import type { Level } from '../../player/level';

export const isClearIn = (level: Level): IsClear => (from, to) => {
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  const far = Math.hypot(dx, dy, dz);
  return far < 1e-6 || !level.cast?.(from.x, from.y, from.z, dx / far, dy / far, dz / far, far);
};
