// What the picture shows of a scene past the guards, picture by picture, as somebody plays it by a script: whether the
// guard and the way out can be seen past the player's own animal, how often the camera jumps, and how close it comes to
// stone. Plain numbers, for the test and for a before and after (`npm run camerawatch`).
import type { evading } from '../../src/minigames/evade/onPage';
import { EYE_HEIGHT } from '../../src/player/measures';
import type { Level } from '../../src/player/level';
import { bodyHides, HALF_HIGH, HALF_WIDE, isClear, isSeenPast } from './cameraWalk';
import { placeAt } from './playEvade';

const TICK = 1 / 60;
/** Grid units (2 m each). Further off than 14 m a guard is not looked for. */
const FAR = 7;
/** What is before the camera and nearer than 60 cm fills the picture with nothing. */
const NEAR = 0.3;

/** The storybook animals' heads, ears and all, are wider than their bodies: 32 cm to each side. */
const HEAD = 0.16;

export interface Shown {
  /** Of what the player's own eyes have of the nearest guard and of the way out, the share that the picture does not show: off it, behind stone or a door, behind the animal. Undefined where there is nothing to see of it. */
  readonly guard?: readonly [number, number, number];
  readonly exit?: readonly [number, number, number];
  /** Metres the camera moves about the player in this picture, beyond what the player's own turning swings it by. */
  readonly moves: number;
  /** Metres from the player's shoulders, 0 at the eye; and whether there is something within 25 cm. */
  readonly distance: number;
  readonly isByStone: boolean;
  /** The share of the picture filled by something less than 60 cm off. */
  readonly filled: number;
  /** How much of the animal is drawn. */
  readonly body: number;
}

type Scene = ReturnType<typeof evading>;
type View = ReturnType<Scene['camera']> & { body?: number };

/** What of some points the picture does not show, of those the player's eyes have. */
function missing(level: Level, eye: readonly number[], seen: View, points: readonly (readonly number[])[]): readonly [number, number, number] | undefined {
  const camera = [seen.x, seen.y, seen.z];
  const look = [-Math.sin(seen.yaw) * Math.cos(seen.pitch), Math.sin(seen.pitch), -Math.cos(seen.yaw) * Math.cos(seen.pitch)];
  const right = [Math.cos(seen.yaw), 0, -Math.sin(seen.yaw)];
  const up = [right[1] * look[2] - right[2] * look[1], right[2] * look[0] - right[0] * look[2], right[0] * look[1] - right[1] * look[0]];
  const inPicture = (from: readonly number[], point: readonly number[]) => {
    const to = point.map((one, k) => one - from[k]);
    const along = (way: readonly number[]) => to[0] * way[0] + to[1] * way[1] + to[2] * way[2];
    return along(look) > 0 && Math.abs(Math.atan2(along(right), along(look))) < HALF_WIDE && Math.abs(Math.atan2(along(up), along(look))) < HALF_HIGH;
  };
  // Behind them, or off to a side, nothing is owed.
  const owed = points.filter((point) => inPicture(eye, point) && isClear(level, eye, point));
  if (owed.length < points.length / 3) return undefined;
  const lost = [0, 0, 0];
  const body = seen.distance === 0 ? 0 : seen.body ?? 1;
  const feet = [eye[0], eye[1] - EYE_HEIGHT, eye[2]];
  for (const point of owed) {
    if (!inPicture(camera, point)) lost[0]++;
    else if (!isSeenPast(level, camera, point, eye)) lost[1]++;
    else if (body > 0 && bodyHides(camera, point, feet, HEAD)) lost[2] += body;
  }
  return lost.map((one) => one / owed.length) as unknown as [number, number, number];
}

/** Points up and down an upright figure or a doorway, `wide` to each side as seen from the eye. */
function pointsOver({ x, y, z }: { x: number; y: number; z: number }, eye: readonly number[], wide: number, heights: readonly number[]): number[][] {
  const far = Math.hypot(x - eye[0], z - eye[2]) || 1;
  const [ax, az] = [(z - eye[2]) / far, -(x - eye[0]) / far];
  return heights.flatMap((height) => [-1, 0, 1].map((side) => [x + ax * wide * side, y + height, z + az * wide * side]));
}

