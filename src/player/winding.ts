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
const LOOKS: readonly (readonly [faces: number, looks: number])[] = [[0, 0.37], [0.87, 0.7], [Math.PI / 2, 1.28], [2.3, 1.5], [Math.PI, Math.PI]];
/** All of it this near to the middle, and none of it at the reach of the stair, for whoever comes and goes by a door. */
const WELL = metres(2.05);
/** Facing straight out it stays on the side of the newel that it was on, until they have turned so far past that. */
const STAYS = 0.25;

/**
 * On the steps it looks to one side, up them or down them, and stands across the well from there (`ACROSS`), whichever way
 * they face: `looks` so far round from straight out, and `sways` by so much either way as they turn, for a swipe to be seen
 * to do something. Over that whole sway the next steps and the animal are both in the picture, for every stance on them.
 * Where the way on is known it is that side, but for whoever faces back the other way, between `from` and `to` round from
 * straight out: they see what they turned to. Else it is the side they face; and it `stays` where it was until they have
 * turned so far past any of these edges, or it would flip. On a landing whose steps go down it is so far round (`landing`), and sways by so much.
 */
const SIDE = { up: { looks: 1.2, sways: 0.45 }, down: { looks: 1.3, sways: 0.3 }, middle: 1.35, slower: 0.6, back: { from: -1.3, to: -2.1 }, stays: 0.35, landing: 0.7, swaysOnLanding: 0.25 };

/** Which side of straight out the camera looks to on the steps, up them (1, to the left) or down (-1), for one who faces so far round from there, if it `was` on a side. */
function sideOf(faces: number, on: 1 | -1 | undefined, was: number): 1 | -1 {
  if (on) {
    const to = faces * on;
    const slack = was === 0 ? 0 : was === on ? -SIDE.stays / 2 : SIDE.stays / 2;
    return to < SIDE.back.from + slack && to > SIDE.back.to - slack ? (-on as 1 | -1) : on;
  }
  const isNearEdge = Math.min(Math.abs(faces), Math.PI - Math.abs(faces)) < SIDE.stays;
  return isNearEdge && was !== 0 ? (was as 1 | -1) : faces >= 0 ? 1 : -1;
}

/** How far to turn the camera from the way they face, to the left, on a spiral stair; `before` is how far it is turned now, and `on` which way they are to go, 1 up and -1 down, where that is known; on a landing or not. */
export function swingOn(spiral: Spiral, at: { x: number; z: number; yaw: number }, before: number, on?: 1 | -1, isOnLanding = false): number {
  const [dx, dz] = [at.x - spiral.at[0], at.z - spiral.at[1]];
  const out = Math.hypot(dx, dz);
  if (out < 1e-6) return 0;
  const near = Math.min(1, Math.max(0, (WINDING.reach - out) / (WINDING.reach - WELL)));
  // To the left of straight out.
  const faces = turnBetween(Math.atan2(-dx, -dz), at.yaw);
  // On a landing with steps down, whichever way they face: straight in from the door is right round from straight out, and at any edge it would flip.
  if (on === -1 && isOnLanding) return turnBetween(faces, -SIDE.landing + SIDE.swaysOnLanding * Math.sin(faces)) * near;
  if (on === undefined && isOnLanding) {
    // Which way they go is not known here, nor whether they want the door: past the newel, by the way they face.
    const isLeft = Math.abs(faces) < STAYS && before !== 0 ? faces + before > 0 : faces > 0;
    const size = isLeft === faces > 0 ? Math.abs(faces) : 0;
    const next = LOOKS.findIndex(([from]) => from >= size);
    const [[a, from], [b, to]] = next > 0 ? [LOOKS[next - 1], LOOKS[next]] : [LOOKS[0], LOOKS[1]];
    return ((from + ((to - from) * (size - a)) / (b - a)) * (isLeft ? 1 : -1) - faces) * near;
  }
  const looked = turnBetween(0, faces + before);
  const side = sideOf(faces, on, before === 0 || Math.abs(looked) > 2.2 ? 0 : Math.sign(looked));
  // How far round to that side they face, counted on past the newel.
  const past = faces * side < SIDE.back.to ? faces * side + 2 * Math.PI : faces * side;
  const { looks, sways } = side > 0 ? SIDE.up : SIDE.down;
  return turnBetween(faces, side * (looks + sways * Math.sin((past - SIDE.middle) * SIDE.slower))) * near;
}

