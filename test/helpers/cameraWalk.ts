// A scripted walk along the ways of heists, which measures, picture by picture, what the third-person camera shows: how
// far down it looks, how much of what is straight ahead it hides, and how fast it turns and slides (#201). Plain numbers,
// for the tests and for the figures in the pull request.
import { leavesBetween } from '../../src/castle/seeThrough';
import { spiralUnder } from '../../src/player/winding';
import type { NavGraph } from '../../src/guards/navigation';
import type { FollowCamera, FollowView } from '../../src/player/followCamera';
import type { Level } from '../../src/player/level';
import { FOLLOW, freeShare } from '../../src/player/followCamera';
import { EYE_HEIGHT } from '../../src/player/measures';

/** Grid units (2 m each). */
const PACE = 0.7;
const TICK = 1 / 60;
/** How fast the player turns to the way, in radians a second, as a thumb swiping round would. */
const TURN = 3;
/** The animal as the camera sees it: the player's own body, an upright cylinder 0.5 m across and 1.75 m tall. */
const BODY = { radius: 0.125, height: 0.875 };
/** What is straight ahead: a patch 0.8 m square, 4 m before the eye at its height, tried at 5 by 5 points. */
const AHEAD = { distance: 2, half: 0.2, points: 5 };
/** The picture: 60° high, and as wide as a phone held sideways (844 by 390). */
export const HALF_HIGH = Math.PI / 6;
export const HALF_WIDE = Math.atan(Math.tan(HALF_HIGH) * (844 / 390));
/** Under a roof: something within 14 m overhead, as the camera itself reckons it. */
const ROOF = 7;

export interface Picture {
  /** Degrees down the camera looks, the player looking level. */
  readonly down: number;
  /** The share of what is straight ahead that the picture does not show: off the picture, behind the animal, or behind stone the animal itself sees past. */
  readonly hidden: number;
  /** Of that, the shares off the picture, behind stone and behind the animal. */
  readonly why: readonly [number, number, number];
  /** Degrees a second the camera turns, and metres a second it slides about the player, beyond what the player's own turning and walking make. */
  readonly turn: number;
  readonly slide: number;
  /** Metres the camera is to the right of the player's line, and whether this is under a roof. */
  readonly aside: number;
  readonly isRoofed: boolean;
  /** Whether the player is on the way down a stair, or anywhere on a spiral one, where it may look further down. */
  readonly isDownhill?: boolean;
  /** Whether a wall is close behind: under a roof, with less than 1.9 m clear on the usual line out behind the shoulder. */
  readonly isTight: boolean;
  /** The camera's own place, if it says, and how much of the animal it draws. */
  readonly place?: number;
  readonly body?: number;
  /** Where the player stood, x, feet's height, z, and the way they faced, for pictures of the worst places. */
  readonly at?: readonly [number, number, number, number];
}

/** The places of a way, as points in the drawing's coordinates: x, the floor's height, z. */
export function pointsOf(graph: NavGraph, path: readonly number[], level: Level): [number, number, number][] {
  let y = 0;
  return path.map((id) => {
    const [x, z] = [graph.x[id], -graph.y[id]];
    const floor = Number.isNaN(graph.height[id]) ? y : graph.height[id];
    y = level.surfaceBelow(x, z, floor + 1, floor - 1.2) ?? floor;
    return [x, y, z];
  });
}

/** Whether the line from one place to another meets nothing in the level, short of the end by a hair. */
export function isClear(level: Level, from: readonly number[], to: readonly number[]): boolean {
  const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const length = Math.hypot(dx, dy, dz);
  if (length < 1e-6) return true;
  return level.cast!(from[0], from[1], from[2], dx / length, dy / length, dz / length, length - 0.01) === undefined;
}

