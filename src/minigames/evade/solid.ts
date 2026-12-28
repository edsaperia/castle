// The level with people standing in it: whoever walks bumps into them, and the camera keeps out of them.
import type { GuardBody } from '../../guards/guards';
import { GUARDS } from '../../guards/tuning';
import type { Level } from '../../player/level';

/** Nobody can be nearer to the middle of a man than this. Someone who already is gets pushed out. */
const LEAST = 1e-3;

export const withPeople = (level: Level, people: () => readonly Pick<GuardBody, 'x' | 'y' | 'z'>[]): Level => ({
  surfaceBelow: level.surfaceBelow.bind(level),
  ...(level.pieces && { pieces: level.pieces }),
  ...(level.pastLeaves && { pastLeaves: withPeople(level.pastLeaves, people) }),
  ...(level.cast && { cast: level.cast.bind(level) }),
  // The people move all the time.
  changing: () => undefined,
  nearest(x, z, bottom, top, radius) {
    let best = level.nearest(x, z, bottom, top, radius);
    for (const one of people()) {
      if (one.y > top || one.y + GUARDS.height < bottom) continue;
      const [dx, dz] = [one.x - x, one.z - z];
      const far = Math.hypot(dx, dz);
      const distance = Math.max(LEAST, far - GUARDS.radius);
      if (distance >= radius || (best && best.distance <= distance)) continue;
      const share = distance / Math.max(far, 1e-9);
      best = far < 1e-6 ? { distance, dx: distance, dz: 0 } : { distance, dx: dx * share, dz: dz * share };
    }
    return best;
  },
});