/**
 * So far round from straight out the camera stands across the well, up them or down them, for one that looks further round than
 * `from`; and it goes with the look beyond `to`. For one who walks, that is behind them or over the right shoulder, as
 * everywhere else, so that it does not cross over at every stair.
 */
const ACROSS = { up: 1.25, down: 1, from: 0.75, to: 2 };

/** How far the camera looks, to the left, from straight across to them, where it stands across the well: it stays there as the look sways; and how far it looks to the side of the steps up, 0 for down to 1. */
export function acrossOn(spiral: Spiral, { x, z }: { x: number; z: number }, yaw: number): { by: number; up: number } {
  const looks = turnBetween(Math.atan2(spiral.at[0] - x, spiral.at[1] - z), yaw);
  const size = Math.abs(looks);
  const across = looks > 0 ? ACROSS.up : ACROSS.down;
  const stands = size < ACROSS.from ? (size * across) / ACROSS.from : size < ACROSS.to ? across : across + ((size - ACROSS.to) * (Math.PI - across)) / (Math.PI - ACROSS.to);
  return { by: Math.sign(looks) * (size - stands), up: Math.min(1, Math.max(0, 0.5 + looks / ACROSS.from / 2)) };
}

/** Where somebody means to get off a spiral stair, where that is known: the height of the landing, and its door. */
export interface OffAt { readonly y: number; readonly door: readonly [x: number, z: number] }

/** Whether somebody at that height is on one of its landings. */
export function isOnLandingOf({ foot, floor }: Spiral, y: number): boolean {
  const over = (((y - foot) % floor) + floor) % floor;
  return over < WINDING.landing || over > floor - WINDING.landing;
}

/** The angle somebody is at on it, seen from above and against the clock, which is the way up. */
const angleOn = ({ at: [cx, cz] }: Spiral, { x, z }: { x: number; z: number }) => Math.atan2(cz - z, x - cx);

/** How its steps rise where somebody is on it, to the east and to the south, as rise over run: one floor each time round. */
export function riseOn(spiral: Spiral, at: { x: number; z: number }): { x: number; z: number } {
  const angle = angleOn(spiral, at);
  const steepness = spiral.floor / (2 * Math.PI * WINDING.out);
  return { x: -Math.sin(angle) * steepness, z: -Math.cos(angle) * steepness };
}

/** Which way somebody goes round a spiral stair for as long as they hold the stick: 1 up, -1 down; and how it was held as they set off, in radians to the left. */
export interface Going { readonly way: 1 | -1; readonly stick: number }

/** What the walk does on a spiral stair: how far the player turns, to the left, the wish they walk by then, and which way they go round. */
export interface Steered { readonly turn: number; readonly wish: Wish; readonly going?: Going }

/** A stick held within this of straight on, in radians, goes somewhere; further round it steps back, as anywhere. */
const FORWARDS = 1.9;
/** Held over by more than this from how it was as they set off, it means another way. */
const ANOTHER = 1;

/**
 * Somebody who pushes the stick on a spiral stair. It goes by the picture, which looks `aside` of the way they face, to the
 * left: towards steps that are seen, they go on along those, and keep to that way round until they let go. By the way they
 * face, a push at the steps in the picture went back up, or under them (two strangers in Goosemere).
 */
