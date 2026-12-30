// When the chapel's clouds come and go, and which one a hand points at, worked out without Three.js. In metres and seconds.
import type { Rng } from '../rng';

export interface Spot { x: number; y: number; z: number }
export interface Cloud {
  readonly at: Spot;
  /** How much of it there is: 0 before it comes, 1 when it is whole. */
  there: number;
  /** How far it has puffed away since it struck: 0 until then, 1 when it is gone. */
  puffed: number;
  state: 'here' | 'leaving' | 'struck' | 'gone';
  left: number;
}

export const CLOUDS = 3;
export const CLOUD_RADIUS = 0.5;
/** Seconds: from one cloud to the next, how long one stays, how long it takes to come or fade, and to puff away. */
const NEXT = [4, 9] as const;
const STAYS = [35, 60] as const;
const COMES = 2.5;
const PUFFS = 0.9;
/** They keep this far apart. */
const APART = 1.8;

/** Up to three clouds under a chapel's vault, `across` by `long` where they may be. */
export function createClouds(rng: Rng, { across, long, low, high }: { across: number; long: number; low: number; high: number }) {
  const between = ([least, most]: readonly [number, number]) => least + rng() * (most - least);
  const clouds: Cloud[] = Array.from({ length: CLOUDS }, () => ({ at: { x: 0, y: 0, z: 0 }, there: 0, puffed: 0, state: 'gone', left: 0 }));
  let next = 1.5;
  return {
    clouds: clouds as readonly Cloud[],
    pass(seconds: number) {
      next -= seconds;
      const free = clouds.find(({ state }) => state === 'gone');
      if (next <= 0 && free) {
        const at = { x: (rng() - 0.5) * across, y: between([low, high]), z: (rng() - 0.5) * long };
        const isClear = clouds.every((other) => other.state === 'gone' || Math.hypot(other.at.x - at.x, other.at.z - at.z) > APART);
        // Where there is one already, it looks for another place at the next picture.
        if (isClear) {
          Object.assign(free, { at, there: 0, puffed: 0, state: 'here', left: between(STAYS) });
          next = between(NEXT);
        }
      }
      for (const cloud of clouds) {
        if (cloud.state === 'here') {
          cloud.there = Math.min(1, cloud.there + seconds / COMES);
          cloud.left -= seconds;
          if (cloud.left <= 0) cloud.state = 'leaving';
        } else if (cloud.state === 'leaving') {
          cloud.there -= seconds / COMES;
          if (cloud.there <= 0) cloud.state = 'gone';
        } else if (cloud.state === 'struck') {
          cloud.puffed += seconds / PUFFS;
          if (cloud.puffed >= 1) cloud.state = 'gone';
        }
      }
    },
    /** The cloud nearest to where a hand points, if it points at one: a little beside it will do. */
    pointedAt(from: Spot, way: Spot): Cloud | undefined {
      let [best, least] = [undefined as Cloud | undefined, Infinity];
      for (const cloud of clouds) {
        if (cloud.state !== 'here' && cloud.state !== 'leaving') continue;
        const [x, y, z] = [cloud.at.x - from.x, cloud.at.y - from.y, cloud.at.z - from.z];
        const along = x * way.x + y * way.y + z * way.z;
        const beside = Math.hypot(x - way.x * along, y - way.y * along, z - way.z * along);
        if (along > 0 && beside < CLOUD_RADIUS * 1.5 && beside < least) [best, least] = [cloud, beside];
      }
      return best;
    },
    strike(cloud: Cloud) { cloud.state = 'struck'; },
  };
}
