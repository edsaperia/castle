// The way from the tavern to the castle, as plain numbers: from straight over the plan, whose lines lie just where the
// real walls do, out and round the castle once, and in to whoever is on its wall. The castle's own stone is tried along the
// whole way, so that the camera never goes through any. Places are the drawing's: y up, in grid units.
import type { Blueprint } from '../castle/blueprint';
import type { Level } from '../player/level';
import type { View } from '../player/walk';
import { FIELD_OF_VIEW } from '../player/measures';

export interface Spot { readonly x: number; readonly y: number; readonly z: number }

/** Where the flight ends: the camera's place there, and whom it looks at. */
export interface FlightEnd { readonly camera: View; readonly fox: Spot }

export interface Flight {
  readonly seconds: number;
  /** Where the camera is after so many seconds. */
  at(seconds: number): View;
}

/** The blueprint is turned an eighth from the plan, to have the gate at its foot (src/castle/blueprint.ts). */
const EIGHTH = Math.PI / 4;
/** How long it takes, and how much of that it looks down on the plan before it moves. */
export const FLIES_FOR = 11;
const HELD = 0.07;
/** Seconds between the places tried for stone. */
const TRIED = 0.05;
/** Free air wanted round the camera on its way, 0.8 m, and over the ground, 5 m; on the way in to the wall it only must not touch it. */
const AIR = 0.4;
const CLOSE_BY = 0.13;
const OVER_GROUND = 2.5;
/** The shares of the time at which it begins to come in, and is close by the wall. */
const [COMING_IN, NEAR] = [0.7, 0.86];

/** How far out from the wall the straight run in begins: 9 m. */
const RUN_IN = 4.5;

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
const mix = (a: number, b: number, share: number) => a + (b - a) * share;
const around = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** The middle of a blueprint, in the drawing's coordinates. */
export function middleOf({ extent: { left, right, low, top } }: Pick<Blueprint, 'extent'>): { x: number; z: number } {
  const [u, v] = [(left + right) / 2, (low + top) / 2];
  return { x: (u + v) * Math.SQRT1_2, z: -(v - u) * Math.SQRT1_2 };
}

/** Straight over a castle, with as much of it in sight from the picture's foot to its top as `tall` grid units, its gate at the foot. */
export function overhead(blueprint: Pick<Blueprint, 'extent'>, tall: number): View {
  const { x, z } = middleOf(blueprint);
  return { x, y: tall / 2 / Math.tan((FIELD_OF_VIEW * Math.PI) / 360), z, yaw: -EIGHTH, pitch: -Math.PI / 2 };
}

/** Where a place is on a picture `wide` by `high` drawn from a view; nothing for one behind it. */
export function onPicture({ x, y, z, yaw, pitch }: View, wide: number, high: number): (at: Spot) => readonly [number, number] | undefined {
  const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
  const size = high / 2 / Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
  return (at) => {
    const [dx, dy, dz] = [at.x - x, at.y - y, at.z - z];
    const right = dx * cy - dz * sy;
    const level = -dx * sy - dz * cy;
    const [ahead, up] = [level * cp + dy * sp, dy * cp - level * sp];
    return ahead > 0.05 ? [wide / 2 + (right / ahead) * size, high / 2 - (up / ahead) * size] : undefined;
  };
}

/** Looks from one place at another. `yaw` is kept where the way is straight down. */
function looking(from: Spot, to: Spot, yaw: number): View {
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  const level = Math.hypot(dx, dz);
  return { ...from, yaw: level < 1e-4 ? yaw : Math.atan2(-dx, -dz), pitch: Math.atan2(dy, level) };
}

/** How far out and how high it goes round, and which way. One that comes in `over` the roofs keeps its height, and goes down only once it is before the wall: from so far further back than where it ends, or nearer the wall if less than 0. */
interface Way { readonly wide: number; readonly high: number; readonly turn: number; readonly over?: number; /** And from so far round to a side, in radians. */ readonly aside?: number }

function flying(start: View, end: FlightEnd, reach: number, { wide, high, turn, over, aside = 0 }: Way): Flight {
  const middle = { x: start.x, z: start.z };
  // Backing off from over it, the way it looks stays the same: the camera is opposite the way it faces.
  const from = Math.atan2(Math.cos(start.yaw), Math.sin(start.yaw));
  const { camera, fox } = end;
  // The last of it is straight in to the wall, square to it and from a little above.
  const [cx, cz] = [camera.x - fox.x, camera.z - fox.z];
  const [bx, bz] = [cx * Math.cos(aside) - cz * Math.sin(aside), cx * Math.sin(aside) + cz * Math.cos(aside)];
  const back = Math.hypot(bx, bz) || 1;
  const isOver = over !== undefined;
  const runIn = over ?? RUN_IN;
  const [ex, ez] = [camera.x + (bx / back) * runIn - middle.x, camera.z + (bz / back) * runIn - middle.z];
  const [endAngle, endFar] = [Math.atan2(ez, ex), Math.hypot(ex, ez)];
  const swept = around(endAngle - from) + (turn > 0 ? (around(endAngle - from) < 0.6 * Math.PI ? 2 * Math.PI : 0) : (around(endAngle - from) > -0.6 * Math.PI ? -2 * Math.PI : 0));
  const out = reach + wide;
  const at = (seconds: number): View => {
    const t = Math.min(1, Math.max(0, (seconds / FLIES_FOR - HELD) / (1 - HELD)));
    if (t <= 0) return start;
    if (t >= 1) return camera;
    const angle = from + swept * smooth(0.06, 0.86, t);
    const closing = isOver ? smooth(0.4, 0.74, t) : smooth(0.5, 0.9, t);
    const down = isOver ? smooth(0.56, 1, t) : closing;
    const far = mix(out * smooth(0, 0.42, t), endFar, closing);
    const height = mix(mix(start.y, high, smooth(0.02, isOver ? 0.5 : 0.72, t)), camera.y + Math.abs(runIn) * 0.4, down);
    const arriving = smooth(0.66, 1, t);
    const place = { x: middle.x + Math.cos(angle) * far - (bx / back) * runIn * arriving, y: height - Math.abs(runIn) * 0.4 * arriving, z: middle.z + Math.sin(angle) * far - (bz / back) * runIn * arriving };
    // First the castle, then the one on its wall, and at the very end just as the player will see it.
    const onFox = isOver ? smooth(0.36, 0.62, t) : smooth(0.4, 0.74, t);
    const low = Math.min(5, high * 0.4) * smooth(0, 0.4, t);
    const seen = looking(place, { x: mix(middle.x, fox.x, onFox), y: mix(low, fox.y, onFox), z: mix(middle.z, fox.z, onFox) }, start.yaw);
    const last = smooth(0.86, 1, t);
    // The way back from over it begins with the view just as it was.
    const first = 1 - smooth(0, 0.12, t);
    const yaw = seen.yaw + around(start.yaw - seen.yaw) * first;
    return { ...place, yaw: yaw + around(camera.yaw - yaw) * last, pitch: mix(mix(seen.pitch, start.pitch, first), camera.pitch, last) };
  };
  return { seconds: FLIES_FOR, at };
}

