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
  /** But where the way is known, within this: one comes in at a landing's door across the way of the steps. */
  known: 1.9,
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

/** Where somebody means to get off a spiral stair, where that is known: the height of the landing, and its door. */
export interface OffAt { readonly y: number; readonly door: readonly [x: number, z: number] }

/** The angle somebody is at on it, seen from above and against the clock, which is the way up. */
const angleOn = ({ at: [cx, cz] }: Spiral, { x, z }: { x: number; z: number }) => Math.atan2(cz - z, x - cx);

/** How its steps rise where somebody is on it, to the east and to the south, as rise over run: one floor each time round. */
export function riseOn(spiral: Spiral, at: { x: number; z: number }): { x: number; z: number } {
  const angle = angleOn(spiral, at);
  const steepness = spiral.floor / (2 * Math.PI * WINDING.out);
  return { x: -Math.sin(angle) * steepness, z: -Math.cos(angle) * steepness };
}

/**
 * By how much to turn a player who walks, to the left, for the steps to be before them after `seconds`; 0 anywhere but on a
 * spiral stair. With `offAt`, on to the steps that lead there, and at that landing towards its door.
 */
export function windingOf(level: Level, player: Player, { forward, right }: Wish, seconds: number, offAt?: OffAt): number {
  if (forward < WINDING.least || Math.abs(right) > forward || !player.standing) return 0;
  const spiral = spiralUnder(level, player);
  if (!spiral) return 0;
  const [cx, cz] = spiral.at;
  const angle = angleOn(spiral, player);
  const over = ((player.y - spiral.foot) % spiral.floor + spiral.floor) % spiral.floor;
  const isOnLanding = over < WINDING.landing || over > spiral.floor - WINDING.landing;
  const turnTo = (x: number, z: number) => {
    const by = turnBetween(player.yaw, Math.atan2(player.x - x, player.z - z)) * (1 - WINDING.eases ** seconds) * Math.min(1, forward * 1.5);
    return Math.sign(by) * Math.min(Math.abs(by), WINDING.fastest * seconds);
  };
  const toYaw = (x: number, z: number) => Math.abs(turnBetween(player.yaw, Math.atan2(player.x - x, player.z - z)));
  if (offAt && isOnLanding && Math.abs(player.y - offAt.y) < WINDING.landing) {
    const [x, z] = offAt.door;
    // Not for one who has turned away from it, nor in the doorway itself.
    return toYaw(x, z) < WINDING.known && Math.hypot(x - player.x, z - player.z) > metres(0.5) ? turnTo(x, z) : 0;
  }
  const tangent = (way: 1 | -1) => Math.atan2(Math.sin(angle) * way, Math.cos(angle) * way);
  const off = (way: 1 | -1) => Math.abs(turnBetween(player.yaw, tangent(way)));
  const known = offAt && (offAt.y > player.y ? 1 : -1);
  const way = isOnLanding && known ? known : off(1) < off(-1) ? 1 : -1;
  if (off(way) > (!isOnLanding ? WINDING.along : known ? WINDING.known : WINDING.onLanding)) return 0;
  const next = angle + way * WINDING.ahead;
  // On a landing, only where the steps go on that way: at the foot and at the head one walks on.
  if (isOnLanding) {
    const on = angle + way * 1.1;
    const step = level.surfaceBelow(cx + WINDING.out * Math.cos(on), cz - WINDING.out * Math.sin(on), player.y + metres(0.9), player.y - metres(0.9));
    if (step === undefined || Math.sign(step - player.y) !== way || Math.abs(step - player.y) < metres(0.1)) return 0;
  }
  return turnTo(cx + WINDING.out * Math.cos(next), cz - WINDING.out * Math.sin(next));
}
