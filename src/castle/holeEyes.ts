// Whoever lives in the mouseholes: come near one, and a pair of eyes opens in the dark of it, looks at you and blinks. They
// are gone if somebody large comes close or runs by; but Mouse can stoop to one, and has a good look, and is looked at.
// Once for each hole. Plain data; the `mouseholes` feature draws the eyes that are open.
import type { Player } from '../player/movement';
import { FAST_SPEED, WALK_SPEED } from '../player/measures';
import { metres } from '../scale';
import type { HeardAt } from '../sounds/ears';
import { FLOOR, HALF_WALL } from './measures';
import type { Mousehole } from './mouseholes';

/** Between the eyes, on the face of the wall, in the drawing's coordinates, and the way out into the room there. */
export interface HoleSpot { readonly room: string; readonly x: number; readonly y: number; readonly z: number; readonly out: readonly [x: number, z: number] }
export interface HoleNow { readonly spot: HoleSpot; /** How far open they are, 0 to 1. */ readonly open: number }

export const HOLE_EYES = {
  /** They open for one who is this near, and are gone from this near, or from one who runs. */
  near: metres(2.6), shy: metres(0.8),
  /** Mouse stoops this near to it, standing still. */
  stoops: metres(0.95), still: metres(0.15),
  up: metres(0.2),
  /** Seconds: before they open, from shut to open, between blinks, a blink, and how long Mouse has with them. */
  waits: 0.35, opens: 0.18, blinks: 2.3, blink: 0.13, looks: 2.6,
} as const;
const RUNS = (WALK_SPEED + FAST_SPEED) / 2;

export const holeSpots = (holes: readonly Mousehole[]): HoleSpot[] => holes.map(({ room, floor, at: [x, y], out: [ox, oy] }) => ({
  room, x: x + ox * HALF_WALL, y: (floor - 1) * FLOOR, z: -(y + oy * HALF_WALL), out: [ox, -oy],
}));

export interface HoleEyes {
  /** Those with their eyes open at all. */
  readonly open: readonly HoleNow[];
  /** Whether Mouse is stooping to one. */
  readonly isStooping: boolean;
  /** Lets time pass, with the player there as one of the crew, and says what is to be heard. */
  advance(seconds: number, player: Pick<Player, 'x' | 'y' | 'z' | 'vx' | 'vz'>, who: string): readonly HeardAt[];
}

export function createHoleEyes(spots: readonly HoleSpot[]): HoleEyes {
  const all = spots.map((spot) => ({ spot, open: 0, since: 0, looked: 0, isGone: false }));
  let isStooping = false;
  return {
    get open() { return all.filter(({ open }) => open > 0); },
    get isStooping() { return isStooping; },
    advance(seconds, { x, y, z, vx, vz }, who) {
      const heard: HeardAt[] = [];
      const pace = Math.hypot(vx, vz);
      isStooping = false;
      for (const own of all) {
        const { spot } = own;
        const [dx, dz] = [x - spot.x, z - spot.z];
        const far = Math.hypot(dx, dz);
        // In its room, and not behind its wall.
        const isNear = !own.isGone && far < HOLE_EYES.near && Math.abs(y - spot.y) < 0.5 && dx * spot.out[0] + dz * spot.out[1] > 0;
        own.since = isNear ? own.since + seconds : 0;
        const isAwake = own.since > HOLE_EYES.waits;
        if (isAwake && (pace > RUNS || (who !== 'mouse' && far < HOLE_EYES.shy))) own.isGone = true;
        else if (isNear && who === 'mouse' && far < HOLE_EYES.stoops && pace < HOLE_EYES.still) {
          isStooping = true;
          own.looked += seconds;
          own.isGone = own.looked > HOLE_EYES.looks;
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

// The page sets those of the castle being walked in, and the feature's view finds them.
let current: { readonly dressed: object; readonly eyes: HoleEyes } | undefined;
export const setHoleEyesInPlay = (dressed: object, eyes: HoleEyes): void => { current = { dressed, eyes }; };
export const holeEyesInPlay = (dressed: object): HoleEyes | undefined => (current?.dressed === dressed ? current.eyes : undefined);
