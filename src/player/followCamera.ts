// The camera behind the fox, for the third-person view: plain numbers over the level, as the movement is.
//
// It turns about a point at the fox's shoulders and wants to stand behind it, a little above and over the right
// shoulder. The straight line out to there is tried with the same collision the player walks with, a little at a time;
// where it meets anything the camera stops short, so that it never sees through a wall. Under a roof, where that line is
// short, it looks for a better place among a few more (the other shoulder, higher, over the head) by how far out it can be there
// and how far it sees, and goes over to it smoothly. Where there is no room in any, it is at the fox's eye instead, which
// is the first-person view.
import { TALL } from '../crew/tall';
import { metres } from '../scale';
import type { Level, Spiral } from './level';
import { EYE_HEIGHT, STEEPEST_LOOK } from './measures';
import type { View } from './walk';
import { acrossOn, isOnLandingOf, riseOn, spiralUnder, swingOn } from './winding';

export const FOLLOW = {
  /** The point turned about, over the feet: about the shoulders. */
  pivot: metres(1.55),
  /** That is for one as tall as the fox. For a shorter one it is lower by all that they lack: or close in it looks over their heads. */
  tall: TALL.fox,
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
    { behind: metres(2.4), right: metres(0.3), above: metres(0.9), tilt: 0.22, costs: 0 },
    // Close and well aside, so that the animal stands off the middle of the picture and what is ahead is clear (#201).
    { behind: metres(1.3), right: metres(0.75), above: metres(0.45), tilt: 0.1, costs: 0 },
    { behind: metres(1.3), right: metres(-0.75), above: metres(0.45), tilt: 0.1, costs: 0 },
    // At the shoulder, as when aiming, or just over the head: the animal is thinned out of the picture there, and it looks
    // ahead, not down, for those who are walking there want to see where they go.
    { behind: metres(0.6), right: metres(0.45), above: metres(0.3), tilt: 0.05, costs: 0.25 },
    { behind: metres(0.5), right: metres(0.15), above: metres(0.95), tilt: 0.25, costs: 0.3 },
  ],
  /** However it stands, it never looks more than 25° further down than level unless the player looks down (#201). */
  steepest: (25 * Math.PI) / 180,
  /**
   * But down a stair, it looks down along the steps, or the next of them are never in the picture: by the slope walked down
   * just now, as rise over run, from the first of these on and wholly from the second, but not where it is steeper than any stair (`fall`), which is a fall; so far down at the most; and
   * learnt and forgotten by a factor of e for each so much walked. `eases`: the share of the way there still to go after a second. `body`: how much of the animal is drawn at least.
   */
  downhill: { from: 0.2, whole: 0.4, fall: 1.7, most: (32 * Math.PI) / 180, over: metres(0.8), eases: Math.exp(-3), body: 0.85 },
  /** The next steps are looked for so far on. */
  nextSteps: [metres(0.9), metres(1.3), metres(1.7)],
  /** Crossing to the other side of the player must be so much better again, for a doorway must not swing it to and fro. */
  crossing: 0.3,
  /** More again, fading by e every `forget` seconds, just after it has crossed; and for that long it does not come back across
   * to the usual line under a roof, even where that line is clear again. */
  recross: 0.6,
  forget: 2,
  /** And never until the usual line has been short this long: a doorway's jamb, passed at a walk, does not swing it over. */
  crossAfter: 1.2,
  /** How near the animal begins to stand in the line of sight, and from how far it does so wholly, as the places are weighed. */
  weighs: { gone: metres(0.9), whole: metres(2.2) },
  /** A place where the animal stands in the line of sight counts for less: by so much, until it is so far aside. */
  inTheWay: 0.5,
  clearAside: metres(0.4),
  /** It looks so far ahead, in seconds, at where the player is going, and starts to come in before the line is cut there. */
  foresee: 0.3,
  /** And at so many moments on the way there, for a pillar or a jamb may sweep through the line and be past it by then. */
  moments: 4,
  /** As the player walks, a turn of so much either way is foreseen too, at the walking pace (1.4 m/s) and above. */
  mayTurn: 0.35,
  /** But only a guess is no reason to come in nearer than this, where the animal is still drawn whole: held in for turns that never came, it was thinned in half of all pictures. */
  mayTurnNearest: metres(2),
  walking: metres(1.4),
  turning: 1,
  comeIn: Math.exp(-10),
  /** But no faster than so much a second, for as long as there is time. */
  comeInFastest: metres(6),
  /** With less time than that takes, so fast; what is left then is a jump, if the line is cut after all: a turn may well stop short of it. */
  comeInHurried: metres(9),
  /** The animal is drawn whole from this far, and thinned out to nothing by this near, where it would fill the picture. From 1.5 m, as it was, it was hardly to be seen in tight places. */
  whole: metres(1.2),
  gone: metres(0.5),
  /** The animal as the camera reckons it, an upright cylinder. Where it would hide what is straight ahead, it is thinned
   * out, to `thinnest` where it would hide `thinBy` of it or more, so that it never stands in the way of what the player looks at. */
  figure: { radius: metres(0.25), height: metres(1.75) },
  thinnest: 0.65,
  /** Past guards it is thinned further, for seeing them counts for more. */
  thinnestBefore: 0.3,
  thinBy: 0.4,
  /** For one who stands still it is not thinned for that, but past guards: strangers saw it see-through "very often indoors". The share still to go there and back after a second. */
  thinsAsOneGoes: Math.exp(-5),
  /** That begins only as the camera comes in from this far, and is whole by `thinnedAt`: further off it hides no more of
   * what is ahead than on the usual line (2.86 m), where it stands below that as it always has. */
  thinFrom: metres(1.9),
  thinnedAt: metres(1.5),
  /** Into the eye and out of it: the share still to go after a second, so that it glides there and does not jump. */
  toEye: Math.exp(-8),
  /** And out of it sooner, for until then there is nobody in the picture. */
  fromEye: Math.exp(-14),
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
  /**
   * With something to keep in view (`Kept`), such as a guard to get past: a place from which it cannot be seen, though the
   * player's own eyes have it, counts for so much less; one from which the animal stands before it, for that share of it;
   * and it goes over to one that can sooner than it would for want of room.
   */
  hides: 0.9,
  behindFigure: 0.6,
  /** The animal's head hides what is far off for so much to each side of its middle, ears and all. */
  earToEar: metres(0.38),
  /** To see something it goes over no faster than this a second, for the player to follow where it went; and there, so much of the animal is drawn at least. */
  keepFastest: metres(3),
  keepBody: 0.35,
  keepAfter: 0.35,
  /** And stays there until the usual place has had it in view for so long. */
  keepFor: 1.5,
  /** Then these may be stood in too. */
  keeping: [
    { behind: metres(2.2), right: metres(0.95), above: metres(0.5), tilt: 0.12, costs: 0.05 },
    { behind: metres(2.2), right: metres(-0.95), above: metres(0.5), tilt: 0.12, costs: 0.05 },
    { behind: metres(1.7), right: metres(0.25), above: metres(1.2), tilt: 0.3, costs: 0.1 },
  ],
  /** What of him is looked at, aside of his middle and over his feet: his head, his chest and both his sides. */
  keptAt: [[0, metres(1.6)], [0, metres(1.1)], [metres(0.2), metres(1.1)], [metres(-0.2), metres(1.1)]],
  /** Aiming down the crossbow's sights: close over the right shoulder, looking exactly where the player does. */
  aim: { behind: metres(1.2), right: metres(0.5), above: metres(0.2) },
  /** How quickly it closes in to aim and goes back: the share still to go after a second. */
  aiming: Math.exp(-6),
  /** Looking past the player at something close before them: so much further to that side, and up. */
  peek: { aside: metres(0.45), above: metres(0.2) },
  /** How quickly it goes there and back: the share still to go after a second. */
  peeking: Math.exp(-4),
  /**
   * With a wall right behind, and so less room than `short` on the usual line, it looks aside of the way the player faces, where
   * there is `room` for the animal: by the least of these that has it, in radians, to either side. The way ahead is still in the
   * picture, which is 51° wide to each side. It looks straight again once the usual line has `enough`. Tried so
   * often, in seconds, and only once it has been short for `after`, or for `walking` while the player walks on: a pillar passed at a walk swings nothing, nor does anything while another of its places has the room. In the open, only where it would be at the eye.
   * `wide`: before a wall this near (`wall`), where there is nothing to see that way, as in a doorway turned to its side, it goes round as far as these if
   * less has no room, and at once where it would be at the eye: or there was nobody in the picture and nothing but stone.
   * At the eye there, in a corner where none has `room`, it goes wherever the most is, but `least`, and to the other side if there is none on this; and at the eye before a room as far as `farthest`, with the turn.
   * On a spiral stair, for one with their back to the newel, before a wall as near as `wallOnStair`, to whichever side has the room, where none of its places has any.
   */
  aside: { short: metres(1.75), room: metres(2.1), enough: metres(2.1), by: [0.3, 0.45, 0.6], against: 0.3, wide: [0.9, 1.2, 1.5], farthest: 0.8, least: metres(1.1), wall: metres(1.5), wallOnStair: metres(2), tryEvery: 0.08, after: 0.3, walking: 0.9 },
  /** On a spiral stair it goes round to look across the well: the share still to go after a second, and no faster than so many radians a second; faster in at the head of one, where on its way round it is at the animal's eye. `unseen`: and as good as at once while the animal is not in the picture at all, for there is only a wall to be seen till it is round. */
  swings: { eases: Math.exp(-5), fastest: 2.2, atHead: 3.5, unseen: 12, easesUnseen: Math.exp(-14) },
  /**
   * There it stands higher, over the steps, wherever it has this much room, and until it has less than `wellWhole`; and the
   * animal, who hides nothing but the wall, is drawn whole from so near. Looking down the steps it stands higher and nearer (`wellDown`), wholly so once it looks so far down for them, or the animal is before them, and as high for a small one.
   */
  well: { behind: metres(2.2), right: 0, above: metres(1), tilt: 0.26, costs: 0 },
  wellDown: { behind: metres(2), above: metres(1.4), wholeAt: 0.4 },
  /** And on a landing from which the way goes down, from well aside, or the animal stands before the first of the steps; with at least this much room. */
  wellHead: { behind: metres(2.6), right: metres(1.2), above: metres(1), tilt: 0.26, costs: 0 },
  wellHeadRoom: metres(1),
  wellRoom: metres(1.7),
  wellWhole: metres(1.4),
  /** How quickly it eases back out once there is room again: the share still to go after a second. */
  easeOut: Math.exp(-3),
  /** And on a spiral stair, where the way in past the doorpost brings it close for a moment, and wherever it is nearer than `thinnedAt`. */
  easeOutOnStair: Math.exp(-6),
} as const;

