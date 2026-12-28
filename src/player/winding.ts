// On a spiral stair, whoever pushes forward goes round it: the walk turns with the steps, so that nobody has to steer by a
// wall that is all there is to see (#333's strangers went down one floor in 12 and 18 moves, a turn and half a step each).
// It lets go of whoever turns off, as to a landing's door. Plain numbers, with no browser.
import { metres } from '../scale';
import type { Level, Spiral } from './level';
import type { Player, Wish } from './movement';

export const WINDING = {
  /** It is walked so far from its middle, as the castle's route checks walk it, and turned with only this near to it. */
  out: metres(1.24),
  reach: metres(2.1),
  /** It looks so far round ahead, in radians: about one step. */
  ahead: 0.45,
  /** Whoever faces within so many radians of the way of the steps goes with them; and so little, on a landing, for there one may want its door. */
  along: 1.25,
  onLanding: 0.7,
  /** Pushed less than this it does nothing; and it turns no faster than so many radians a second. */
  least: 0.3,
  fastest: 2.6,
  /** The share of what is left to turn after a second. */
  eases: Math.exp(-6),
  /** Within this of a landing's height is on it. */
  landing: metres(0.12),
  /** Turned by hand, it leaves them alone for so long. */
  waits: 0.35,
} as const;

const turnBetween = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** The spiral stair that somebody is on, between its foot and its head. */
export function spiralUnder({ pieces }: Pick<Level, 'pieces'>, { x, y, z }: { x: number; y: number; z: number }): Spiral | undefined {
  return pieces?.spirals?.find(({ at, foot, head }) => Math.hypot(x - at[0], z - at[1]) < WINDING.reach && y > foot - WINDING.landing && y < head + WINDING.landing);
}

/** By how much to turn a player who walks, to the left, for the steps to be before them after `seconds`; 0 anywhere but on a spiral stair. */
export function windingOf(level: Level, player: Player, { forward, right }: Wish, seconds: number): number {
  if (forward < WINDING.least || Math.abs(right) > forward || !player.standing) return 0;
  const spiral = spiralUnder(level, player);
  if (!spiral) return 0;
  const [cx, cz] = spiral.at;
  // Round it, seen from above, against the clock: the way up.
  const angle = Math.atan2(-(player.z - cz), player.x - cx);
  const tangent = (way: 1 | -1) => { const [dx, dz] = [-Math.sin(angle) * way, -Math.cos(angle) * way]; return Math.atan2(-dx, -dz); };
  const way = Math.abs(turnBetween(player.yaw, tangent(1))) < Math.abs(turnBetween(player.yaw, tangent(-1))) ? 1 : -1;
  const off = Math.abs(turnBetween(player.yaw, tangent(way)));
  const over = ((player.y - spiral.foot) % spiral.floor + spiral.floor) % spiral.floor;
  const isOnLanding = over < WINDING.landing || over > spiral.floor - WINDING.landing;
  if (off > (isOnLanding ? WINDING.onLanding : WINDING.along)) return 0;
  const next = angle + way * WINDING.ahead;
  const to = [cx + WINDING.out * Math.cos(next), cz - WINDING.out * Math.sin(next)] as const;
  // On a landing, only where the steps go on that way: at the foot and at the head one walks on.
  if (isOnLanding) {
    const on = angle + way * 1.1;
    const step = level.surfaceBelow(cx + WINDING.out * Math.cos(on), cz - WINDING.out * Math.sin(on), player.y + metres(0.9), player.y - metres(0.9));
    if (step === undefined || Math.sign(step - player.y) !== way || Math.abs(step - player.y) < metres(0.1)) return 0;
  }
  const left = turnBetween(player.yaw, Math.atan2(player.x - to[0], player.z - to[1]));
  const by = left * (1 - WINDING.eases ** seconds) * Math.min(1, forward * 1.5);
  return Math.sign(by) * Math.min(Math.abs(by), WINDING.fastest * seconds);
}