/** Whether the camera would touch stone or ground anywhere on its way. The last of it, close by the wall, only must not go through. */
export function isClear(flight: Flight, level: Level, air = AIR): boolean {
  let before = flight.at(0);
  for (let time = TRIED; time <= flight.seconds + 1e-9; time += TRIED) {
    const now = flight.at(time);
    const [dx, dy, dz] = [now.x - before.x, now.y - before.y, now.z - before.z];
    const long = Math.hypot(dx, dy, dz);
    if (long > 1e-6 && level.cast?.(before.x, before.y, before.z, dx / long, dy / long, dz / long, long + 0.02)) return false;
    const isNear = time > flight.seconds * NEAR;
    if (!isNear) {
      if (level.nearest(now.x, now.z, now.y - air, now.y + air, air)) return false;
      if (time < flight.seconds * COMING_IN && level.surfaceBelow(now.x, now.z, now.y, now.y - OVER_GROUND) !== undefined) return false;
    }
    before = now;
  }
  return true;
}

/** The ways tried, the finest first: close and low, then wider and higher, each one way round and the other. */
const WAYS: readonly Way[] = [
  ...[[6, 6], [9, 9], [12, 12], [9, 15], [16, 18], [12, 26], [20, 34]].flatMap(([wide, high]) => [1, -1].map((turn) => ({ wide, high, turn }))),
  // Then over the roofs, for a wall high up in the castle with others before it.
  ...[[1, 0], [0, 0], [-0.8, 0], [2.2, 0], [2, 1.1], [2, -1.1], [3.5, 1.1], [3.5, -1.1]].flatMap(([over, aside]) => [[9, 18], [9, 22], [12, 27], [12, 34]].flatMap(([wide, high]) => [1, -1].map((turn) => ({ wide, high, turn, over, aside })))),
];

/** How long the camera stays over whoever is on the wall, looking down it, and how long it takes to swing round to its own place. */
const LOOKS_DOWN = { for: 1, swings: 1.1 } as const;

/** A flight that ends `above`, looking straight down the wall, and then swings round to the camera's own place. */
export function thenLookDown(flight: Flight, camera: View): Flight {
  const above = flight.at(flight.seconds);
  return {
    seconds: flight.seconds + LOOKS_DOWN.for + LOOKS_DOWN.swings,
    at(seconds) {
      if (seconds <= flight.seconds) return flight.at(seconds);
      const share = smooth(LOOKS_DOWN.for, LOOKS_DOWN.for + LOOKS_DOWN.swings, seconds - flight.seconds);
      return {
        x: mix(above.x, camera.x, share), y: mix(above.y, camera.y, share), z: mix(above.z, camera.z, share),
        yaw: above.yaw + around(camera.yaw - above.yaw) * share, pitch: mix(above.pitch, camera.pitch, share),
      };
    },
  };
}

/** A picture that turns faster than this makes one giddy, in radians a second. */
const FASTEST_TURN = 2.3;
/** Whether it never whips round, as it can where it passes right over whom it looks at. */
export function isSteady(flight: Flight): boolean {
  for (let time = TRIED; time <= flight.seconds; time += TRIED) if (Math.abs(around(flight.at(time).yaw - flight.at(time - TRIED).yaw)) > FASTEST_TURN * TRIED) return false;
  return true;
}

/** The flight, or nothing where every way is barred: then the picture must cut. It stops between the ways it tries, for the page to draw a picture. */
export function* flightTo(blueprint: Pick<Blueprint, 'extent'>, tall: number, end: FlightEnd, level: Level): Generator<void, Flight | undefined> {
  const { left, right, low, top } = blueprint.extent;
  const [start, reach] = [overhead(blueprint, tall), Math.hypot(right - left, top - low) / 2];
  // Down between towers it may come nearer to them, if there is no other way.
  for (const air of [AIR, CLOSE_BY]) for (const way of WAYS) {
    yield;
    const flight = flying(start, end, reach * 0.8, way);
    if (isSteady(flight) && isClear(flight, level, air)) return flight;
  }
  return undefined;
}
