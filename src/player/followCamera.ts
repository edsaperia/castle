// The camera behind the fox, for the third-person view: plain numbers over the level, as the movement is.
//
// It turns about a point at the fox's shoulders and wants to stand behind it, a little above and over the right
// shoulder. The straight line out to there is tried with the same collision the player walks with, a little at a time;
// where it meets anything the camera stops short, so that it never sees through a wall. Under a roof, where that line is
// short, it looks for a better place among a few more (the other shoulder, higher, over the head) by how far out it can be there
// and how far it sees, and goes over to it smoothly. Where there is no room in any, it is at the fox's eye instead, which
// is the first-person view.
import { metres } from '../scale';
import type { Level } from './level';
import { EYE_HEIGHT, STEEPEST_LOOK } from './measures';
import type { View } from './walk';

export const FOLLOW = {
  /** The point turned about, over the feet: about the shoulders. */
  pivot: metres(1.55),
  /** How far behind it the camera wants to be, along the way the player looks. */
  behind: metres(2.8),
  /** And to the right, so that the fox stands off the middle of the picture, and above. */
  right: metres(0.4),
  above: metres(0.45),
  /** It looks a little further down than the player does, so that the fox's feet are in the picture. */
  tilt: 0.12,
  /** How near the camera may come to anything. Far more than the corners of its nearest picture plane. */
  clearance: metres(0.2),
  /** With less room than this on the line it is at the eye; it comes back out only with `roomy`. */
  tight: metres(0.7),
  roomy: metres(1),
  /**
   * The other places it may stand in under a roof: how far behind, right and above, how much further down it looks, and
   * what counts against it. The last is steep, for where there is no room in the rest.
   */
  others: [
    { behind: metres(2.8), right: metres(-0.4), above: metres(0.45), tilt: 0.12, costs: 0 },
    { behind: metres(2.6), right: 0, above: metres(1), tilt: 0.24, costs: 0 },
    { behind: metres(1.3), right: metres(0.2), above: metres(1.5), tilt: 0.65, costs: 0 },
    { behind: metres(0.45), right: 0, above: metres(1.75), tilt: 0.85, costs: 0.5 },
  ],
  /** It looks for one when the usual line has less room than this, and goes back once that has `enough`. */
  short: metres(1.9),
  enough: metres(2.4),
  /** A place counts by its room, up to this, and by how far it sees ahead, up to so far, weighed against that. */
  best: metres(2.2),
  sight: metres(5),
  sightCounts: 0.7,
  /** Another place must be so much better, and is not left again for so many seconds. */
  better: 0.15,
  settled: 0.5,
  /** How quickly it goes over: the share still to go after a second, but no faster than so much a second. */
  goOver: Math.exp(-5),
  goFastest: metres(6),
  /** One more place is tried so often, in seconds. */
  tryEvery: 0.04,
  /** Under a roof: something within this overhead. */
  roof: metres(14),
  /** Aiming down the crossbow's sights: close over the right shoulder, looking exactly where the player does. */
  aim: { behind: metres(1.2), right: metres(0.5), above: metres(0.2) },
  /** How quickly it closes in to aim and goes back: the share still to go after a second. */
  aiming: Math.exp(-6),
  /** Looking past the player at something close before them: so much further to that side, and up. */
  peek: { aside: metres(0.45), above: metres(0.2) },
  /** How quickly it goes there and back: the share still to go after a second. */
  peeking: Math.exp(-4),
  /** How quickly it eases back out once there is room again: the share still to go after a second. */
  easeOut: Math.exp(-3),
} as const;

/** Where to draw from, with how far from the pivot that is, and whether it is the fox's own eye. */
export interface FollowView extends View {
  readonly distance: number;
  readonly isFirstPerson: boolean;
}

export interface FollowCamera {
  /** Where to draw from, for an eye where `walk.view()` has it, `seconds` after the last picture, aiming or not; or peeking past the player at what is close before them. */
  follow(eye: View, seconds: number, isAiming?: boolean, isPeeking?: boolean): FollowView;
}

/** Steps along the line, as a share of the clearance; the edge is then found more closely by halves. */
const STEP = 0.5;
const HALVINGS = 7;

