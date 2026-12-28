// Somebody going up or down a spiral stair, and whether the picture shows the steps they come to next. Plain numbers.
import type { Storeys } from '../../src/castle/storeys';
import type { FollowCamera, FollowView } from '../../src/player/followCamera';
import type { Level } from '../../src/player/level';
import { EYE_HEIGHT } from '../../src/player/measures';
import { HALF_HIGH, HALF_WIDE, isSeenPast } from './cameraWalk';

const [TICK, PACE, TURN] = [1 / 60, 0.7, 3];
/** So far from the middle one walks, in grid units, and that far round, in radians, are the steps looked for: the next few, not those underfoot. */
const [OUT, NEXT] = [0.62, [0.7, 0.9, 1.1, 1.3]];

export interface OnStair { readonly eye: { x: number; y: number; z: number; yaw: number }; readonly seen: FollowView; /** The share of the next steps that the picture shows. */ readonly shows: number }

/** The spiral stairs of a castle: the middle of each, in the drawing's coordinates, and where its landings are, as an angle in plan. */
export const spiralsOf = ({ plan, cells }: Storeys) => plan.stairs.filter(({ kind }) => kind === 'spiral').map(({ bottom }) => {
  const { centre: [x, y] } = cells.get(bottom.cell)!;
  return { x, z: -y, base: (bottom.floor - 1) * 2 };
});

/** Once round it, from its upper landing down or from its lower one up; steps wind up anticlockwise in plan. */
export function walkSpiral(level: Level, { x: cx, z: cz, base }: { x: number; z: number; base: number }, isDown: boolean, camera: FollowCamera): OnStair[] {
  /** The height of the steps at an angle, near a height. */
  const treadAt = (angle: number, near: number) => level.surfaceBelow(cx + OUT * Math.cos(angle), cz - OUT * Math.sin(angle), near + 0.5, near - 0.5);
  // The landing is the level stretch: the angle from which the steps fall away soonest the way they are walked.
  const heights = Array.from({ length: 48 }, (_, k) => ({ angle: (k * Math.PI) / 24, y: treadAt((k * Math.PI) / 24, base + (isDown ? 1.7 : 0.3)) }));
  const known = heights.filter((one): one is { angle: number; y: number } => one.y !== undefined);
  if (known.length < 6) return [];
  const from = known.reduce((best, one) => ((isDown ? one.y > best.y : one.y < best.y) ? one : best));
  const way = isDown ? -1 : 1;
  const all: OnStair[] = [];
  let [angle, y] = [from.angle, from.y];
  let yaw: number | undefined;
  for (let gone = 0; gone < 4.6; gone += (PACE * TICK) / OUT) {
    angle += (way * PACE * TICK) / OUT;
    const [x, z] = [cx + OUT * Math.cos(angle), cz - OUT * Math.sin(angle)];
    y = level.surfaceBelow(x, z, y + 0.25, y - 0.4) ?? y;
    // They look along the steps as they go round, a little ahead, as one steers with a thumb.
    const next = angle + way * 0.35;
    const want = Math.atan2(-(cx + OUT * Math.cos(next) - x), -(cz - OUT * Math.sin(next) - z));
    yaw ??= want;
    const turn = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
    yaw += Math.sign(turn) * Math.min(Math.abs(turn), TURN * TICK);
    const eye = { x, y: y + EYE_HEIGHT, z, yaw, pitch: 0 };
    const seen = camera.follow(eye, TICK);
    const points = NEXT.flatMap((on) => {
      const [px, pz] = [cx + OUT * Math.cos(angle + way * on), cz - OUT * Math.sin(angle + way * on)];
      const step = level.surfaceBelow(px, pz, y + (isDown ? 0.1 : 0.7), y - (isDown ? 0.7 : 0.1));
      return step === undefined ? [] : [[px, step + 0.02, pz]];
    });
    all.push({ eye, seen, shows: points.filter((point) => isInPicture(seen, point) && isSeenPast(level, [seen.x, seen.y, seen.z], point, [x, eye.y, z])).length / Math.max(1, points.length) });
  }
  return all;
}

export function isInPicture(seen: { x: number; y: number; z: number; yaw: number; pitch: number }, [px, py, pz]: readonly number[]): boolean {
  const [dx, dy, dz] = [px - seen.x, py - seen.y, pz - seen.z];
  const [ahead, right] = [-Math.sin(seen.yaw) * dx - Math.cos(seen.yaw) * dz, Math.cos(seen.yaw) * dx - Math.sin(seen.yaw) * dz];
  const [along, up] = [ahead * Math.cos(seen.pitch) + dy * Math.sin(seen.pitch), dy * Math.cos(seen.pitch) - ahead * Math.sin(seen.pitch)];
  return along > 0 && Math.abs(Math.atan2(right, along)) < HALF_WIDE && Math.abs(Math.atan2(up, along)) < HALF_HIGH;
}
