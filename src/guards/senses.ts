// What a guard sees and hears of the player, as plain numbers: no drawing, no browser. Whether stone is in the way is
// asked of whoever calls, so these can be tried on anything.
import type { Ray } from '../prototypes/hits';
import type { Sky } from '../sky/sky';
import { GUARDS, type GuardTuning } from './tuning';

/** A place in the drawing's coordinates: x and z are level, y is up. For a body, y is its feet. */
export interface Place { readonly x: number; readonly y: number; readonly z: number }
/** Facing as the player faces: 0 is along -z, and it grows to the left. */
export interface Looker extends Place { readonly yaw: number }

/** How the player moves, for hearing: creeping is moving while crouched. */
export type Pace = 'still' | 'creeping' | 'walking' | 'running';

/** The tuning a guard looks by at a crouched player: less far, and lower down. */
export const crouchedTuning = (t: GuardTuning): GuardTuning => ({ ...t, sightRange: t.sightRange * t.crouchedSight, chestHeight: t.crouchedChest });

/** Whether nothing solid is between two places. */
export type IsClear = (from: Place, to: Place) => boolean;

/** The way a yaw faces, in plan as x and z. */
export const facing = (yaw: number) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
/** The yaw that faces from one place to another. */
export const yawTowards = (from: Place, to: Place): number => Math.atan2(from.x - to.x, from.z - to.z);
/** The smallest turn from one yaw to another, -π to π. */
export const turnBetween = (from: number, to: number): number => {
  const turn = (to - from) % (2 * Math.PI);
  return turn > Math.PI ? turn - 2 * Math.PI : turn < -Math.PI ? turn + 2 * Math.PI : turn;
};

/** How much of the day's light there is, 0 at night to 1 by day, from the sky. */
export function daylightOf(sky: Pick<Sky, 'direct' | 'ambient'>): number {
  const sun = sky.direct.source === 'sun' ? sky.direct.strength / 2 : 0;
  return Math.min(1, Math.max(0, sun, (sky.ambient.strength - 0.9) / 1.4));
}

/** How light it is at a place, from 0 in full dark to 1: `howLit.ts` says it of a castle. */
export type HowLit = (place: Place) => number;
/** For a guard in no castle, or where the light does not matter. */
export const ALL_LIT: HowLit = () => 1;

/** How far a guard sees, and half the angle of it. */
export interface Cone { readonly reach: number; readonly halfAngle: number }

/** How large a guard's cone is where it is so light, 0 to 1: much smaller in the dark. What he sees goes by this, and so does the light that is drawn for it. */
export function coneOf(light: number, t: Pick<GuardTuning, 'sightRange' | 'sightHalfAngle' | 'inDark'> = GUARDS): Cone {
  const share = (inDark: number) => inDark + (1 - inDark) * light;
  return { reach: t.sightRange * share(t.inDark.reach), halfAngle: t.sightHalfAngle * share(t.inDark.angle) };
}

/** Where a guard looks to know how light it is before him: shares of how far he sees, and of how wide. */
const LOOKS_AT = { far: [0.2, 0.45, 0.75], aside: [-0.5, 0, 0.5] } as const;

/** How light it is where a guard is looking: on the whole, over what he could see there and himself. */
export function lightBefore(guard: Looker, howLit: HowLit, isClear: IsClear, t: GuardTuning = GUARDS): number {
  const eye = { x: guard.x, y: guard.y + t.eyeHeight, z: guard.z };
  let [sum, count] = [howLit(guard), 1];
  for (const aside of LOOKS_AT.aside) {
    const way = facing(guard.yaw + aside * t.sightHalfAngle);
    for (const share of LOOKS_AT.far) {
      const at = { x: guard.x + way.x * share * t.sightRange, y: guard.y, z: guard.z + way.z * share * t.sightRange };
      if (!isClear(eye, { ...at, y: at.y + t.chestHeight })) break;
      sum += howLit(at);
      count++;
    }
  }
  return sum / count;
}

/**
 * How strongly a guard sees the player now, 0 if not at all: in the cone that the light where he looks gives him, and with
 * nothing in the way. Close by it is 1, in the dark too.
 */
export function sightOf(guard: Looker, player: Place, light: number, isClear: IsClear, t: GuardTuning = GUARDS): number {
  const [dx, dz] = [player.x - guard.x, player.z - guard.z];
  const level = Math.hypot(dx, dz);
  const distance = Math.hypot(level, player.y - guard.y);
  const { reach, halfAngle } = coneOf(light, t);
  if (distance >= reach) return 0;
  if (level > 1e-6) {
    const way = facing(guard.yaw);
    const angle = Math.acos(Math.min(1, Math.max(-1, (way.x * dx + way.z * dz) / level)));
    // Right beside it, it knows the player is there whichever way it faces.
    if (angle > halfAngle && distance > t.catchReach) return 0;
  }
  const eye = { x: guard.x, y: guard.y + t.eyeHeight, z: guard.z };
  const chest = { x: player.x, y: player.y + t.chestHeight, z: player.z };
  if (!isClear(eye, chest)) return 0;
  return Math.min(1, (1 - distance / reach) * 1.15);
}

/** How strongly a guard hears the player, 0 if not at all: running carries, walking only very near, through walls by half. */
export function hearingOf(guard: Place, player: Place, pace: Pace, isClear: IsClear, t: GuardTuning = GUARDS): number {
  if (pace === 'still') return 0;
  const distance = Math.hypot(player.x - guard.x, (player.y - guard.y) * 1.5, player.z - guard.z);
  const full = pace === 'running' ? t.hearRunning : pace === 'creeping' ? t.hearCreeping : t.hearWalking;
  if (distance >= full) return 0;
  const ear = { x: guard.x, y: guard.y + t.eyeHeight, z: guard.z };
  const reach = isClear(ear, { x: player.x, y: player.y + t.chestHeight, z: player.z }) ? full : full / 2;
  return distance < reach ? 1 - distance / reach : 0;
}

/** Where a ray first meets an upright body with its feet at `at`, if within `far`: as a cylinder of a radius and height. */
export function rayHitsBody(ray: Ray, at: Place, radius: number, height: number, far: number): number | undefined {
  const { from: o, way: d } = ray;
  const [ox, oz] = [o.x - at.x, o.z - at.z];
  const a = d.x * d.x + d.z * d.z;
  const inside = (along: number) => {
    const y = o.y + d.y * along;
    return along >= 0 && along <= far && y >= at.y && y <= at.y + height;
  };
  const hits: number[] = [];
  if (a > 1e-12) {
    const b = 2 * (ox * d.x + oz * d.z);
    const c = ox * ox + oz * oz - radius * radius;
    const disc = b * b - 4 * a * c;
    if (disc >= 0) for (const sign of [-1, 1]) hits.push((-b + sign * Math.sqrt(disc)) / (2 * a));
  }
  // Through the top or the bottom.
  if (Math.abs(d.y) > 1e-12) {
    for (const y of [at.y, at.y + height]) {
      const along = (y - o.y) / d.y;
      const [x, z] = [ox + d.x * along, oz + d.z * along];
      if (x * x + z * z <= radius * radius) hits.push(along);
    }
  }
  const found = hits.filter(inside).sort((p, q) => p - q);
  return found[0];
}