/** Whether nothing is in the way from the camera to a point but door leaves that are not drawn, being between it and the player. */
export function isSeenPast(level: Level, from: readonly number[], to: readonly number[], eye: readonly number[]): boolean {
  if (isClear(level, from, to)) return true;
  if (!level.pastLeaves || !isClear(level.pastLeaves, from, to)) return false;
  const at = ([x, y, z]: readonly number[]) => ({ x, y, z });
  const gone = new Set(leavesBetween(level, at(from), at(eye)));
  // Whatever leaf the line goes through is one of those.
  return leavesBetween(level, at(from), at(to)).every((leaf) => gone.has(leaf));
}

/** Whether the line from `from` to `to` passes through the animal standing with its feet at `feet`. */
export function bodyHides(from: readonly number[], to: readonly number[], feet: readonly number[], radius = BODY.radius): boolean {
  for (let k = 1; k < 24; k++) {
    const t = k / 24;
    const [x, y, z] = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
    if (y >= feet[1] && y <= feet[1] + BODY.height && Math.hypot(x - feet[0], z - feet[2]) <= radius) return true;
  }
  return false;
}

/** How much of the animal is drawn from a view: from the camera's own say if it gives one, else drawn beyond 0.6 m. */
const bodyOf = (seen: FollowView & { body?: number }) => (seen.isFirstPerson ? 0 : seen.body ?? (seen.distance > 0.3 ? 1 : 0));

/** One picture's measures, the player at `eye` looking level along its yaw. */
export function measure(level: Level, eye: { x: number; y: number; z: number; yaw: number }, seen: FollowView & { body?: number }): Omit<Picture, 'turn' | 'slide'> {
  const [fx, fz] = [-Math.sin(eye.yaw), -Math.cos(eye.yaw)];
  const [rx, rz] = [Math.cos(eye.yaw), -Math.sin(eye.yaw)];
  const feet = [eye.x, eye.y - EYE_HEIGHT, eye.z];
  const camera = [seen.x, seen.y, seen.z];
  const look = [-Math.sin(seen.yaw) * Math.cos(seen.pitch), Math.sin(seen.pitch), -Math.cos(seen.yaw) * Math.cos(seen.pitch)];
  const lookRight = [Math.cos(seen.yaw), 0, -Math.sin(seen.yaw)];
  const lookUp = [lookRight[1] * look[2] - lookRight[2] * look[1], lookRight[2] * look[0] - lookRight[0] * look[2], lookRight[0] * look[1] - lookRight[1] * look[0]];
  const body = bodyOf(seen);
  let hidden = 0;
  const why = [0, 0, 0];
  const count = AHEAD.points * AHEAD.points;
  for (let i = 0; i < AHEAD.points; i++) {
    for (let j = 0; j < AHEAD.points; j++) {
      const [a, b] = [-AHEAD.half + (2 * AHEAD.half * i) / (AHEAD.points - 1), -AHEAD.half + (2 * AHEAD.half * j) / (AHEAD.points - 1)];
      const point = [eye.x + fx * AHEAD.distance + rx * a, eye.y + b, eye.z + fz * AHEAD.distance + rz * a];
      // Where the animal itself cannot see, nothing is owed: a wall ahead is what there is to see.
      const reach = [eye.x, eye.y, eye.z];
      if (!isClear(level, reach, point)) continue;
      const to = [point[0] - camera[0], point[1] - camera[1], point[2] - camera[2]];
      const along = to[0] * look[0] + to[1] * look[1] + to[2] * look[2];
      const side = to[0] * lookRight[0] + to[1] * lookRight[1] + to[2] * lookRight[2];
      const up = to[0] * lookUp[0] + to[1] * lookUp[1] + to[2] * lookUp[2];
      if (along <= 0 || Math.abs(Math.atan2(side, along)) > HALF_WIDE || Math.abs(Math.atan2(up, along)) > HALF_HIGH) [hidden, why[0]] = [hidden + 1, why[0] + 1];
      else if (!isSeenPast(level, camera, point, reach)) [hidden, why[1]] = [hidden + 1, why[1] + 1];
      else if (body > 0 && bodyHides(camera, point, feet)) [hidden, why[2]] = [hidden + body, why[2] + body];
    }
  }
  const pivot = [eye.x, eye.y, eye.z];
  const isRoofed = level.cast!(eye.x, eye.y, eye.z, 0, 1, 0, ROOF) !== undefined;
  // The usual line: 2.8 m back, 0.4 m right and 0.45 m up from the point at the shoulders, as the camera has had it.
  const usual = [-fx * 1.4 + rx * 0.2, 0.225, -fz * 1.4 + rz * 0.2] as const;
  const isTight = isRoofed && freeShare(level, [eye.x, eye.y - EYE_HEIGHT + FOLLOW.pivot, eye.z], usual) * Math.hypot(...usual) < 0.95;
  return {
    down: Math.max(0, (-seen.pitch * 180) / Math.PI),
    hidden: hidden / count,
    why: [why[0] / count, why[1] / count, why[2] / count],
    // To the right of the way it looks: which is the way the player does, but on a spiral stair.
    aside: ((camera[0] - pivot[0]) * Math.cos(seen.yaw) - (camera[2] - pivot[2]) * Math.sin(seen.yaw)) * 2,
    isRoofed, isTight,
  };
}

