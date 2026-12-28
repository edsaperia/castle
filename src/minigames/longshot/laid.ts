// The long shot as a heist lays it (#276, docs/LONG_SHOT.md, *In a heist*): two beats on the one roof, found beforehand.
// In Mouse's she puts it together, Dog winding beside her; in Fox's, later, he shoots it, and a hit leaves the rope. Each
// cuts to the roof from where its beat came to, and back there at its end, for the beat goes on from there. Plain data, but
// for what the parts draw.
import type { OpenCastle } from '../../castle/createCastle';
import type { Player } from '../../player/movement';
import { puttingTogether } from '../fit/crossbow/onPage';
import type { LongShotRoof } from '../fit/crossbow/roof';
import type { MinigameResult, Round } from '../frame';
import { standsAside } from '../../ropes/sliding';
import { downTheRope } from './downTheRope';
import type { Body, Playing, Spot } from '../minigame';
import { play } from './onPage';
import type { Range } from './place';
import { rangeOn, ropeLeft } from './scene';

export type LongShotPart = 'together' | 'shot' | 'ride';
/**
 * One of the two, on the roof that was found for both; or, after a hit, one of the riders down its rope as the way out:
 * who, those who went down it before them, and all who go down it, in order.
 */
export interface LaidLongShot {
  readonly part: LongShotPart; readonly roof: LongShotRoof; readonly round: Round; readonly seed: number;
  readonly who?: string; readonly before?: readonly string[]; readonly riders?: readonly string[];
}

export const isLaidPart = (laid: unknown): laid is LaidLongShot => typeof laid === 'object' && laid !== null && 'part' in laid && 'roof' in laid;

/** What a beat of the heist's does on the roof, and then the player is where they were. */
export function partOfHeist(castle: Pick<OpenCastle, 'ropes'>, { part, roof, round, seed }: LaidLongShot): Playing {
  const own: Playing = part === 'together' ? puttingTogether(roof.place, round, seed, roof.clear) : play(rangeOn(roof, round, seed), true);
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

export const RIDE_TASK = 'Down the rope.';

/**
 * Down the rope that the hit left, as one of the crew's way out: cut up to its top, and down it, the picture behind them,
 * to where they stand aside at its foot, by those who went before. Nothing is asked of the hands, and it costs nothing
 * but its time. Undefined where the rope is not in the castle.
 */
export function rideOfHeist(castle: Pick<OpenCastle, 'ropes' | 'level'>, { roof, round, who = 'fox', before = [], riders = [who] }: LaidLongShot): Playing | undefined {
  const [high, low] = roof.rope.ends.map(({ at }) => at);
  const rope = castle.ropes.all.find(({ ends: [a, b] }) => a.at.x === high.x && a.at.y === high.y && a.at.z === high.z && b.at.x === low.x && b.at.y === low.y && b.at.z === low.z);
  const k = Math.max(0, riders.indexOf(who));
  const ride = rope && downTheRope(castle.ropes, rope, [who], [standsAside(rope, k, riders.length, castle.level)]);
  if (!rope || !ride) return undefined;
  const { down } = ride.ride.riders[0];
  const yaw = Math.atan2(-down.x, -down.z);
  const gone = before.map((one) => ({ who: one, at: { ...standsAside(rope, riders.indexOf(one), riders.length, castle.level), yaw }, doing: { feels: 'delighted' as const } }));
  let seconds = 0;
  let result: MinigameResult | undefined;
  return {
    round, who, isCutTo: true, isUnhurried: true, isUnstoppable: true,
    tick(step) {
      if (result) return;
      ride.tick(step);
      seconds += step;
      if (ride.isDone) result = { quality: 1, grade: 'well', seconds, par: seconds, noises: 0, mistakes: 0, clean: 0 };
    },
    get body() { return ride.body; },
    camera: (step) => ride.camera(step),
    says: { task: RIDE_TASK },
    button: '', meter: undefined, meterName: '',
    get seconds() { return seconds; },
    get par() { return seconds; },
    another: 'Another rope',
    counts: { clean: ['', ''], mistakes: ['', ''] },
    get result() { return result; },
    // Nothing to be told of it: the escape that follows says who went.
    verdict: undefined,
    get ends() { return ride.ends; },
    others: [],
    friends: gone,
    draw() {},
    dispose() { castle.ropes.bend(rope.id, undefined); },
  };
}

/** As `beginLaid` has it: one of the heist's two, a ride down after a hit, or the shot alone from the battlements. */
export const beginLaid = (castle: Pick<OpenCastle, 'ropes' | 'level'>, laid: unknown): Playing | undefined => (isLaidPart(laid) ? (laid.part === 'ride' ? rideOfHeist(castle, laid) : partOfHeist(castle, laid)) : play(laid as Range));