/** Where to draw from, with how far from the pivot that is, and whether it is the fox's own eye. */
export interface FollowView extends View {
  readonly distance: number;
  readonly isFirstPerson: boolean;
  /** How much of the player's animal to draw, from 1, whole, to 0, not at all: it is thinned out as the camera comes close. */
  readonly body?: number;
  /** Which of its places it is going to or at: 0 the usual one, then `FOLLOW.others` in turn. */
  readonly place?: number;
}

/** Something to keep in view while the player's own eyes have it: its foot, and how much it counts, 1 for a guard. */
export interface Kept { readonly x: number; readonly y: number; readonly z: number; readonly counts: number }

export interface FollowCamera {
  /** Where to draw from, for an eye where `walk.view()` has it, `seconds` after the last picture, aiming or not; or peeking past the player at what is close before them; and with what is to be kept in view, if anything is. */
  follow(eye: View, seconds: number, isAiming?: boolean, isPeeking?: boolean, kept?: readonly Kept[]): FollowView;
  /** How far aside of the way the player faces it looks for want of room, to the left; 0 on a spiral stair, where the steps lead. */
  readonly looksAside: number;
  /** How far the picture looks aside of the way they face for any reason, that of a spiral stair too. */
  readonly turned: number;
  /** On a spiral stair, which way the player is to go, where that is known: 1 up, -1 down. The picture keeps to that side. */
  on?: 1 | -1;
  /** How tall the animal is, if not as tall as the fox: the point turned about is over it by as much. */
  tall?: number;
  /** The same, for the player to be turned by as they push the stick: the way it looks is theirs from then on, and the picture stays as it is. */
  takeAside(): number;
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
const USUAL = 1 + FOLLOW.others.length;
const PLACES: readonly Place[] = [HOME, ...FOLLOW.others, ...FOLLOW.keeping, FOLLOW.well, FOLLOW.wellHead];
/** Which of them is the one on a spiral stair, across its well. */
const WELL = PLACES.length - 2;
/** And on a landing whose steps go down. */
const HEAD = PLACES.length - 1;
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

/** The place across a spiral stair's well, for a look along `yaw`, so far `down` the steps, 0 to 1, and one who lacks so much of the fox's height: it stays where it is as the look sways, and so moves about the look. */
function wellPlace(spiral: Spiral, at: { x: number; z: number }, yaw: number, down: number, lacks: number): Place {
  const by = acrossOn(spiral, at, yaw);
  const [behind, above] = (['behind', 'above'] as const).map((key) => FOLLOW.well[key] + (FOLLOW.wellDown[key] - FOLLOW.well[key]) * down);
  return { ...FOLLOW.well, behind: behind * Math.cos(by), right: -behind * Math.sin(by), above: above + lacks * down };
}

/** Whether the animal, with its feet at that height, stands between the camera and a place. */
function isBehindFigure(camera: readonly number[], place: readonly number[], eye: View, feet: number, radius: number = FOLLOW.figure.radius, height: number = FOLLOW.figure.height): boolean {
  // Where the line is within the animal's side, and whether it is between its feet and its top there.
  const [dx, dy, dz] = [place[0] - camera[0], place[1] - camera[1], place[2] - camera[2]];
  const [ox, oz] = [camera[0] - eye.x, camera[2] - eye.z];
  const [a, b, c] = [dx * dx + dz * dz, 2 * (ox * dx + oz * dz), ox * ox + oz * oz - radius ** 2];
  const disc = b * b - 4 * a * c;
  if (a < 1e-12 || disc < 0) return false;
  const [t0, t1] = [Math.max(0, (-b - Math.sqrt(disc)) / (2 * a)), Math.min(1, (-b + Math.sqrt(disc)) / (2 * a))];
  if (t0 > t1) return false;
  const [y0, y1] = [camera[1] + dy * t0, camera[1] + dy * t1];
  return Math.max(y0, y1) >= feet && Math.min(y0, y1) <= feet + height;
}

/** How much of what is straight ahead of the eye (a patch 0.8 m square, 4 m on) the animal would hide from the camera, 0 to 1,
 * counted at 3 by 3 points of it. */
export function hiddenByFigure(camera: readonly [number, number, number], eye: View, height: number = FOLLOW.figure.height): number {
  const [fx, fz] = [-Math.sin(eye.yaw), -Math.cos(eye.yaw)];
  const feet = eye.y - EYE_HEIGHT;
  let hidden = 0;
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      const ahead = [eye.x + fx * 2 - fz * 0.2 * i, eye.y + Math.sin(eye.pitch) * 2 + 0.2 * j, eye.z + fz * 2 + fx * 0.2 * i];
      if (isBehindFigure(camera, ahead, eye, feet, undefined, height)) hidden++;
    }
  }
  return hidden / 9;
}