/** Whether a camera at a place would come within the clearance of anything. */
const isBlocked = (level: Level, x: number, y: number, z: number) =>
  level.nearest(x, z, y - FOLLOW.clearance, y + FOLLOW.clearance, FOLLOW.clearance) !== undefined;

/**
 * How far along the line from `from` by `way` the camera can go, as a share of it, before it would come within the
 * clearance of anything. The start is taken to be free: it is inside the player's own body.
 */
export function freeShare(level: Level, from: readonly [number, number, number], way: readonly [number, number, number]): number {
  const length = Math.hypot(...way);
  if (length === 0) return 1;
  const at = (share: number) => isBlocked(level, from[0] + way[0] * share, from[1] + way[1] * share, from[2] + way[2] * share);
  const steps = Math.ceil(length / (FOLLOW.clearance * STEP));
  for (let i = 1; i <= steps; i++) {
    if (!at(i / steps)) continue;
    let [free, blocked] = [(i - 1) / steps, i / steps];
    for (let k = 0; k < HALVINGS; k++) {
      const middle = (free + blocked) / 2;
      if (at(middle)) blocked = middle;
      else free = middle;
    }
    return free;
  }
  return 1;
}

/** Where the camera stands about the pivot, and how much further down than the player it looks. */
interface Place { readonly behind: number; readonly right: number; readonly above: number; readonly tilt: number; readonly costs: number }
const HOME: Place = { behind: FOLLOW.behind, right: FOLLOW.right, above: FOLLOW.above, tilt: FOLLOW.tilt, costs: 0 };
const PLACES: readonly Place[] = [HOME, ...FOLLOW.others];
/** Where it looks from a place to see how far it sees: so many radians to the left, all a little down. */
const GLANCES = [0, 0.4, -0.4, 0.8, -0.8];
const GLANCE_DOWN = 0.3;

const lengthOf = ({ behind, right, above }: Place) => Math.hypot(behind, right, above);

/** The line out from the pivot to a place, for a player who looks along yaw and pitch. */
function lineTo({ behind, right, above }: Place, yaw: number, pitch: number): readonly [number, number, number] {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  // Back along the way the player looks, then to the right of it and up.
  return [sin * Math.cos(pitch) * behind + cos * right, -Math.sin(pitch) * behind + above, cos * Math.cos(pitch) * behind - sin * right];
}