export function steerRound(level: Level, player: Player, wish: Wish, seconds: number, aside: number, offAt?: OffAt, before?: Going): Steered {
  const push = Math.hypot(wish.right, wish.forward);
  const stick = Math.atan2(-wish.right, wish.forward);
  if (push < WINDING.least || Math.abs(stick) > FORWARDS || !player.standing || !spiralUnder(level, player)) return { turn: 0, wish };
  const kept = before && Math.abs(turnBetween(before.stick, stick)) < ANOTHER ? before : undefined;
  const { turn, left = 0, way } = round(level, player, push, seconds, offAt, player.yaw + aside + stick, kept?.way);
  if (way === undefined) return { turn: 0, wish: { ...wish, right: -Math.sin(aside + stick) * push, forward: Math.cos(aside + stick) * push } };
  // Round to it first, and then on.
  return { turn, wish: { ...wish, right: 0, forward: push * Math.max(0.1, Math.cos(Math.min(Math.PI / 2, left))) }, ...(way !== 0 && { going: kept ?? { way, stick } }) };
}

/**
 * By how much to turn a player who walks, to the left, for the steps to be before them after `seconds`; 0 anywhere but on a
 * spiral stair. With `offAt`, on to the steps that lead there, and at that landing towards its door.
 */
export function windingOf(level: Level, player: Player, { forward, right }: Wish, seconds: number, offAt?: OffAt): number {
  return forward < WINDING.least || Math.abs(right) > forward || !player.standing ? 0 : round(level, player, forward, seconds, offAt).turn;
}

/** The same for one who means to go by `heading`, or is going round one way already; with how much is `left` to turn, and which way round that is, 0 for a landing's door, or none if it is neither. */
function round(level: Level, player: Player, forward: number, seconds: number, offAt?: OffAt, heading = player.yaw, kept?: 1 | -1): { turn: number; left?: number; way?: 1 | -1 | 0 } {
  const spiral = spiralUnder(level, player);
  if (!spiral) return { turn: 0 };
  const [cx, cz] = spiral.at;
  const angle = angleOn(spiral, player);
  const isOnLanding = isOnLandingOf(spiral, player.y);
  const turnTo = (x: number, z: number) => {
    const left = turnBetween(player.yaw, Math.atan2(player.x - x, player.z - z));
    const by = left * (1 - WINDING.eases ** seconds) * Math.min(1, forward * 1.5);
    return { turn: Math.sign(by) * Math.min(Math.abs(by), WINDING.fastest * seconds), left: Math.abs(left) };
  };
  const toYaw = (x: number, z: number) => Math.abs(turnBetween(heading, Math.atan2(player.x - x, player.z - z)));
  if (offAt && isOnLanding && Math.abs(player.y - offAt.y) < WINDING.landing) {
    const [x, z] = offAt.door;
    // Not for one who has turned away from it, nor in the doorway itself.
    return toYaw(x, z) < WINDING.known && Math.hypot(x - player.x, z - player.z) > metres(0.5) ? { ...turnTo(x, z), way: 0 } : { turn: 0 };
  }
  const tangent = (way: 1 | -1) => Math.atan2(Math.sin(angle) * way, Math.cos(angle) * way);
  const off = (way: 1 | -1) => Math.abs(turnBetween(heading, tangent(way)));
  const known = offAt && (offAt.y > player.y ? 1 : -1);
  // On the steps, the way that is known but for one who plainly means the other.
  const way = kept ?? (known && (isOnLanding || off(known) < WINDING.known) ? known : off(1) < off(-1) ? 1 : -1);
  if (!kept && off(way) > (!isOnLanding ? (way === known ? WINDING.known : WINDING.along) : known ? WINDING.knownSteps : WINDING.onLanding)) return { turn: 0 };
  const next = angle + way * WINDING.ahead;
  // On a landing, only where the steps go on that way: at the foot and at the head one walks on.
  if (isOnLanding) {
    const on = angle + way * 1.1;
    const step = level.surfaceBelow(cx + WINDING.out * Math.cos(on), cz - WINDING.out * Math.sin(on), player.y + metres(0.9), player.y - metres(0.9));
    if (step === undefined || Math.sign(step - player.y) !== way || Math.abs(step - player.y) < metres(0.1)) return { turn: 0 };
  }
  return { ...turnTo(cx + WINDING.out * Math.cos(next), cz - WINDING.out * Math.sin(next)), way };
}
