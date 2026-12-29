// Whether a jump gets one anywhere from where one stands: up on to something, or over something or a gap, where a walk the same
// way does not. What is ahead is felt for first; where that may be worth a jump, both are gone by the movement itself, from here and now.
import type { Level } from './level';
import { BODY_HEIGHT, BODY_RADIUS, STEP_HEIGHT, TICKS_PER_SECOND } from './measures';
import { STAND_STILL, tick, type Player } from './movement';
import { metres } from '../scale';

/** What is this high over the feet is stepped on to from the top of a jump, and what is higher is a wall. */
const HIGHEST = metres(0.92);
/** So far ahead there is something to jump for, felt for in such steps. */
const [AHEAD, STEP] = [metres(1.4), metres(0.12)];
/** In the air for so long, and a little over; and as long to come down on something. */
const [IN_AIR, LONGEST] = [Math.round(0.7 * TICKS_PER_SECOND), Math.round(1.1 * TICKS_PER_SECOND)];
/** Worth it: so much higher, or so much further on, than by walking. */
const [HIGHER, FURTHER] = [metres(0.3), metres(0.8)];
/** A drop is one from here on: down any stair one only walks. */
const DROP = metres(0.9);

/** Where there is something to jump on to or over that way (`yaw`): a place on it, or over the gap. */
export function jumpTo(level: Level, player: Player, yaw = player.yaw): { x: number; y: number; z: number } | undefined {
  if (!player.standing || player.crouching) return undefined;
  const [ox, oz] = [-Math.sin(yaw), -Math.cos(yaw)];
  const { x, y, z } = player;
  let found: { x: number; y: number; z: number } | undefined;
  for (let far = STEP; far <= AHEAD && !found; far += STEP) {
    const [ax, az] = [x + ox * far, z + oz * far];
    // A wall: there is nothing past it.
    if (level.nearest(ax, az, y + HIGHEST, y + HIGHEST + BODY_HEIGHT * 0.5, STEP)) return undefined;
    const low = level.nearest(ax, az, y + STEP_HEIGHT + 0.01, y + HIGHEST, STEP / 2);
    const top = level.surfaceBelow(ax, az, y + HIGHEST, y - DROP);
    // A little on from its edge, where one comes down.
    if (low) found = { x: ax + ox * STEP, y: Math.max(level.surfaceBelow(ax + ox * STEP, az + oz * STEP, y + HIGHEST, y) ?? y, y + STEP_HEIGHT), z: az + oz * STEP };
    else if (top === undefined) found = { x: ax + ox * BODY_RADIUS, y, z: az + oz * BODY_RADIUS };
  }
  if (!found) return undefined;
  const goes = (isJump: boolean): Player => {
    let own: Player = { ...player, yaw };
    for (let i = 0; i < LONGEST && !(i >= IN_AIR && own.standing); i++) own = tick(level, own, { ...STAND_STILL, forward: 1, fast: true, jump: isJump && i === 0 });
    return own;
  };
  const jumped = goes(true);
  if (!jumped.standing || jumped.y < y - HIGHER) return undefined;
  const walked = goes(false);
  const further = (jumped.x - walked.x) * ox + (jumped.z - walked.z) * oz;
  return jumped.y - walked.y > HIGHER || further > FURTHER ? found : undefined;
}
