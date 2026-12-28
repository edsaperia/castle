// The bell tower of a castle whose grand feature it is, seen as somebody sets out for it: from under the bells as they are
// struck, and down to what is to be had at its foot. Plain numbers over the level, as the other shots.
import type { HungBell } from '../../castle/features/bells';
import type { Level } from '../../player/level';
import { metres } from '../../scale';
import type { Beat } from '../plan';
import { AIR, ease, mix, wrap, type Shot, type Spot } from './shots';

/** A bell tower: its middle, how high the lowest of its bells comes down, how far from the middle to its walls, and what is to be had at its foot. */
export interface Tower { readonly middle: Spot; readonly under: number; readonly wide: number; readonly thing: Spot }
/** It looks up for so much of its time, and comes down in so much more; and ends so far over what is to be had. */
const [LOOKS_UP, COMES_DOWN, OVER] = [0.34, 0.94, metres(1.5)] as const;

/** From under the bells, looking up at them as they are struck, straight down the tower beside their ropes, to what is at its foot. */
export function downTheTower(level: Level, { middle, under, wide, thing }: Tower): Shot {
  const foot = thing.y + OVER;
  // Far enough under them to see all three.
  const top = Math.max(foot + metres(2.5), under - metres(2.6));
  let best = { x: middle.x, z: middle.z, worth: -Infinity };
  for (const out of [0.75, 0.6, 0.45]) {
    for (let i = 0; i < 16; i++) {
      const round = (i / 16) * 2 * Math.PI;
      const [x, z] = [middle.x + Math.sin(round) * out * wide, middle.z + Math.cos(round) * out * wide];
      // Nothing beside it all the way down, and a clear sight of the thing at the end.
      if (level.nearest(x, z, foot - AIR, top + AIR, AIR * 1.5)) continue;
      const [dx, dy, dz] = [thing.x - x, thing.y + metres(0.1) - foot, thing.z - z];
      const long = Math.hypot(dx, dy, dz);
      const isSeen = !level.cast || (level.cast(x, foot, z, dx / long, dy / long, dz / long, long)?.distance ?? long) > long - metres(0.2);
      const worth = (isSeen ? 2 : 0) - Math.abs(long - metres(2.6)) + out * 0.5;
      if (worth > best.worth) best = { x, z, worth };
    }
  }
  const { x, z } = best;
  const towards = (to: Spot, from: number) => { const [dx, dy, dz] = [to.x - x, to.y - from, to.z - z]; return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }; };
  const [up, down] = [towards({ ...middle, y: under + metres(1.4) }, top), towards({ ...thing, y: thing.y + metres(0.1) }, foot)];
  return (share) => {
    const k = ease((share - LOOKS_UP) / (COMES_DOWN - LOOKS_UP));
    // It has begun to sink before it looks down.
    const y = mix(top, foot, k) - Math.min(share, LOOKS_UP) * metres(0.5) * (1 - k);
    return { x, y, z, yaw: up.yaw + wrap(down.yaw - up.yaw) * k, pitch: mix(up.pitch, down.pitch, ease((share - LOOKS_UP) / 0.42)) };
  };
}

/** The tower that a beat is for. */
export function towerOf({ bells }: { readonly bells: readonly HungBell[] }, { item, route: { path } }: Pick<Beat, 'item' | 'route'>, graph: { readonly x: ArrayLike<number>; readonly y: ArrayLike<number> }): Tower {
  // The first is the great one, which hangs lowest, in the middle.
  const { at: [x, y, z], radius, half, rope } = bells[0];
  const end = path.at(-1)!;
  return { middle: { x, y: z, z: -y }, under: z - radius * 2, wide: half, thing: item?.at ?? { x: graph.x[end], y: rope, z: -graph.y[end] } };
}