/** Walks a way at the walking pace, turning to it as a player would, and measures every picture. */
export function walkWay(level: Level, points: readonly (readonly [number, number, number])[], camera: FollowCamera): Picture[] {
  const steps = walkWaySteps(level, points, camera);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/** `walkWay` a stretch at a time, for what gives each stretch time of its own, such as a test's hooks: it yields the stretches walked so far after each. */
export function* walkWaySteps(level: Level, points: readonly (readonly [number, number, number])[], camera: FollowCamera): Generator<number, Picture[]> {
  const pictures: Picture[] = [];
  if (points.length < 2) return pictures;
  let [x, y, z] = points[0];
  let yaw = Math.atan2(-(points[1][0] - x), -(points[1][2] - z));
  /** The feet's height, and a metre before: going down more than 20 cm in it is down a stair. */
  const heights: number[] = [];
  let before: { look: number; pitch: number; ox: number; oy: number; oz: number; yaw: number } | undefined;
  for (let k = 1; k < points.length; k++) {
    const [tx, ty, tz] = points[k];
    for (let guard = 0; guard < 2000; guard++) {
      const [dx, dz] = [tx - x, tz - z];
      const left = Math.hypot(dx, dz);
      if (left < PACE * TICK) break;
      const want = Math.atan2(-dx, -dz);
      const turnBy = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
      yaw += Math.max(-TURN * TICK, Math.min(TURN * TICK, turnBy));
      [x, z] = [x + (dx / left) * PACE * TICK, z + (dz / left) * PACE * TICK];
      y = level.surfaceBelow(x, z, y + 0.25, y - 0.6) ?? y + (ty - y) * (PACE * TICK) / Math.max(left, PACE * TICK);
      const eye = { x, y: y + EYE_HEIGHT, z, yaw, pitch: 0 };
      const seen = camera.follow(eye, TICK);
      const shown = measure(level, eye, seen);
      heights.push(y);
      const isDownhill = heights.slice(-Math.round(2 / PACE / TICK)).some((one) => one - y > 0.1) || spiralUnder(level, { x, y, z }) !== undefined;
      const now = { look: seen.yaw, pitch: seen.pitch, ox: seen.x - x, oy: seen.y - eye.y, oz: seen.z - z, yaw };
      const turned = before ? Math.hypot(Math.atan2(Math.sin(now.look - before.look - (now.yaw - before.yaw)), Math.cos(now.look - before.look - (now.yaw - before.yaw))), now.pitch - before.pitch) : 0;
      // The slide about the player: how its offset moves, less what the player's own turning swings it by.
      let slide = 0;
      if (before) {
        const turn = now.yaw - before.yaw;
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        const [sx, sz] = [before.ox * c + before.oz * s, -before.ox * s + before.oz * c];
        slide = (Math.hypot(now.ox - sx, now.oy - before.oy, now.oz - sz) * 2) / TICK;
      }
      pictures.push({ ...shown, isDownhill, turn: (turned * 180) / Math.PI / TICK, slide, at: [x, y, z, yaw], place: seen.place, body: seen.body });
      before = now;
    }
    yield k;
  }
  return pictures;
}

export interface Figures {
  pictures: number;
  roofed: number;
  /** Of those, with a wall close behind (the usual line under 1.9 m clear); what follows up to the turning is for those. */
  tight: number;
  /** Under a roof, a wall close behind: pictures more than 25° down, and the most; the mean share of ahead hidden, and pictures with more than half of it hidden. */
  steep: number;
  steepest: number;
  /** And the most down a stair. */
  steepestDownhill: number;
  meanHidden: number;
  /** Of it: off the picture, behind stone, behind the animal. */
  hiddenBy: [number, number, number];
  mostlyHidden: number;
  /** Under a roof with room behind, the mean share hidden: there the camera is meant to be as it was. */
  roomyHidden: number;
  /** All pictures: the 99th hundredth and the most of the camera's own turning (°/s) and sliding (m/s), and how often it crosses from one side of the player to the other by more than 0.3 m. */
  turn99: number;
  turnMost: number;
  slide99: number;
  slideMost: number;
  /** Pictures in which it jumps: moves more than 17 cm about the player in one picture (10 m/s). */
  jumps: number;
  /** And those in which it moves more than half a metre. */
  farJumps: number;
  swaps: number;
  /** The share of all pictures in which less than half of the animal is drawn. */
  faint: number;
}

const most = (values: number[]) => values.reduce((top, value) => Math.max(top, value), 0);
const percentile = (values: number[], share: number) => [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * share))] ?? 0;

