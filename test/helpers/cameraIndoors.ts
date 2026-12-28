// What a player indoors sees most of: how much of the picture is a wall close to the camera, and how much of the animal
// they play is in it at all. Along a way at a walk, and standing on it to look about, as strangers do. Plain numbers.
import type { NavGraph } from '../../src/guards/navigation';
import type { PlanRoute } from '../../src/heist/plan';
import { stretchesOf } from '../../src/heist/route';
import type { FollowCamera, FollowView } from '../../src/player/followCamera';
import type { Level } from '../../src/player/level';
import { EYE_HEIGHT } from '../../src/player/measures';
import { spiralUnder } from '../../src/player/winding';
import { HALF_HIGH, HALF_WIDE, isSeenPast, pointsOf } from './cameraWalk';
import { isInPicture } from './spiralWalk';
import { TALL } from '../../src/crew/tall';

const [PACE, TICK, TURN] = [0.7, 1 / 60, 3];
/** One picture in so many is measured. */
const EVERY = 6;
/** So far on between looks about, in grid units, and which ways they look from the way they go, each for so long. */
const [BETWEEN, LOOKS, FOR] = [3, [Math.PI / 2, -Math.PI / 2, Math.PI, 0], 2.5];
/** The points of the picture that are tried, across and up, and how near is close: 1.2 m. */
const [ACROSS, UP, CLOSE] = [16, 8, 0.6];
/** Where an animal as tall as Fox is looked for: over its feet, and to each side of its middle. */
const BODY = [0.15, 0.35, 0.55, 0.75].flatMap((over) => [-0.1, 0, 0.1].map((side) => [over, side] as const));

export type Where = 'spiral stair' | 'stair' | 'doorway' | 'corner' | 'narrow room' | 'room';

export interface Indoors {
  /** The share of the picture that is stone within 1.2 m of the camera. */
  readonly close: number;
  /** How much of the animal is seen, 0 to 1: drawn, in the picture, and with no stone before it. */
  readonly animal: number;
  /** Whether its head is, and not so thin as to be a ghost. */
  readonly head: boolean;
  readonly where: Where;
  /** How far the player's own eyes see straight ahead, up to 4 m. */
  readonly ahead: number;
  /** For one who stands to look about, the seconds since they began to turn this way; none for one who walks. */
  readonly since?: number;
  /** Where the player stood, and the way they faced. */
  readonly at: readonly [number, number, number, number];
}

/** Where someone stands, by what is about them at the height of their chest. */
function whereOf(level: Level, x: number, y: number, z: number, isOnStair: boolean): Where {
  if (spiralUnder(level, { x, y, z })) return 'spiral stair';
  if (isOnStair) return 'stair';
  const room = (angle: number) => level.cast!(x, y + 0.6, z, Math.sin(angle), 0, Math.cos(angle), 4)?.distance ?? 4;
  const ways = Array.from({ length: 16 }, (_, k) => room((k * Math.PI) / 8));
  const across = (k: number) => ways[k] + ways[k + 8];
  const narrowest = [0, 1, 2, 3, 4, 5, 6, 7].reduce((best, k) => (across(k) < across(best) ? k : best));
  const width = across(narrowest);
  if (width < 1.3) {
    // A doorway has more to each side a step before it and a step past it; a narrow room goes on.
    const [dx, dz] = [Math.sin(((narrowest + 4) * Math.PI) / 8), Math.cos(((narrowest + 4) * Math.PI) / 8)];
    const wider = [-0.9, 0.9].filter((on) => {
      const [px, pz] = [x + dx * on, z + dz * on];
      const side = (k: number) => level.cast!(px, y + 0.6, pz, Math.sin((k * Math.PI) / 8), 0, Math.cos((k * Math.PI) / 8), 4)?.distance ?? 4;
      return side(narrowest) + side(narrowest + 8) > width + 0.5;
    });
    if (wider.length) return 'doorway';
  }
  if (width < 1.8) return 'narrow room';
  return ways.filter((one) => one < 0.6).length >= 5 ? 'corner' : 'room';
}