/** With `isStraight` it never looks aside for want of room: for a minigame that turns the player itself. */
export function createFollowCamera(whole: Level, isStraight = false): FollowCamera {
  // Through the door leaves that stand open, which are drawn thin before it: nothing hides behind one but the view.
  const level = whole.pastLeaves ?? whole;
  /** How far out the camera is, as a share of the whole line, and whether it is at the eye. */
  let shown: number | undefined;
  let isFirstPerson = false;
  /** How far over the feet it turns, for one as tall as this animal is. */
  let pivotOver: number = FOLLOW.pivot;
  /** How far it has gone into the eye, 0 to 1: it glides there and back. */
  let eyeShare = 0;
  let hasStarted = false;
  /** The last eye seen, to tell where the player is going; and how far in the line will soon be cut. */
  let lastEye: View | undefined;
  let soon = 1;
  /** How the ground has risen under the player's last steps, to the east and to the south, as rise over run. */
  let rises = { x: 0, z: 0 };
  /** And how far down it looks for that. */
  let downhill = 0;
  /** How the player turns as they go, in radians to the left for each unit of the way. */
  let bends = 0;
  /** How far round from the way the player faces it looks, to the left: on a spiral stair. */
  let swing: number | undefined;
  /** How far aside it looks for want of room, and how long ago that was last tried. */
  let [aside, sinceAside, cramped] = [0, Infinity, 0];
  /** Which way the player last turned: 1 to the left. It looks aside on that side first, or a swipe would show less than it asked. */
  let turnedTo = 1;
  let lastFaced: number | undefined;
  /** How far out it was at the last picture. */
  let wasOut = 0;
  let isWinding = false;
  /** Whether there was room across a spiral stair's well when it was last tried. */
  let isAcross = false;
  /** How far in to the aim it has come, 0 to 1. */
  let aim = 0;
  /** How far they are walking, 0 standing still to 1. */
  let going = 0;
  /** And how far out to peek past the player. */
  let peek = 0;
  /** The place it goes to, how good each was when last tried, and where it is on its way over. */
  let chosen = 0;
  const scores = PLACES.map(() => 0);
  let at: Place = HOME;
  /** Its places; the one across a spiral stair's well stays where it is as the look sways, and so moves about the look. */
  const places = [...PLACES];
  let [sinceTried, sinceChosen, next] = [0, 0, 1];
  let [sinceCrossed, shortFor] = [Infinity, 0];
  /** What there is to keep in view that the player's own eyes have now, and for how long the place it goes to has not. */
  let [wanted, hiddenFor, lostAgo]: [{ point: readonly [number, number, number]; counts: number }[], number, number] = [[], 0, Infinity];

  const isSeen = (x: number, y: number, z: number, [px, py, pz]: readonly [number, number, number]) => {
    const [dx, dy, dz] = [px - x, py - y, pz - z];
    const far = Math.hypot(dx, dy, dz);
    return far < 1e-6 || level.cast!(x, y, z, dx / far, dy / far, dz / far, far - 0.02) === undefined;
  };

  /** How much of what is to be kept in view is not, from a place so far out. */
  function lostFrom(place: Place, pivot: readonly [number, number, number], eye: View, share: number): number {
    if (!wanted.length) return 0;
    const way = lineTo(place, eye.yaw, eye.pitch);
    const [x, y, z] = [pivot[0] + way[0] * share, pivot[1] + way[1] * share, pivot[2] + way[2] * share];
    const isDrawn = share * Math.hypot(...way) > FOLLOW.weighs.gone;
    return wanted.reduce((sum, { point, counts }) => sum + (!isSeen(x, y, z, point) ? counts : isDrawn && isBehindFigure([x, y, z], point, eye, eye.y - EYE_HEIGHT, FOLLOW.earToEar) ? counts * FOLLOW.behindFigure : 0), 0);
  }

  /** How far to look aside of the way the player faces, or of what it would `rather`, for there to be room. */
  function asideOf(own: View, rather: number, least: number, isOnStair: boolean): number {
    const pivot = [own.x, own.y - EYE_HEIGHT + pivotOver, own.z] as const;
    const line = { ...HOME, right: 0 };
    // Faced by a wall, as one who stands in a doorway and turns to its side, there is nothing to see that way.
    const isFaced = level.cast!(own.x, own.y, own.z, -Math.sin(own.yaw), 0, -Math.cos(own.yaw), isOnStair ? FOLLOW.aside.wallOnStair : FOLLOW.aside.wall) !== undefined;
    const roomAt = (by: number) => freeShare(level, pivot, lineTo(line, own.yaw + by, own.pitch)) * lengthOf(line);
    /** Whether it could stand anywhere that way, but at the eye. */
    const hasPlace = (by: number) => PLACES.slice(0, USUAL).some((place) => freeShare(level, pivot, lineTo(place, own.yaw + by, own.pitch)) * lengthOf(place) >= FOLLOW.roomy);
    const room = roomAt(rather);
    const hasRoom = room >= (aside === rather ? least : Math.max(least, FOLLOW.aside.enough));
    if (hasRoom || (!isOnStair && aside === rather && swing !== undefined && wasOut >= FOLLOW.aside.short) || (room >= FOLLOW.tight && level.cast!(...pivot, 0, 1, 0, FOLLOW.roof) === undefined)) {
      cramped = 0;
      return rather;
    }
    cramped += sinceAside;
    // In at a stair's door at once, and soon wherever the animal is gone from the picture.
    if (!isOnStair && !(isFaced && room < FOLLOW.tight) && swing !== undefined && aside === rather && cramped < (wasOut >= FOLLOW.gone && lastEye && Math.hypot(own.x - lastEye.x, own.z - lastEye.z) > 1e-4 ? FOLLOW.aside.walking : FOLLOW.aside.after)) return rather;
    // The side it is on already first, so that it does not go to and fro.
    const side = Math.sign(aside || rather) || turnedTo;
    // Far aside, taken in the middle of a turn, it comes back as soon as less of it will do, or there is something ahead.
    const isFar = !isOnStair && Math.abs(aside) > FOLLOW.aside.by[2];
    if (aside !== rather && !isFar && roomAt(aside) >= FOLLOW.aside.short) return aside;
    for (const by of FOLLOW.aside.by) if (roomAt(by * side) >= FOLLOW.aside.room) return by * side;
    // Against a turn hardly at all: a swipe of 60 degrees moved the picture by 17.
    for (const by of FOLLOW.aside.by) if ((by <= FOLLOW.aside.against || rather !== 0) && roomAt(-by * side) >= FOLLOW.aside.room) return -by * side;
    // Last, far round: along the doorway, or the corridor whose wall it is.
    if (isFaced && isFar && roomAt(aside) >= FOLLOW.aside.short) return aside;
    // On a stair only where it would be at the eye; and by the newel only one side has the room, over the steps below.
    if (isOnStair && hasPlace(rather)) return rather;
    const isAtEye = room < FOLLOW.tight;
    if (isFaced) {
      // At the eye before a wall there is nothing in the picture but stone, and so nothing to lose by going against the turn.
      const sides = isOnStair || isAtEye ? [side, -side] : [side];
      for (const to of sides) {
        for (const by of FOLLOW.aside.wide) if (roomAt(by * to) >= FOLLOW.aside.room) return by * to;
        // In a corner none may have so much: then wherever the most is, if the animal can be seen from there.
        let [best, most] = [rather, FOLLOW.aside.least as number];
        if (isAtEye) for (const by of [...FOLLOW.aside.by, ...FOLLOW.aside.wide]) {
          const has = roomAt(by * to);
          if (has > most + 0.05) [best, most] = [by * to, has];
        }
        if (best !== rather) return best;
      }
      return rather;
    }
    // Before a room, only as far as that what is straight ahead is still in the picture, and on with the turn.
    if (isAtEye && !isOnStair && roomAt(FOLLOW.aside.farthest * side) >= FOLLOW.aside.room) return FOLLOW.aside.farthest * side;
    return rather;
  }

  /** How good a place is: its room, and how far it sees from there. */
  function scoreOf(place: Place, pivot: readonly [number, number, number], eye: View, free?: number): number {
    const { yaw, pitch } = eye;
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
    // From where the animal would be drawn whole, it must stand aside of what is straight ahead.
    const length = Math.hypot(...way) * share;
    const aside = Math.abs(place.right) * share;
    const inTheWay = length < FOLLOW.weighs.gone ? 0 : Math.max(0, 1 - aside / FOLLOW.clearAside) * Math.min(1, (length - FOLLOW.weighs.gone) / (FOLLOW.weighs.whole - FOLLOW.weighs.gone));
    return Math.min(room, FOLLOW.best) / FOLLOW.best + FOLLOW.sightCounts * sight - place.costs - FOLLOW.inTheWay * inTheWay - FOLLOW.hides * lostFrom(place, pivot, eye, share);
  }

  /** Chooses the place to go to: the usual one but where it is short of room, under a roof. */
  function choose(pivot: readonly [number, number, number], eye: View, seconds: number, kept: readonly Kept[]) {
    const { yaw, pitch } = eye;
    const isFirst = shown === undefined;
    sinceTried += seconds;
    sinceChosen += seconds;
    sinceCrossed += seconds;
    shortFor += seconds;
    hiddenFor += seconds;
    if (!isFirst && sinceTried < FOLLOW.tryEvery) return;
    sinceTried = 0;
    const way = lineTo(HOME, yaw, pitch);
    const share = freeShare(level, pivot, way);
    const room = share * Math.hypot(...way);
    const isRoofed = () => level.cast!(pivot[0], pivot[1], pivot[2], 0, 1, 0, FOLLOW.roof) !== undefined;
    // Only what is ahead of the player, and what their own eyes have.
    wanted = kept.flatMap(({ x, y, z, counts }) => {
      const far = Math.hypot(x - eye.x, z - eye.z);
      if (far < 1e-6 || -Math.sin(yaw) * (x - eye.x) - Math.cos(yaw) * (z - eye.z) < 0.5 * far) return [];
      const [ax, az] = [(z - eye.z) / far, (eye.x - x) / far];
      const seen = FOLLOW.keptAt.map(([aside, over]) => [x + ax * aside, y + over, z + az * aside] as const).filter((point) => isSeen(eye.x, eye.y, eye.z, point));
      return seen.map((point) => ({ point, counts: counts / seen.length }));
    });
    // Down a stair, the next steps too, round the way that the player has been turning.
    if (downhill > 0.25) {
      const steps = FOLLOW.nextSteps.flatMap((on) => {
        const round = yaw + (bends * on) / 2;
        const [x, z] = [eye.x - Math.sin(round) * on, eye.z - Math.cos(round) * on];
        const feet = eye.y - EYE_HEIGHT;
        const y = level.surfaceBelow(x, z, feet + metres(0.2), feet - on * 1.2);
        return y === undefined ? [] : [[x, y + metres(0.05), z] as const];
      }).filter((point) => isSeen(eye.x, eye.y, eye.z, point));
      wanted.push(...steps.map((point) => ({ point, counts: 1 / steps.length })));
    }
    const isLost = lostFrom(HOME, pivot, eye, share) > 0.25;
    lostAgo = isLost ? 0 : lostAgo + FOLLOW.tryEvery;
    if (!wanted.length || lostFrom(places[chosen], pivot, eye, chosen ? freeShare(level, pivot, lineTo(places[chosen], yaw, pitch)) : share) <= 0.25) hiddenFor = 0;
    const isShort = isLost || (room < (chosen ? FOLLOW.enough : FOLLOW.short) && isRoofed());
    // With no room left where it is going, all the others are tried at once, and it may cross over.
    const isLosing = !kept.length && freeShare(level, pivot, lineTo(places[chosen], yaw, pitch)) * lengthOf(places[chosen]) < FOLLOW.roomy;
    const isSettled = isFirst || sinceChosen > FOLLOW.settled;
    if (!isShort) {
      shortFor = 0;
      // Out in the open at once.
      const isHeld = (places[chosen].right < 0 && sinceCrossed < FOLLOW.forget) || (lostAgo < FOLLOW.keepFor && lostFrom(places[chosen], pivot, eye, freeShare(level, pivot, lineTo(places[chosen], yaw, pitch))) <= 0.25);
      if (chosen && ((isSettled && !isHeld) || !isRoofed())) {
        if (places[chosen].right < 0) sinceCrossed = 0;
        [chosen, sinceChosen] = [0, 0];
      }
      scores.fill(0);
      return;
    }
    scores[0] = scoreOf(HOME, pivot, eye, share);
    // One more at a time, or all at once in the first picture.
    const count = kept.length ? WELL : USUAL;
    // The well's own is not one of these.
    for (let k = 1; k < WELL; k++) if (k >= count) scores[k] = 0; else if (isFirst || isLosing || k === next) scores[k] = scoreOf(places[k], pivot, eye);
    next = (next % (count - 1)) + 1;
    // A place on the other side of the player counts for less, so that a doorway does not swing it to and fro, and for less
    // again just after it has crossed, so that it does not swing straight back.
    const crosses = (k: number) => Math.sign(places[k].right) * Math.sign(places[chosen].right) < 0;
    // At the eye, anywhere with room is better.
    const isAtEye = isLosing && scores[chosen] === 0;
    const worth = (k: number) => (crosses(k) && !isFirst && !isLosing && shortFor < FOLLOW.crossAfter && hiddenFor < FOLLOW.keepAfter ? -Infinity : scores[k] - (crosses(k) && !isAtEye ? FOLLOW.crossing + FOLLOW.recross * Math.exp(-sinceCrossed / FOLLOW.forget) : 0));
    let best = 0;
    for (let k = 1; k < places.length; k++) if (worth(k) > worth(best)) best = k;
    if (best !== chosen && isSettled && (isFirst || worth(best) > scores[chosen] + (isAtEye ? 0 : FOLLOW.better))) {
      if (crosses(best)) sinceCrossed = 0;
      [chosen, sinceChosen] = [best, 0];
    }
  }

  return {
    get looksAside() { return isWinding ? 0 : swing ?? 0; },
    get turned() { return swing ?? 0; },
    on: undefined,
    tall: undefined,
    takeAside() {
      const by = isWinding ? 0 : swing ?? 0;
      if (by === 0) return 0;
      [swing, aside, cramped] = [0, 0, 0];
      if (lastFaced !== undefined) lastFaced += by;
      return by;
    },
    follow(own, seconds, isAiming = false, isPeeking = false, kept = []) {
      const lacks = FOLLOW.tall - (this.tall ?? FOLLOW.tall);
      pivotOver = FOLLOW.pivot - lacks;
      // A small one takes no more of the picture from nearer: 1 m from the dog is as 1.4 m from the fox.
      const size = 1 - lacks / FOLLOW.tall;
      const spiral = level.cast && spiralUnder(whole, { x: own.x, y: own.y - EYE_HEIGHT, z: own.z });
      const isOnLanding = spiral !== undefined && isOnLandingOf(spiral, own.y - EYE_HEIGHT);
      const isAtHead = isOnLanding && this.on === -1;
      const rather = spiral && !isAiming ? swingOn(spiral, own, swing ?? 0, this.on, isOnLanding) : 0;
      sinceAside += seconds;
      const turnedBy = lastFaced === undefined ? 0 : Math.atan2(Math.sin(own.yaw - lastFaced), Math.cos(own.yaw - lastFaced));
      if (Math.abs(turnedBy) > 1e-3) turnedTo = Math.sign(turnedBy);
      lastFaced = own.yaw;
      isWinding = spiral !== undefined;
      const down = Math.min(1, downhill / FOLLOW.wellDown.wholeAt);
      /** Whether there is room across the well for looking so far round, on the steps: then nothing else is asked for. */
      const hasWell = (by: number) => {
        if (!spiral || isOnLanding) return false;
        const place = wellPlace(spiral, own, own.yaw + by, down, lacks);
        return freeShare(level, [own.x, own.y - EYE_HEIGHT + pivotOver, own.z], lineTo(place, own.yaw + by, own.pitch)) * lengthOf(place) > FOLLOW.wellRoom;
      };
      if (isAiming || !level.cast || kept.length || isAtHead || (isStraight && !spiral)) aside = rather;
      else if (sinceAside >= FOLLOW.aside.tryEvery || swing === undefined) {
        isAcross = hasWell(rather);
        [aside, sinceAside] = [isAcross ? rather : asideOf(own, rather, FOLLOW.aside.short, spiral !== undefined), 0];
      } else if (isAcross) aside = rather;
      const swings = aside;
      // With nobody in the picture there is nothing to lose sight of, and only a wall to look at.
      const [fastest, eases] = wasOut < FOLLOW.gone && hasStarted ? [FOLLOW.swings.unseen, FOLLOW.swings.easesUnseen] : [isAtHead ? FOLLOW.swings.atHead : FOLLOW.swings.fastest, FOLLOW.swings.eases];
      const round = swing === undefined ? swings : swing + Math.sign(swings - swing) * Math.min(Math.abs(swings - swing) * (1 - eases ** seconds), fastest * seconds);
      swing = Math.abs(round - swings) < 1e-4 ? swings : round;
      // All that follows is as if they faced the way it looks.
      const eye: View = swing === 0 ? own : { ...own, yaw: own.yaw + swing };
      peek = (isPeeking ? 1 : 0) - ((isPeeking ? 1 : 0) - peek) * FOLLOW.peeking ** seconds;
      aim = (isAiming ? 1 : 0) - ((isAiming ? 1 : 0) - aim) * FOLLOW.aiming ** seconds;
      const pace = lastEye && seconds > 0 ? Math.min(1, Math.hypot(eye.x - lastEye.x, eye.z - lastEye.z) / seconds / (FOLLOW.walking / 2)) : 0;
      going = pace - (pace - going) * FOLLOW.thinsAsOneGoes ** seconds;
      const { yaw, pitch } = eye;
      const pivot = [eye.x, eye.y - EYE_HEIGHT + pivotOver, eye.z] as const;
      if (spiral) {
        const was = places[WELL];
        places[WELL] = wellPlace(spiral, own, yaw, down, lacks);
        if (at === was) at = places[WELL];
      }
      const isInWell = spiral !== undefined && (Math.abs(swings) > 0.2 || !isOnLanding) && freeShare(level, pivot, lineTo(places[WELL], yaw, pitch)) * lengthOf(places[WELL]) > (chosen === WELL ? FOLLOW.wellWhole : FOLLOW.wellRoom);
      if (isAiming || !level.cast) chosen = 0;
      else if (isAtHead && Math.abs(swings) > 0.2 && freeShare(level, pivot, lineTo(FOLLOW.wellHead, yaw, pitch)) * lengthOf(FOLLOW.wellHead) > FOLLOW.wellHeadRoom) [chosen, wanted] = [HEAD, []];
      else if (isInWell) [chosen, wanted] = [WELL, []];
      else choose(pivot, eye, seconds, kept);
      const to = places[chosen];
      /** Where it stands, on its way over, so long from now. */
      const placeIn = (time: number): Place => {
        if (at === to) return at;
        // By a share of what is left, but all of it no faster than so much a second.
        const most = Math.max(Math.abs(to.behind - at.behind), Math.abs(to.right - at.right), Math.abs(to.above - at.above));
        const share = Math.min(1 - FOLLOW.goOver ** time, ((wanted.length ? FOLLOW.keepFastest : FOLLOW.goFastest) * time) / Math.max(1e-9, most));
        const near = (key: keyof Place) => at[key] + (to[key] - at[key]) * share;
        return { behind: near('behind'), right: near('right'), above: near('above'), tilt: near('tilt'), costs: 0 };
      };
      if (at !== to) {
        const on = shown === undefined ? to : placeIn(seconds);
        const before = at;
        at = Math.abs(on.behind - to.behind) + Math.abs(on.right - to.right) + Math.abs(on.above - to.above) + Math.abs(on.tilt - to.tilt) < 1e-3 ? to : on;
        // As far out as it was, on a line that is longer or shorter now.
        if (shown !== undefined) shown = Math.min(1, (shown * lengthOf(before)) / lengthOf(at));
      }
      const between = (out: number, closer: number) => out + (closer - out) * aim;
      const lineFrom = (place: Place) => lineTo({ behind: between(place.behind, FOLLOW.aim.behind), right: between(place.right + (place.right < 0 ? -1 : 1) * FOLLOW.peek.aside * peek, FOLLOW.aim.right), above: between(place.above + FOLLOW.peek.above * peek, FOLLOW.aim.above), tilt: 0, costs: 0 }, yaw, pitch);
      const way = lineFrom(at);
      const length = Math.hypot(...way);
      const free = freeShare(level, pivot, way);
      // Where the player will be in a moment, at this pace and turning: if the line will be cut there, it starts in now.
      let inTime = Infinity;
      if (lastEye && seconds > 0) {
        const turn = Math.atan2(Math.sin(yaw - lastEye.yaw), Math.cos(yaw - lastEye.yaw));
        const goes = Math.hypot(eye.x - lastEye.x, eye.z - lastEye.z);
        const rise = (eye.y - lastEye.y) / Math.max(goes, 1e-9);
        // Neither in a fall nor on the spot. A step is all of its height in one picture.
        if (goes > 1e-6 && goes < metres(1) && Math.abs(eye.y - lastEye.y) < metres(0.5)) {
          const learnt = 1 - Math.exp(-goes / FOLLOW.downhill.over);
          bends += (Math.max(-3, Math.min(3, turn / goes)) - bends) * learnt;
          rises = { x: rises.x + ((rise * (eye.x - lastEye.x)) / goes - rises.x) * learnt, z: rises.z + ((rise * (eye.z - lastEye.z)) / goes - rises.z) * learnt };
        }
        // Carried there from one place to another, it foresees nothing.
        const isCarried = (goes * FOLLOW.foresee) / seconds >= metres(3);
        /** How far out it can be so long from now. */
        const freeIn = (time: number) => {
          const ahead = time / seconds;
          const then = [pivot[0] + (eye.x - lastEye!.x) * ahead, pivot[1] + (eye.y - lastEye!.y) * ahead, pivot[2] + (eye.z - lastEye!.z) * ahead] as const;
          const [sin, cos] = [Math.sin(turn * ahead), Math.cos(turn * ahead)];
          const own = at === to ? way : lineFrom(placeIn(time));
          return (freeShare(level, then, [own[0] * cos + own[2] * sin, own[1], -own[0] * sin + own[2] * cos]) * Math.hypot(...own)) / Math.max(length, 1e-9);
        };
        // And a turn the player may begin at a corner, as far as they are walking straight on.
        // While they are turning already, as round a spiral stair, that turn is what is foreseen.
        const moving = FOLLOW.mayTurn * Math.min(1, goes / seconds / FOLLOW.walking) * Math.max(0, 1 - Math.abs(turn) / seconds / FOLLOW.turning);
        const swung = (by: number) => [way[0] * Math.cos(by) + way[2] * Math.sin(by), way[1], -way[0] * Math.sin(by) + way[2] * Math.cos(by)] as const;
        const isStill = goes < 1e-6 && Math.abs(turn) < 1e-6 && at === to;
        let later = isStill ? free : 1;
        if (!isCarried && !isStill) for (let k = 1; k <= FOLLOW.moments; k++) {
          const time = (FOLLOW.foresee * k) / FOLLOW.moments;
          const own = freeIn(time);
          later = Math.min(later, own);
          // Evenly in, so as to be there when it has to be.
          if (shown !== undefined && own < shown) inTime = Math.min(inTime, shown - (shown - own) * Math.min(1, seconds / time));
        }
        if (!isCarried && moving > 0) later = Math.min(later, Math.max(Math.min(freeShare(level, pivot, swung(moving)), freeShare(level, pivot, swung(-moving))), FOLLOW.mayTurnNearest / Math.max(length, 1e-9)));
        soon = later - (later - soon) * FOLLOW.comeIn ** seconds;
      }
      lastEye = eye;
      // In at once, so that nothing ever comes between, and a little early where it will soon be cut; out gently, so that it does not jump about by doorways.
      // For what is only foreseen, no nearer than where the animal is still whole; past guards, where a steady picture counts for more, all the way.
      const nearest = (kept.length ? FOLLOW.tight : FOLLOW.whole * size) / Math.max(length, 1e-9);
      const target = Math.min(free, Math.max(soon, nearest));
      const before = shown ?? free;
      shown = shown === undefined || free < shown ? free : shown > target ? Math.max(target + (shown - target) * FOLLOW.comeIn ** seconds, shown - (FOLLOW.comeInFastest * seconds) / Math.max(length, 1e-9)) : target - (target - shown) * (spiral || wasOut < FOLLOW.thinnedAt ? FOLLOW.easeOutOnStair : FOLLOW.easeOut) ** seconds;
      shown = Math.min(shown, Math.max(inTime, before - (FOLLOW.comeInHurried * seconds) / Math.max(length, 1e-9), Math.min(free, nearest)));
      const room = free * length;
      const isFirst = !hasStarted;
      hasStarted = true;
      isFirstPerson = room < (isFirstPerson ? FOLLOW.roomy : FOLLOW.tight);
      // Into the eye and out of it by a glide: in along the line, which is all free, and the last little way up to the eye.
      const want = isFirstPerson ? 1 : 0;
      eyeShare = isFirst ? want : want - (want - eyeShare) * (want ? FOLLOW.toEye : FOLLOW.fromEye) ** seconds;
      if (Math.abs(eyeShare - want) < 1e-4) eyeShare = want;
      // Never steeply down unless the player looks down.
      // A spiral stair's are known, from before the first of them, but for its foot, whence they only go up.
      if (spiral) rises = eye.y - EYE_HEIGHT > spiral.foot + metres(0.3) ? riseOn(spiral, eye) : { x: 0, z: 0 };
      // Turned aside on the steps, to the wall or to the newel, they go down as steeply; only looking back up them do they not.
      const steepness = Math.hypot(rises.x, rises.z);
      // Across the well the picture is of one side of them, whichever way the animal faces.
      const looked = chosen === WELL && !isOnLanding ? yaw : own.yaw;
      const along = steepness > 0 ? (Math.sin(looked) * rises.x + Math.cos(looked) * rises.z) / steepness : 0;
      // Where down is the way, the picture is of the steps down for anyone who does not look back up them.
      const isDown = isAtHead || (spiral !== undefined && this.on === -1 && along > -0.8);
      const falls = steepness * (isDown ? 1 : Math.min(1, Math.max(0, (along + 0.3) / 0.6)));
      const share = Math.min(1, Math.max(0, (falls - FOLLOW.downhill.from) / (FOLLOW.downhill.whole - FOLLOW.downhill.from)));
      const steep = Math.min(FOLLOW.downhill.most, Math.atan(Math.max(0, falls))) * share * share * (3 - 2 * share) * Math.min(1, Math.max(0, (FOLLOW.downhill.fall - falls) / 0.5));
      downhill = steep - (steep - downhill) * FOLLOW.downhill.eases ** seconds;
      if (downhill < 1e-4) downhill = 0;
      const looking = Math.max(-STEEPEST_LOOK, pitch - (at.tilt + downhill) * (1 - aim), Math.min(pitch, 0) - (downhill > 0 ? Math.min(FOLLOW.downhill.most, FOLLOW.steepest + downhill) : FOLLOW.steepest));
      if (eyeShare === 1) wasOut = 0;
      if (eyeShare === 1) return { ...own, distance: 0, isFirstPerson: true, body: 0, place: chosen };
      const out = shown * (1 - eyeShare);
      const distance = out * length;
      wasOut = distance;
      const near = Math.min(1, Math.max(0, (distance / size - FOLLOW.gone) / (FOLLOW.whole - FOLLOW.gone)));
      const x = pivot[0] + way[0] * out + (eye.x - pivot[0]) * eyeShare;
      const y = pivot[1] + way[1] * out + (eye.y - pivot[1]) * eyeShare;
      const z = pivot[2] + way[2] * out + (eye.z - pivot[2]) * eyeShare;
      const inside = Math.min(1, hiddenByFigure([x, y, z], eye, FOLLOW.figure.height - lacks) / FOLLOW.thinBy);
      const closer = Math.min(1, Math.max(0, (FOLLOW.thinFrom - distance / size) / (FOLLOW.thinFrom - FOLLOW.thinnedAt)));
      // Going down a stair, or looking past a corner, something of the animal is always there, or there is nobody in the picture.
      const leastBody = Math.max(chosen >= WELL ? Math.min(1, Math.max(0, (distance - FOLLOW.tight) / (FOLLOW.wellWhole - FOLLOW.tight))) : 0, FOLLOW.downhill.body * Math.min(1, downhill / 0.2), chosen && wanted.length ? FOLLOW.keepBody : 0) * Math.min(1, Math.max(0, (distance - FOLLOW.tight) / (FOLLOW.roomy - FOLLOW.tight)));
      const clear = 1 - (1 - (kept.length ? FOLLOW.thinnestBefore : FOLLOW.thinnest)) * (kept.length ? 1 : going) * inside * inside * (3 - 2 * inside) * closer * closer * (3 - 2 * closer);
      const over = level.surfaceBelow(x, z, y, y - EYE_HEIGHT);
      return {
        x, y, z, ...(over !== undefined && { over }), yaw: yaw - (swing ?? 0) * eyeShare, pitch: looking + (pitch - looking) * eyeShare, distance, isFirstPerson: eyeShare > 0.5,
        body: (1 - eyeShare) * Math.max(near * near * (3 - 2 * near) * clear, leastBody), place: chosen,
      };
    },
  };
}