export function figuresOf(walks: readonly Picture[][]): Figures {
  const all = walks.flat();
  const roofed = all.filter(({ isRoofed }) => isRoofed);
  const tight = all.filter(({ isTight }) => isTight);
  let swaps = 0;
  for (const walk of walks) {
    let side = 0;
    for (const { aside } of walk) {
      const now = aside > 0.3 ? 1 : aside < -0.3 ? -1 : 0;
      if (now && side && now !== side) swaps++;
      if (now) side = now;
    }
  }
  return {
    pictures: all.length,
    roofed: roofed.length,
    tight: tight.length,
    steep: tight.filter(({ down, isDownhill }) => down > 25 && !isDownhill).length,
    steepest: most(tight.filter(({ isDownhill }) => !isDownhill).map(({ down }) => down)),
    steepestDownhill: most(tight.map(({ down }) => down)),
    meanHidden: tight.reduce((sum, { hidden }) => sum + hidden, 0) / Math.max(1, tight.length),
    hiddenBy: [0, 1, 2].map((k) => tight.reduce((sum, { why }) => sum + why[k], 0) / Math.max(1, tight.length)) as [number, number, number],
    mostlyHidden: tight.filter(({ hidden }) => hidden > 0.5).length,
    roomyHidden: roofed.filter(({ isTight }) => !isTight).reduce((sum, { hidden }) => sum + hidden, 0) / Math.max(1, roofed.length - tight.length),
    turn99: percentile(all.map(({ turn }) => turn), 0.99),
    turnMost: most(all.map(({ turn }) => turn)),
    slide99: percentile(all.map(({ slide }) => slide), 0.99),
    slideMost: most(all.map(({ slide }) => slide)),
    jumps: all.filter(({ slide }) => slide > 10).length,
    farJumps: all.filter(({ slide }) => slide > 30).length,
    swaps,
    faint: all.filter(({ body = 1 }) => body < 0.5).length / Math.max(1, all.length),
  };
}