/** One picture of a player whose eye is there. */
export function indoors(level: Level, eye: { x: number; y: number; z: number; yaw: number }, seen: FollowView, tall = TALL.fox): Pick<Indoors, 'close' | 'animal' | 'head'> {
  const [sin, cos, down, along] = [Math.sin(seen.yaw), Math.cos(seen.yaw), Math.sin(seen.pitch), Math.cos(seen.pitch)];
  const drawn = level.pastLeaves ?? level;
  let close = 0;
  for (let i = 0; i < ACROSS; i++) for (let j = 0; j < UP; j++) {
    const [right, up] = [Math.tan(HALF_WIDE) * ((2 * i + 1) / ACROSS - 1), Math.tan(HALF_HIGH) * ((2 * j + 1) / UP - 1)];
    const [ahead, high, long] = [along - down * up, down + along * up, Math.hypot(1, right, up)];
    if (drawn.cast!(seen.x, seen.y, seen.z, (-sin * ahead + cos * right) / long, high / long, (-cos * ahead - sin * right) / long, CLOSE)) close++;
  }
  const feet = eye.y - EYE_HEIGHT;
  const inside = seen.isFirstPerson ? [] : BODY.map(([over, side]) => [eye.x + Math.cos(seen.yaw) * side, feet + (over * tall) / TALL.fox, eye.z - Math.sin(seen.yaw) * side] as const).filter((point) => isInPicture(seen, point));
  const unhidden = inside.filter((point) => isSeenPast(level, [seen.x, seen.y, seen.z], point, [eye.x, eye.y, eye.z])).length / BODY.length;
  const head = [eye.x, feet + tall * 0.75, eye.z] as const;
  const isHeadSeen = !seen.isFirstPerson && isInPicture(seen, head) && isSeenPast(level, [seen.x, seen.y, seen.z], head, [eye.x, eye.y, eye.z]);
  return { head: isHeadSeen && (seen.body ?? 1) > 0.3, close: close / (ACROSS * UP), animal: unhidden * (seen.body ?? 1) };
}

/** The parts of a way that are walked: a passage, such as Mouse's inside the walls, is a minigame's, with a camera of its own. */
export const walkedOf = (graph: NavGraph, route: PlanRoute, level: Level) =>
  stretchesOf(route).filter(({ kind }) => kind === 'walked').map(({ from, to }) => pointsOf(graph, route.path.slice(from, to + 1), level));

/** Along a way at a walk, stopping every 6 m to look left, right, behind and on again. */
export function walkAndLook(level: Level, points: readonly (readonly [number, number, number])[], camera: FollowCamera, tall = TALL.fox): Indoors[] {
  const all: Indoors[] = [];
  if (points.length < 2) return all;
  let [x, y, z] = points[0];
  let [yaw, tick, gone] = [Math.atan2(-(points[1][0] - x), -(points[1][2] - z)), 0, 0];
  const heights: number[] = [];
  const picture = (since?: number) => {
    const eye = { x, y: y + EYE_HEIGHT, z, yaw, pitch: 0 };
    const seen = camera.follow(eye, TICK);
    if (tick++ % EVERY) return;
    if (level.cast!(x, eye.y, z, 0, 1, 0, 7) === undefined) return;
    const isOnStair = heights.slice(-Math.round(1.2 / PACE / TICK)).some((one) => Math.abs(one - y) > 0.15);
    all.push({ ...indoors(level, eye, seen, tall), where: whereOf(level, x, y, z, isOnStair), ahead: level.cast!(x, eye.y, z, -Math.sin(yaw), 0, -Math.cos(yaw), 2)?.distance ?? 2, since, at: [x, y, z, yaw] });
  };
  const turnTo = (want: number) => {
    const by = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
    yaw += Math.max(-TURN * TICK, Math.min(TURN * TICK, by));
  };
  for (let k = 1; k < points.length; k++) {
    const [tx, ty, tz] = points[k];
    for (let guard = 0; guard < 2000; guard++) {
      const [dx, dz] = [tx - x, tz - z];
      const left = Math.hypot(dx, dz);
      if (left < PACE * TICK) break;
      turnTo(Math.atan2(-dx, -dz));
      [x, z] = [x + (dx / left) * PACE * TICK, z + (dz / left) * PACE * TICK];
      y = level.surfaceBelow(x, z, y + 0.25, y - 0.6) ?? y + ((ty - y) * PACE * TICK) / left;
      heights.push(y);
      gone += PACE * TICK;
      picture();
      if (gone < BETWEEN) continue;
      gone = 0;
      const on = yaw;
      for (const look of LOOKS) for (let t = 0; t < FOR + Math.PI / 2 / TURN; t += TICK) { turnTo(on + look); picture(t); }
    }
  }
  return all;
}

/** Less than a third of the animal is seen; or as good as nobody; or nobody and a wall within 1.5 m ahead; or close stone is more than half of the picture. */
export const isLost = ({ animal }: Indoors) => animal < 1 / 3;
export const isGone = ({ animal }: Indoors) => animal < 0.1;
export const isAlone = (one: Indoors) => isGone(one) && one.ahead < 0.75;
export const isWalled = ({ close }: Indoors) => close > 0.5;
