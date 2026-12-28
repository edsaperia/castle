// A mill's wheel as a way up the outside wall (#94): while it stands still, its paddles are holds, one after another up its
// rim from the water to the top. While it turns there are none. Plain data, for whoever climbs.
import type { MachineRun } from '../../machines/run';
import type { Vec } from '../../clatter/clatter';
import { BANK } from '../../terrain/channel';
import { PADDLES, WHEEL } from '../../props/waterWheelSizes';

export interface WheelHold {
  /** The middle of the paddle's outer end, where paws take it, in the drawing's coordinates. */
  readonly at: Vec;
  /** The level way out from the wall, of length 1: a body is on this side of it. */
  readonly out: { readonly x: number; readonly z: number };
  /** On which side of the wheel's axle it is, as one faces the wall: -1 to the left, 1 to the right. */
  readonly side: -1 | 1;
  /** How far the paddle is off level, in radians, from 0 at the height of the axle to a quarter turn at the top. */
  readonly tilts: number;
}

/** Out of the water by so much, a paddle can be taken. */
const DRY = 0.1;

/** The holds as the wheel stands now, the lowest first; none while it moves, or in a castle with no such wheel. */
export function wheelHolds(run: MachineRun): readonly WheelHold[] {
  const wheel = run.machine.parts.find(({ kind }) => kind === 'water wheel');
  if (!wheel || run.speedOf(wheel.id) > 0 || run.stateOf(wheel.id) === 'going') return [];
  const { at, yaw, size } = wheel;
  const out = { x: Math.cos(yaw), z: -Math.sin(yaw) };
  // Along the wall, as the wheel's own z is.
  const along = { x: Math.sin(yaw), z: Math.cos(yaw) };
  const holds = Array.from({ length: WHEEL.paddles }, (_, k): WheelHold => {
    const turn = (k / WHEEL.paddles) * 2 * Math.PI + run.movedOf(wheel.id);
    const [up, aside] = [Math.cos(turn) * size * PADDLES.middle, Math.sin(turn) * size * PADDLES.middle];
    const far = (WHEEL.broad + PADDLES.wider) / 2;
    return {
      at: { x: at.x + out.x * far + along.x * aside, y: at.y + up, z: at.z + out.z * far + along.z * aside }, out,
      // One who faces the wall looks against `out`, and their right is then its left.
      side: (out.z * along.x - out.x * along.z) * aside > 0 ? 1 : -1, tilts: Math.asin(Math.min(1, Math.abs(Math.cos(turn)))),
    };
  });
  return holds.filter((one) => one.at.y > -BANK.river + DRY).sort((a, b) => a.at.y - b.at.y);
}
