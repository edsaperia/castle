// Whoever lives in the mouseholes: come near one, and a pair of eyes opens in the dark of it, looks at you and blinks. They
// are gone if somebody large comes close or runs by; but Mouse can stoop to one, and has a good look, and is looked at.
// Once for each hole. And whichever hole Mouse tries, by standing before it or by pushing at it, she stoops to it at once and
// is said to have tried it, so that none is ever without an answer (#429: a player stood 35 seconds at one that nobody lives in).
// Plain data; the `mouseholes` feature draws the eyes that are open.
import type { Player } from '../player/movement';
import type { Level } from '../player/level';
import { EYE_HEIGHT, FAST_SPEED, WALK_SPEED } from '../player/measures';
import { metres } from '../scale';
import type { HeardAt } from '../sounds/ears';
import { FLOOR, HALF_WALL } from './measures';
import type { Mousehole } from './mouseholes';
import type { Aside } from './rideShot';

/** Between the eyes, on the face of the wall, in the drawing's coordinates, and the way out into the room there. */
export interface HoleSpot { readonly room: string; readonly x: number; readonly y: number; readonly z: number; readonly out: readonly [x: number, z: number]; /** Whether somebody lives there. */ readonly isHome: boolean }
export interface HoleNow { readonly spot: HoleSpot; /** How far open they are, 0 to 1. */ readonly open: number }

export const HOLE_EYES = {
  /** They open for one who is this near, and are gone from this near, or from one who runs. */
  near: metres(2.6), shy: metres(0.8),
  /** Mouse stoops this near to it, getting no further (a pace, and she may be pushing at the wall) and facing it (the cosine), for so many seconds first. */
  stoops: metres(0.95), still: metres(0.15), faces: 0.8, stands: 0.4,
  up: metres(0.2),
  /** Seconds: before they open, from shut to open, between blinks, a blink, and how long Mouse has with them. */
  waits: 0.35, opens: 0.18, blinks: 2.3, blink: 0.13, looks: 3.4,
  /** And how long she looks into one where nobody is, or is any more. */
  empty: 1.3,
} as const;
const PEEP = { outs: [metres(1.1), metres(0.8)], aside: metres(1.1), high: metres(0.5), clear: metres(0.2), looks: metres(0.2) } as const;
const RUNS = (WALK_SPEED + FAST_SPEED) / 2;

export const holeSpots = (holes: readonly Mousehole[]): HoleSpot[] => holes.map(({ room, floor, at: [x, y], out: [ox, oy], isHome }) => ({
  room, x: x + ox * HALF_WALL, y: (floor - 1) * FLOOR, z: -(y + oy * HALF_WALL), out: [ox, -oy], isHome,
}));

export interface HoleEyes {
  /** Those with their eyes open at all. */
  readonly open: readonly HoleNow[];
  /** The one that Mouse is stooping to. */
  readonly stoopsTo: HoleSpot | undefined;
  /** The one that Mouse has just tried, once each time that she comes to it. */
  takeTried(): HoleSpot | undefined;
  /** Lets time pass, with the player there as one of the crew, and says what is to be heard. `isTheWay`: that hole is what she is there for, and is left to that. `peeks`: asked of one that somebody lives in, while she stands before it, whether she looks in: then it is the player's to do (#612). */
  advance(seconds: number, player: Pick<Player, 'x' | 'y' | 'z' | 'vx' | 'vz' | 'yaw'>, who: string, isTheWay?: (spot: HoleSpot) => boolean, peeks?: (spot: HoleSpot) => boolean): readonly HeardAt[];
}