/** Plays a scene to its end by the way that was found, looking where they go and, while they wait, at the nearest guard. `lead` is how the stone hides things from the eye. */
export function watchScene(playing: Scene, level: Level): Shown[] {
  const { run } = playing;
  const all: Shown[] = [];
  const most = run.watch.period * 2 + run.watch.way.at(-1)!.at;
  let before: { ox: number; oy: number; oz: number; yaw: number } | undefined;
  while (!run.result && run.time < most) {
    const { x, z, yaw } = run.player;
    const to = placeAt(run.watch, run.time - run.watch.period + 0.15);
    const [dx, dz] = [(to.x - x) * 5, (to.z - z) * 5];
    const size = Math.max(1, Math.hypot(dx, dz));
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const near = [...run.guards].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    const looks = Math.hypot(dx, dz) > 0.5 ? { x: x + dx, z: z + dz } : near;
    const want = Math.atan2(x - looks.x, z - looks.z) - yaw;
    const turn = Math.atan2(Math.sin(want), Math.cos(want));
    playing.tick(TICK, { right: (dx * cos - dz * sin) / size, up: (-dx * sin - dz * cos) / size, press: false, isHeld: false, turnLeft: Math.sign(turn) * Math.min(Math.abs(turn), 3 * TICK) });
    const seen = playing.camera(TICK) as View;
    // They set out with the guards' second round: of the wait before that, only the last moment counts.
    if (run.isLooking || run.heldFor !== undefined || run.time < run.watch.period - 2) {
      before = undefined;
      continue;
    }
    const { player } = run;
    const eye = [player.x, player.y + EYE_HEIGHT, player.z];
    const now = { ox: seen.x - player.x, oy: seen.y - player.y, oz: seen.z - player.z, yaw: player.yaw };
    let moves = 0;
    if (before) {
      const [c, s] = [Math.cos(now.yaw - before.yaw), Math.sin(now.yaw - before.yaw)];
      moves = Math.hypot(now.ox - (before.ox * c + before.oz * s), now.oy - before.oy, now.oz - (-before.ox * s + before.oz * c)) * 2;
    }
    before = now;
    let filled = 0;
    for (const across of [-0.8, -0.4, 0, 0.4, 0.8]) for (const high of [-0.7, 0, 0.7]) {
      const [turned, tilted] = [seen.yaw - across * HALF_WIDE, seen.pitch + high * HALF_HIGH];
      if (level.cast!(seen.x, seen.y, seen.z, -Math.sin(turned) * Math.cos(tilted), Math.sin(tilted), -Math.cos(turned) * Math.cos(tilted), NEAR)) filled += 1 / 15;
    }
    const guard = run.guards.filter((one) => Math.hypot(one.x - player.x, one.z - player.z) < FAR).sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))[0];
    all.push({
      ...(guard && { guard: missing(level, eye, seen, pointsOver(guard, eye, 0.11, [0.2, 0.4, 0.6, 0.8])) }),
      exit: missing(level, eye, seen, pointsOver(run.watch.exit, eye, 0.2, [0.4, 0.6, 0.8])),
      moves, distance: seen.distance === 0 ? 0 : Math.hypot(seen.x - eye[0], seen.y - eye[1], seen.z - eye[2]) * 2, isByStone: level.nearest(seen.x, seen.z, seen.y - 0.05, seen.y + 0.05, 0.125) !== undefined, filled, body: seen.distance === 0 ? 0 : seen.body ?? 1,
    });
  }
  return all;
}

const share = (all: readonly Shown[], is: (one: Shown) => boolean) => +((100 * all.filter(is).length) / Math.max(1, all.length)).toFixed(1);

/** In percent of the pictures that count, but the first. */
export function watchFigures(all: readonly Shown[]) {
  const [guards, exits] = [all.filter(({ guard }) => guard), all.filter(({ exit }) => exit)];
  const rest = (key: 'guard' | 'exit') => ([k, half]: readonly [number, number]) => share(key === 'guard' ? guards : exits, (one) => one[key]![k] > half);
  return {
    pictures: all.length, withGuard: guards.length, withExit: exits.length,
    guardBehindAnimal: rest('guard')([2, 0.5]), guardBehindStone: rest('guard')([1, 0.5]), guardOffPicture: rest('guard')([0, 0.5]),
    exitBehindAnimal: rest('exit')([2, 0.5]), exitBehindStone: rest('exit')([1, 0.5]), exitOffPicture: rest('exit')([0, 0.5]),
    jumps: all.filter(({ moves }) => moves > 0.17).length, farJumps: all.filter(({ moves }) => moves > 0.5).length, furthestJump: +Math.max(0, ...all.map(({ moves }) => moves)).toFixed(2),
    byStone: share(all, ({ isByStone }) => isByStone), close: share(all, ({ distance }) => distance < 1.2), atEye: share(all, ({ distance }) => distance === 0),
    filled: share(all, ({ filled }) => filled > 0.3), thinned: share(all, ({ body }) => body > 0.05 && body < 0.9),
  };
}
