// A great prize that jingles on the way out (#560): the jewelled bell in the paws of whoever lifted it, or the crown on Fox's
// head. Creeping it is silent; at a walk it tinkles now and then; running, turning sharply or landing from a jump it rings.
// What it wakes is by the light sleepers' own rule (lightSleeper.ts): it is a noise like any other. Plain data.
import type { Player } from '../player/movement';
import { WALK_SPEED } from '../player/measures';
import { metres } from '../scale';

export type Jingles = 'tinkles' | 'rings';
export const JINGLE = {
  /** Seconds from one to the next, and how far each is heard by whoever sleeps: a tinkle only from right by him. */
  tinkles: { every: 2.2, carries: metres(2.5) },
  rings: { every: 0.75, carries: metres(9) },
  /** Seconds of walking before the first, which is what shows that it does. */
  first: 0.5,
  /** And so long from when they have it in hand nothing counts. */
  settled: 0.4,
  /** Slower than this share of a walk it hangs still; and faster than this it is a run, as the sleepers hear it. */
  still: 0.4, run: 1.3,
  /** Turned by so much of a circle in so long is sharply. */
  sharp: Math.PI * 0.42, within: 0.25,
  /** How far it swings, in radians, and how soon it hangs still again. */
  swings: { tinkles: 0.16, rings: 0.5 }, settles: 1.6,
  /** Seconds in which each is seen to spread as far as it is heard, for whoever has the sound off. */
  spreads: 0.8,
} as const;

export interface Jingling {
  /** A moment with it: what it does now, if anything. */
  tick(seconds: number, player: Pick<Player, 'x' | 'z' | 'vx' | 'vz' | 'standing' | 'crouching'>): Jingles | undefined;
  /** How far it leans just now, in radians. */
  readonly tips: number;
}

export function createJingling(): Jingling {
  let [walked, since, heldFor, swung, time] = [JINGLE.tinkles.every - JINGLE.first, 9, 0, 0, 0];
  let heading: number | undefined;
  let wasStanding = true;
  /** Where they were a moment ago, and whether they get on: against a chair nobody does, however they run at it. */
  let [from, isGoing] = [undefined as { x: number; z: number; time: number } | undefined, true];
  return {
    get tips() { return swung * Math.sin(time * 11); },
    tick(seconds, { x, z, vx, vz, standing, crouching }) {
      time += seconds;
      since += seconds;
      swung *= Math.exp(-JINGLE.settles * seconds);
      from ??= { x, z, time };
      if (time - from.time >= JINGLE.within) {
        isGoing = Math.hypot(x - from.x, z - from.z) > JINGLE.still * WALK_SPEED * (time - from.time);
        from = { x, z, time };
      }
      const speed = isGoing ? Math.hypot(vx, vz) / WALK_SPEED : 0;
      const hasLanded = standing && !wasStanding && !crouching;
      wasStanding = standing;
      let isTurned = false;
      heldFor += seconds;
      if (crouching || speed < JINGLE.still) heading = undefined;
      else if (heading === undefined || heldFor >= JINGLE.within) {
        const now = Math.atan2(vx, vz);
        isTurned = heading !== undefined && Math.abs(Math.atan2(Math.sin(now - heading), Math.cos(now - heading))) > JINGLE.sharp;
        [heading, heldFor] = [now, 0];
      }
      const does = (what: Jingles): Jingles => {
        [since, walked, swung] = [0, 0, JINGLE.swings[what]];
        return what;
      };
      // Set down on their feet by the scene before: nothing that they did.
      if (time < JINGLE.settled) return undefined;
      const isRun = !crouching && speed > JINGLE.run;
      if ((isRun || isTurned || hasLanded) && since > JINGLE.rings.every) return does('rings');
      if (crouching || speed < JINGLE.still || !standing) return undefined;
      walked += seconds;
      return walked > JINGLE.tinkles.every ? does('tinkles') : undefined;
    },
  };
}
