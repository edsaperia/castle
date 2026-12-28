// Up and down a rope that hangs by a wall, for any of the crew: from where one stands at its foot, up the wall, over the
// edge that it holds on, and on to where one stands at the top. Whoever left it went that way, so nothing is in it.
import { add, length, sub, unit, vec, type Vec } from '../play/vec';
import { metres } from '../scale';
import type { CastleRope } from './ropes';

/** The feet are so far under the edge when the paws are at it, and so far over it as one goes across. */
const UNDER = metres(1.45);
const OVER = metres(0.06);
/** How fast each of them goes up, and anybody down, along the rope. Dog is heavy for it. */
export const UP: Readonly<Record<string, number>> = { fox: metres(2), mouse: metres(2.3), bat: metres(2.9), dachshund: metres(1.1) };
export const DOWN = metres(4.6);

/** The way of the feet, from the foot to the top. */
export function wayUp({ ends: [{ at: edge }], stands }: CastleRope): readonly Vec[] {
  const { foot, top } = stands!;
  const under = Math.max(foot.y, edge.y - UNDER);
  return [foot, vec(foot.x, under, foot.z), vec(edge.x, edge.y + OVER, edge.z), top];
}

export interface OnRope {
  readonly rope: CastleRope;
  /** So far along the way from the foot; `long` is the top. */
  readonly along: number;
  readonly long: number;
  readonly at: Vec;
  /** Hanging on it still, and not going over the edge: the paws are on the rope. */
  readonly isHanging: boolean;
  /** The way out from the wall, level. */
  readonly out: Vec;
}

export function onRope(rope: CastleRope, along: number): OnRope {
  const way = wayUp(rope);
  const { foot, top } = rope.stands!;
  const lengths = way.slice(1).map((to, i) => length(sub(to, way[i])));
  const long = lengths.reduce((sum, one) => sum + one, 0);
  const own = Math.min(long, Math.max(0, along));
  const flat = vec(foot.x - top.x, 0, foot.z - top.z);
  const out = length(flat) > 1e-6 ? unit(flat) : vec(0, 0, 1);
  let left = own;
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i] || i === lengths.length - 1) {
      const share = lengths[i] > 0 ? Math.min(1, left / lengths[i]) : 1;
      return { rope, along: own, long, at: add(way[i], sub(way[i + 1], way[i]), share), isHanging: i === 0, out };
    }
    left -= lengths[i];
  }
  return { rope, along: own, long, at: foot, isHanging: true, out };
}

/** One tick on it: `up` is 1 to go up and -1 to go down, and 0 hangs where it is. Undefined for `on` once one stands again. */
export function goOnRope(on: OnRope, who: string, up: number, seconds: number): { at: Vec; on: OnRope | undefined; stands?: 'top' | 'foot' } {
  const next = onRope(on.rope, on.along + (up > 0 ? up * (UP[who] ?? UP.fox) : up * DOWN) * seconds);
  if (up > 0 && next.along >= next.long) return { at: next.at, on: undefined, stands: 'top' };
  if (up < 0 && next.along <= 0) return { at: next.at, on: undefined, stands: 'foot' };
  return { at: next.at, on: next };
}