export function createHoleEyes(spots: readonly HoleSpot[]): HoleEyes {
  const all = spots.map((spot) => ({ spot, open: 0, since: 0, stood: 0, looked: 0, isGone: !spot.isHome, isTried: false }));
  let [stoopsTo, tried]: (HoleSpot | undefined)[] = [];
  let before: { x: number; z: number } | undefined;
  return {
    get open() { return all.filter(({ open }) => open > 0); },
    get stoopsTo() { return stoopsTo; },
    takeTried() {
      const one = tried;
      tried = undefined;
      return one;
    },
    advance(seconds, { x, y, z, vx, vz, yaw }, who, isTheWay = () => false, peeks) {
      const heard: HeardAt[] = [];
      const pace = Math.hypot(vx, vz);
      // Pushing at a wall, one has a pace and gets nowhere.
      const gets = before && seconds > 0 ? Math.min(pace, Math.hypot(x - before.x, z - before.z) / seconds) : pace;
      if (seconds > 0) before = { x, z };
      stoopsTo = undefined;
      for (const own of all) {
        const { spot } = own;
        const [dx, dz] = [x - spot.x, z - spot.z];
        const far = Math.hypot(dx, dz);
        // In its room, and not behind its wall.
        const isBy = far < HOLE_EYES.near && Math.abs(y - spot.y) < 0.5 && dx * spot.out[0] + dz * spot.out[1] > 0;
        const isNear = !own.isGone && isBy;
        own.since = isNear ? own.since + seconds : 0;
        const isAwake = own.since > HOLE_EYES.waits;
        // By the way she looks, or by the way she pushes: at it, or at the wall that it is in, for one a step aside of it is at it too.
        const [ox, oz] = spot.out;
        const isAt = (x: number, z: number) => Math.max(-(dx * x + dz * z) / far, -(ox * x + oz * z)) > HOLE_EYES.faces;
        const isFacing = isAt(-Math.sin(yaw), -Math.cos(yaw)) || (pace > 0 && isAt(vx / pace, vz / pace));
        const isBefore = isBy && who === 'mouse' && far < HOLE_EYES.stoops && gets < HOLE_EYES.still && isFacing && !isTheWay(spot);
        own.stood = isBefore ? own.stood + seconds : 0;
        if (!isBy || far > HOLE_EYES.stoops) own.isTried = false;
        if (isAwake && (gets > RUNS || (who !== 'mouse' && (pace > RUNS || far < HOLE_EYES.shy)))) own.isGone = true;
        else if (own.stood > HOLE_EYES.stands) {
          if (!own.isTried) [own.isTried, own.looked, tried] = [true, 0, spot];
          // Where somebody lives it is for the player to look in; into one where nobody is she looks by herself, for that is her answer.
          if (own.isGone || !peeks || peeks(spot)) {
            own.looked += seconds;
            if (own.looked <= (own.isGone ? HOLE_EYES.empty : HOLE_EYES.looks)) stoopsTo = spot;
            else if (!own.isGone) [own.isGone, own.looked] = [true, HOLE_EYES.empty];
          }
        }
        if (own.isGone && isNear) heard.push({ name: 'claws', loud: 0.5, pitch: 1.6, at: { x: spot.x, y: spot.y + HOLE_EYES.up, z: spot.z }, near: 2, room: spot.room });
        const isBlinking = own.since % HOLE_EYES.blinks > HOLE_EYES.blinks - HOLE_EYES.blink;
        const step = seconds / (own.isGone ? HOLE_EYES.opens / 2 : HOLE_EYES.opens);
        own.open = Math.max(0, Math.min(1, own.open + (isAwake && !own.isGone && !isBlinking ? step : -step)));
      }
      return heard;
    },
  };
}

const found = new WeakMap<HoleSpot, { aside: Aside | undefined }>();
/** Where the picture of that is from, found once for each. */
export function peepFrom(level: Level, spot: HoleSpot): Aside | undefined {
  const known = found.get(spot) ?? { aside: findPeep(level, spot) };
  found.set(spot, known);
  return known.aside;
}

/** Low, out before the hole and to a side of it that is clear, and what it looks at. */
function findPeep(level: Level, { x, y, z, out: [ox, oz] }: HoleSpot): Aside | undefined {
  const at = { x: x + ox * PEEP.looks, y: y + HOLE_EYES.up + metres(0.1), z: z + oz * PEEP.looks };
  for (const side of [1, -1]) for (const out of PEEP.outs) {
    const stand = { x: x + ox * out + oz * side * PEEP.aside, y: y + PEEP.high, z: z + oz * out - ox * side * PEEP.aside };
    if (level.nearest(stand.x, stand.z, stand.y - PEEP.clear, stand.y + PEEP.clear, PEEP.clear)) continue;
    const [dx, dy, dz] = [x + ox * 0.02 - stand.x, y + HOLE_EYES.up - stand.y, z + oz * 0.02 - stand.z];
    const far = Math.hypot(dx, dy, dz);
    if (!level.cast?.(stand.x, stand.y, stand.z, dx / far, dy / far, dz / far, far)) return { stand, at, sightFrom: { ...stand, y: y + EYE_HEIGHT } };
  }
  return undefined;
}

// The page sets those of the castle being walked in, and the feature's view finds them.
let current: { readonly dressed: object; readonly eyes: HoleEyes } | undefined;
export const setHoleEyesInPlay = (dressed: object, eyes: HoleEyes): void => { current = { dressed, eyes }; };
export const holeEyesInPlay = (dressed: object): HoleEyes | undefined => (current?.dressed === dressed ? current.eyes : undefined);
