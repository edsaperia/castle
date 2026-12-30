// When the church's clouds come and go, which one a hand points at, and how one is drained, worked out without Three.js. In metres
// and seconds.
import type { Rng } from '../rng';

export interface Spot { x: number; y: number; z: number }
export interface Cloud {
  readonly at: Spot;
  /** How much of it there is: 0 before it comes, 1 when it is whole. */
  there: number;
  /** How far its lightning has been drawn out of it, and then how far it has puffed away: from 0 to 1. */
  drained: number;
  puffed: number;
  state: 'here' | 'leaving' | 'draining' | 'puffing' | 'gone';
  left: number;
}

export const CLOUDS = 5;
export const CLOUD_RADIUS = 1;
/** Seconds that it takes to draw the lightning out of a cloud. */
export const DRAINS = 3;
/** Seconds: from one cloud to the next, how long one stays, how long it takes to come or fade, and to puff away. */
const NEXT = [2, 6] as const;
const STAYS = [25, 45] as const;
const COMES = 2.5;
const PUFFS = 0.9;
/** They keep this far apart. */
const APART = 4;

/** Clouds under a vault. `placeOne` thinks of a place for one, or of none. */
export function createClouds(rng: Rng, placeOne: () => Spot | undefined) {
  const between = ([least, most]: readonly [number, number]) => least + rng() * (most - least);
  const clouds: Cloud[] = Array.from({ length: CLOUDS }, () => ({ at: { x: 0, y: 0, z: 0 }, there: 0, drained: 0, puffed: 0, state: 'gone', left: 0 }));
  let next = 1;
  function come() {
    const free = clouds.find(({ state }) => state === 'gone');
    const at = free && placeOne();
    // Where there is none, or one already, it looks for another at the next picture.
    if (!at || clouds.some((other) => other.state !== 'gone' && Math.hypot(other.at.x - at.x, other.at.z - at.z) < APART)) return;
    Object.assign(free, { at, there: 0, drained: 0, puffed: 0, state: 'here', left: between(STAYS) });
    next = between(NEXT);
  }
  function passOn(cloud: Cloud, seconds: number) {
    if (cloud.state === 'here') {
      cloud.there = Math.min(1, cloud.there + seconds / COMES);
      cloud.left -= seconds;
      if (cloud.left <= 0) cloud.state = 'leaving';
    } else if (cloud.state === 'leaving') {
      cloud.there -= seconds / COMES;
      if (cloud.there <= 0) cloud.state = 'gone';
    } else if (cloud.state === 'draining') {
      cloud.drained = Math.min(1, cloud.drained + seconds / DRAINS);
      if (cloud.drained >= 1) cloud.state = 'puffing';
    } else if (cloud.state === 'puffing') {
      cloud.puffed += seconds / PUFFS;
      if (cloud.puffed >= 1) cloud.state = 'gone';
    }
  }
  return {
    clouds: clouds as readonly Cloud[],
    pass(seconds: number) {
      next -= seconds;
      if (next <= 0) come();
      for (const cloud of clouds) passOn(cloud, seconds);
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
    drain(cloud: Cloud) { cloud.state = 'draining'; },
  };
}