export function createFollowCamera(level: Level): FollowCamera {
  /** How far out the camera is, as a share of the whole line, and whether it is at the eye. */
  let shown: number | undefined;
  let isFirstPerson = false;
  /** How far in to the aim it has come, 0 to 1. */
  let aim = 0;
  /** And how far out to peek past the player. */
  let peek = 0;
  /** The place it goes to, how good each was when last tried, and where it is on its way over. */
  let chosen = 0;
  const scores = PLACES.map(() => 0);
  let at: Place = HOME;
  let [sinceTried, sinceChosen, next] = [0, 0, 1];

  /** How good a place is: its room, and how far it sees from there. */
  function scoreOf(place: Place, pivot: readonly [number, number, number], yaw: number, pitch: number, free?: number): number {
    const way = lineTo(place, yaw, pitch);
    const share = free ?? freeShare(level, pivot, way);
    const room = share * Math.hypot(...way);
    if (room < FOLLOW.tight) return 0;
    const [x, y, z] = [pivot[0] + way[0] * share, pivot[1] + way[1] * share, pivot[2] + way[2] * share];
    let sight = 0;
    for (const aside of GLANCES) {
      const [dx, dz] = [-Math.sin(yaw + aside) * Math.cos(GLANCE_DOWN), -Math.cos(yaw + aside) * Math.cos(GLANCE_DOWN)];
      sight += (level.cast!(x, y, z, dx, -Math.sin(GLANCE_DOWN), dz, FOLLOW.sight)?.distance ?? FOLLOW.sight) / FOLLOW.sight / GLANCES.length;
    }
    return Math.min(room, FOLLOW.best) / FOLLOW.best + FOLLOW.sightCounts * sight - place.costs;
  }

  /** Chooses the place to go to: the usual one but where it is short of room, under a roof. */
  function choose(pivot: readonly [number, number, number], yaw: number, pitch: number, seconds: number) {
    const isFirst = shown === undefined;
    sinceTried += seconds;
    sinceChosen += seconds;
    if (!isFirst && sinceTried < FOLLOW.tryEvery) return;
    sinceTried = 0;
    const way = lineTo(HOME, yaw, pitch);
    const share = freeShare(level, pivot, way);
    const room = share * Math.hypot(...way);
    const isRoofed = () => level.cast!(pivot[0], pivot[1], pivot[2], 0, 1, 0, FOLLOW.roof) !== undefined;
    const isShort = room < (chosen ? FOLLOW.enough : FOLLOW.short) && isRoofed();
    const isSettled = isFirst || sinceChosen > FOLLOW.settled;
    if (!isShort) {
      // Out in the open at once.
      if (chosen && (isSettled || !isRoofed())) [chosen, sinceChosen] = [0, 0];
      scores.fill(0);
      return;
    }
    scores[0] = scoreOf(HOME, pivot, yaw, pitch, share);
    // One more at a time, or all at once in the first picture.
    for (let k = 1; k < PLACES.length; k++) if (isFirst || k === next) scores[k] = scoreOf(PLACES[k], pivot, yaw, pitch);
    next = (next % (PLACES.length - 1)) + 1;
    const best = scores.indexOf(Math.max(...scores));
    if (best !== chosen && isSettled && (isFirst || scores[best] > scores[chosen] + FOLLOW.better)) [chosen, sinceChosen] = [best, 0];
  }

  return {
    follow(eye, seconds, isAiming = false, isPeeking = false) {
      peek = (isPeeking ? 1 : 0) - ((isPeeking ? 1 : 0) - peek) * FOLLOW.peeking ** seconds;
      aim = (isAiming ? 1 : 0) - ((isAiming ? 1 : 0) - aim) * FOLLOW.aiming ** seconds;
      const { yaw, pitch } = eye;
      const pivot = [eye.x, eye.y - EYE_HEIGHT + FOLLOW.pivot, eye.z] as const;
      if (isAiming || !level.cast) chosen = 0;
      else choose(pivot, yaw, pitch, seconds);
      const to = PLACES[chosen];
      if (at !== to) {
        const left = shown === undefined ? 0 : FOLLOW.goOver ** seconds;
        // By a share of what is left, but all of it no faster than so much a second.
        const most = Math.max(Math.abs(to.behind - at.behind), Math.abs(to.right - at.right), Math.abs(to.above - at.above));
        const share = shown === undefined ? 1 : Math.min(1 - left, (FOLLOW.goFastest * seconds) / Math.max(1e-9, most));
        const near = (key: keyof Place) => at[key] + (to[key] - at[key]) * share;
        const on = { behind: near('behind'), right: near('right'), above: near('above'), tilt: near('tilt'), costs: 0 };
        const before = at;
        at = Math.abs(on.behind - to.behind) + Math.abs(on.right - to.right) + Math.abs(on.above - to.above) + Math.abs(on.tilt - to.tilt) < 1e-3 ? to : on;
        // As far out as it was, on a line that is longer or shorter now.
        if (shown !== undefined) shown = Math.min(1, (shown * lengthOf(before)) / lengthOf(at));
      }
      const between = (out: number, closer: number) => out + (closer - out) * aim;
      const way = lineTo({ behind: between(at.behind, FOLLOW.aim.behind), right: between(at.right + (at.right < 0 ? -1 : 1) * FOLLOW.peek.aside * peek, FOLLOW.aim.right), above: between(at.above + FOLLOW.peek.above * peek, FOLLOW.aim.above), tilt: 0, costs: 0 }, yaw, pitch);
      const length = Math.hypot(...way);
      const free = freeShare(level, pivot, way);
      // In at once, so that nothing ever comes between; out gently, so that it does not jump about by doorways.
      shown = shown === undefined || free < shown ? free : free - (free - shown) * FOLLOW.easeOut ** seconds;
      const room = free * length;
      isFirstPerson = room < (isFirstPerson ? FOLLOW.roomy : FOLLOW.tight);
      if (isFirstPerson) return { ...eye, distance: 0, isFirstPerson };
      return {
        x: pivot[0] + way[0] * shown,
        y: pivot[1] + way[1] * shown,
        z: pivot[2] + way[2] * shown,
        yaw, pitch: Math.max(-STEEPEST_LOOK, pitch - at.tilt * (1 - aim)), distance: shown * length, isFirstPerson,
      };
    },
  };
}
