// The long shot as a heist lays it (#276, docs/LONG_SHOT.md, *In a heist*): two beats on the one roof, found beforehand.
// In Mouse's she puts it together, Dog winding beside her; in Fox's, later, he shoots it, and a hit leaves the rope. Each
// cuts to the roof from where its beat came to, and back there at its end, for the beat goes on from there. Plain data, but
// for what the parts draw.
import type { OpenCastle } from '../../castle/createCastle';
import type { Player } from '../../player/movement';
import { puttingTogether } from '../fit/crossbow/onPage';
import type { LongShotRoof } from '../fit/crossbow/roof';
import type { Round } from '../frame';
import type { Body, Playing, Spot } from '../minigame';
import { play } from './onPage';
import type { Range } from './place';
import { rangeOn, ropeLeft } from './scene';

export type LongShotPart = 'together' | 'shot';
/** One of the two, on the roof that was found for both. */
export interface LaidLongShot { readonly part: LongShotPart; readonly roof: LongShotRoof; readonly round: Round; readonly seed: number }

export const isLaidPart = (laid: unknown): laid is LaidLongShot => typeof laid === 'object' && laid !== null && 'part' in laid && 'roof' in laid;

/** What a beat of the heist's does on the roof, and then the player is where they were. */
export function partOfHeist(castle: Pick<OpenCastle, 'ropes'>, { part, roof, round, seed }: LaidLongShot): Playing {
  const own: Playing = part === 'together' ? puttingTogether(roof.place, round, seed) : play(rangeOn(roof, round, seed), true);
  let back: Spot | undefined;
  let isLeft = false;
  const shot = part === 'shot' ? (own as ReturnType<typeof play>) : undefined;
  const over: Partial<Record<keyof Playing, () => unknown>> = {
    isCutTo: () => true,
    joins: () => ({ x, y, z, yaw }: Player) => { back = { x, y, z, yaw }; },
    tick: () => (seconds: number, asked: Parameters<Playing['tick']>[1]) => {
      own.tick(seconds, asked);
      // Across, the umbrella opens and holds: the line is a rope of the castle's from then on, our way home.
      const flown = shot?.run.flown;
      if (!isLeft && flown?.isHit && flown.since !== undefined) {
        castle.ropes.leave(ropeLeft(roof));
        isLeft = true;
      }
    },
    // At its end, back where the beat came to.
    body: (): Body => (own.result && back ? { ...back, standing: true, vy: 0, doing: {} } : own.body),
    ends: (): Spot => (back && own.result ? back : own.ends),
  };
  // Everything else is the part's own.
  return new Proxy(own, { get: (target, key) => (key in over ? over[key as keyof Playing]!() : Reflect.get(target, key)) });
}

/** As `beginLaid` has it: one of the heist's two, or the shot alone from the battlements. */
export const beginLaid = (castle: Pick<OpenCastle, 'ropes'>, laid: unknown): Playing => (isLaidPart(laid) ? partOfHeist(castle, laid) : play(laid as Range));
