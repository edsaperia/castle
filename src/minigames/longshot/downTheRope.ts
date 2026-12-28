// Down the long shot's rope, one after another (#276, docs/LONG_SHOT.md, *Down the rope*): Fox first, as he shot it, and
// the picture rides behind him as it rode behind the bolt; then, from beside the post under the open umbrella, it looks up
// the rope at the rest coming down it. Nothing is asked of the hands. The sliding is the rope's own (`src/ropes/sliding.ts`).
// Plain data.
import { add, sub, vec, type Vec } from '../../play/vec';
import { metres } from '../../scale';
import type { CastleRope, Ropes } from '../../ropes/ropes';
import { rideDown, type RideDown, type Sliding } from '../../ropes/sliding';
import type { Body, Friend, Seen, Spot } from '../minigame';

/** The picture behind and over the one it rides with, and how quickly it comes to where it would be. */
const RIDES = { behind: metres(4.5), over: metres(1.2), eases: 3 } as const;
/** From beside the foot, where it watches the rest come down: so far aside and back from it, at an eye's height. */
const WATCHES = { aside: metres(3), back: metres(4), high: metres(1.6) } as const;

export interface DownTheRope {
  readonly ride: RideDown;
  readonly isDone: boolean;
  tick(seconds: number): void;
  readonly body: Body;
  readonly friends: readonly Friend[];
  camera(seconds: number): Seen;
  readonly ends: Spot;
}

const yawOf = (way: Vec) => Math.atan2(-way.x, -way.z);
const looking = (from: Vec, to: Vec): Seen => ({ ...from, yaw: yawOf(sub(to, from)), pitch: Math.atan2(to.y - from.y, Math.hypot(to.x - from.x, to.z - from.z)) });
const hangs = (on: Sliding) => on.phase === 'gets on' || on.phase === 'slides' || (on.phase === 'gets off' && on.since < 0.25);
/** As the crew are drawn: the feet, facing down the rope, hanging from it by the paws or standing. */
const bodyOf = (on: Sliding): Body => ({ ...on.feet, yaw: yawOf(on.down), standing: !hangs(on), vy: 0, doing: hangs(on) ? { hold: { on: 'rope', up: [0, 1, 0], isPulled: false }, feels: 'delighted' } : { feels: 'delighted' } });

/** Whoever is named, down the rope that was left, the first of them the one played. Undefined for a rope that does not slope. */
/** `asides`: where each stands once down, if not by turns from the foot (`standsAside`). */
export function downTheRope(ropes: Pick<Ropes, 'bend'>, rope: CastleRope, who: readonly string[], asides?: readonly Vec[]): DownTheRope | undefined {
  const riding = rideDown(rope, who, asides);
  if (!riding) return undefined;
  const ride: RideDown = riding;
  const { top, foot } = rope.stands!;
  const down = ride.riders[0].down;
  let eye: Vec | undefined;

  /** Where the picture would be now: behind the first while he is on it; then by the foot, on whoever is coming. */
  function wished(): { from: Vec; at: Vec } {
    const [first, ...rest] = ride.riders;
    if (first.phase !== 'down' && first.phase !== 'gets off') {
      const { paws } = first;
      const at = vec(paws.x, paws.y - metres(0.6), paws.z);
      // Behind him along the rope, which is clear air, a little over it; behind where he stands as he gets on.
      const from = first.phase === 'gets on' ? add(vec(top.x, top.y + metres(1.7) + RIDES.over, top.z), down, -RIDES.behind) : add(add(paws, down, -RIDES.behind), vec(0, RIDES.over, 0));
      return { from, at };
    }
    const coming = rest.find((one) => one.phase !== 'down') ?? rest.at(-1) ?? first;
    const aside = vec(-down.z, 0, down.x);
    const from = add(add(vec(foot.x, foot.y + WATCHES.high, foot.z), aside, WATCHES.aside), down, WATCHES.back);
    return { from, at: vec(coming.paws.x, coming.paws.y - metres(0.8), coming.paws.z) };
  }

  return {
    ride,
    get isDone() { return ride.isDone; },
    tick(seconds) {
      ride.tick(seconds);
      // The rope gives under whoever is furthest on it, for the drawing.
      const on = ride.riders.find(({ phase }) => phase === 'slides');
      ropes.bend(rope.id, on?.paws);
    },
    get body() { return bodyOf(ride.riders[0]); },
    get friends() { return ride.riders.slice(1).map((one) => ({ who: one.who, at: { ...one.feet, yaw: yawOf(one.down) }, doing: bodyOf(one).doing })); },
    camera(seconds) {
      const { from, at } = wished();
      eye = eye ? add(eye, sub(from, eye), Math.min(1, seconds * RIDES.eases)) : from;
      return { ...looking(eye, at), body: 1 };
    },
    get ends() { return { ...ride.riders[0].feet, yaw: yawOf(down) }; },
  };
}
