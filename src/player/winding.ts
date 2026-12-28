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
  /** And to the steps from nearly any way: coming in aslant, a way down may be 140° round behind. */
  knownSteps: 2.9,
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

/**
 * The camera behind somebody on a spiral stair. Straight behind them the wall is a metre and a half away, but past the newel
 * it is across the well: so it looks this far outward of the way they face, and stands so much further back. By how far they
 * face from straight out to the wall, in radians: how far from straight out it looks. At the door of a landing it looks past the newel
 * to that; along the steps, out over them; and in from a doorway, straight.
 */
const LOOKS: readonly (readonly [faces: number, looks: number])[] = [[0, 0.37], [0.87, 0.6], [1.85, 1], [2.3, 1.5], [Math.PI, Math.PI]];
/** All of it this near to the middle, and none of it at the reach of the stair, for whoever comes and goes by a door. */
const WELL = metres(2.05);
/** Facing straight out it stays on the side of the newel that it was on, until they have turned so far past that. */
const STAYS = 0.25;

/** How far to turn the camera from the way they face, to the left, on a spiral stair; `before` is how far it is turned now. */
export function swingOn(spiral: Spiral, at: { x: number; z: number; yaw: number }, before: number): number {
  const [dx, dz] = [at.x - spiral.at[0], at.z - spiral.at[1]];
  const out = Math.hypot(dx, dz);
  if (out < 1e-6) return 0;
  // To the left of straight out.
  const faces = turnBetween(Math.atan2(-dx, -dz), at.yaw);
  const isLeft = Math.abs(faces) < STAYS && before !== 0 ? faces + before > 0 : faces > 0;
  const size = isLeft === faces > 0 ? Math.abs(faces) : 0;
  const next = LOOKS.findIndex(([from]) => from >= size);
  const [[a, from], [b, to]] = next > 0 ? [LOOKS[next - 1], LOOKS[next]] : [LOOKS[0], LOOKS[1]];
  const looks = (from + ((to - from) * (size - a)) / (b - a)) * (isLeft ? 1 : -1);
  return (looks - faces) * Math.min(1, Math.max(0, (WINDING.reach - out) / (WINDING.reach - WELL)));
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
  if (off(way) > (!isOnLanding ? WINDING.along : known ? WINDING.knownSteps : WINDING.onLanding)) return 0;
  const next = angle + way * WINDING.ahead;
  // On a landing, only where the steps go on that way: at the foot and at the head one walks on.
  if (isOnLanding) {
    const on = angle + way * 1.1;
    const step = level.surfaceBelow(cx + WINDING.out * Math.cos(on), cz - WINDING.out * Math.sin(on), player.y + metres(0.9), player.y - metres(0.9));
    if (step === undefined || Math.sign(step - player.y) !== way || Math.abs(step - player.y) < metres(0.1)) return 0;
  }
  return turnTo(cx + WINDING.out * Math.cos(next), cz - WINDING.out * Math.sin(next));
}
