// Climbing walls and clinging to ceilings, for as long as the hands' stamina lasts.
import type { Level } from '../player/level';
import { BODY_HEIGHT, BODY_RADIUS, STEP_HEIGHT } from '../player/measures';
import type { Player, Wish } from '../player/movement';
import { fits, moveBody } from './body';
import {
  ARM_REACH, CEILING_REACH, CEILING_SPEED, CEILING_TIRE, CLIMB_SPEED, HEAD_ROOM, HIGHEST_MANTLE, LEAST_TO_GRAB, MOVING_TIRE, RECOVER, WALL_TIRE,
} from './measures';
import { add, vec, type Vec } from './vec';

/** On a wall, the way out of it, level and of length 1; on a ceiling, where it is overhead. */
export type Grip = { on: 'wall'; out: Vec } | { on: 'ceiling'; height: number };

/** The hands hold the wall from the chest to the head. */
const HANDS_LOW = 0.45;
/** How much the facing must point at a wall for the hands to take it: within about 65° either way. */
const FACING = 0.4;

/** The wall the hands can reach, in the band they hold at, if any: the way out of it. */
function wallAt(level: Level, player: Pick<Player, 'x' | 'y' | 'z'>): Vec | undefined {
  const contact = level.nearest(player.x, player.z, player.y + HANDS_LOW, player.y + BODY_HEIGHT, BODY_RADIUS + ARM_REACH);
  if (!contact || contact.distance < 1e-6) return undefined;
  return vec(-contact.dx / contact.distance, 0, -contact.dz / contact.distance);
}

/** How high the ceiling is over the head, if the hands reach it. */
function ceilingOver(level: Level, { x, y, z }: Pick<Player, 'x' | 'y' | 'z'>, reach = CEILING_REACH): number | undefined {
  const hit = level.cast?.(x, y + BODY_HEIGHT, z, 0, 1, 0, reach);
  return hit && hit.ny < -0.3 ? y + BODY_HEIGHT + hit.distance : undefined;
}

/** What the hands take hold of when they grab: a wall the player faces, or else a ceiling over the head. */
export function grab(level: Level, player: Player, stamina: number): Grip | undefined {
  if (stamina < LEAST_TO_GRAB) return undefined;
  const out = wallAt(level, player);
  const facing = vec(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  if (out && -(out.x * facing.x + out.z * facing.z) >= FACING) return { on: 'wall', out };
  const height = ceilingOver(level, player);
  return height === undefined ? undefined : { on: 'ceiling', height };
}

export interface ClimbTick {
  player: Player;
  /** Still holding on, and to what. Undefined once the hands have let go: over a top, on the ground, or worn out. */
  grip: Grip | undefined;
  stamina: number;
}

/** Stamina comes back while the feet are on the ground. */
export const rest = (stamina: number, tick: number, isStanding: boolean): number =>
  (isStanding ? Math.min(1, stamina + RECOVER * tick) : stamina);

const falling = (player: Player): Player => ({ ...player, vx: 0, vy: 0, vz: 0, standing: false });

/**
 * One tick holding on. On a wall, forward on the stick climbs up and back down, and its sides go along the wall; the body
 * keeps to the wall as it curves. Past the wall's top the player is put on the top, if it is near enough and they fit;
 * down at the ground they stand. On a ceiling the stick moves as walking does, and the body follows the ceiling up and
 * down. Holding on tires the hands, and when they are worn out they let go.
 */
export function climbTick(level: Level, player: Player, grip: Grip, stamina: number, wish: Wish, tick: number): ClimbTick {
  const isMoving = wish.forward !== 0 || wish.right !== 0;
  const tired = stamina - ((grip.on === 'wall' ? WALL_TIRE : CEILING_TIRE) + (isMoving ? MOVING_TIRE : 0)) * tick;
  if (tired <= 0) return { player: falling(player), grip: undefined, stamina: 0 };
  return grip.on === 'wall' ? onWall(level, player, grip.out, tired, wish, tick) : onCeiling(level, player, tired, wish, tick);
}

function onWall(level: Level, player: Player, out: Vec, stamina: number, wish: Wish, tick: number): ClimbTick {
  // Along the wall to the right of the player as they face it.
  const along = vec(-out.z, 0, out.x);
  const size = Math.hypot(wish.forward, wish.right);
  const pace = (CLIMB_SPEED * tick) / Math.max(1, size);
  // Pressed against the wall as it goes: a hand's breadth in each tick, which the wall pushes back.
  const change = add(add(vec(0, wish.forward * pace, 0), along, -wish.right * pace), out, -ARM_REACH * 0.25);
  const moved = moveBody(level, player, change);
  const at = { ...player, ...moved.at, vx: 0, vy: 0, vz: 0, standing: false };
  if (moved.isOnFloor && wish.forward < 0) return { player: { ...at, standing: true }, grip: undefined, stamina };
  // Climbed up into a ceiling: the hands go on to it.
  const overhead = moved.isHeadStopped && wish.forward > 0 ? ceilingOver(level, at) : undefined;
  if (overhead !== undefined) return { player: at, grip: { on: 'ceiling', height: overhead }, stamina };
  const wall = wallAt(level, at);
  if (wall) return { player: at, grip: { on: 'wall', out: wall }, stamina };
  // The wall has ended. Going up, the top may be under the hands: step on to it.
  if (wish.forward > 0) {
    for (const beyond of [BODY_RADIUS * 1.5, BODY_RADIUS * 3]) {
      const over = add(at, out, -beyond);
      const top = level.surfaceBelow(over.x, over.z, at.y + HIGHEST_MANTLE, at.y - STEP_HEIGHT);
      if (top === undefined) continue;
      const feet = vec(over.x, top, over.z);
      if (fits(level, feet)) return { player: { ...at, ...feet, standing: true }, grip: undefined, stamina };
    }
  }
  // Round a corner the hands lose it, unless the wall is just round it.
  return { player: falling(at), grip: undefined, stamina };
}

function onCeiling(level: Level, player: Player, stamina: number, wish: Wish, tick: number): ClimbTick {
  const size = Math.hypot(wish.forward, wish.right);
  const pace = (CEILING_SPEED * tick) / Math.max(1, size);
  const [sin, cos] = [Math.sin(player.yaw), Math.cos(player.yaw)];
  const level2d = vec((wish.right * cos - wish.forward * sin) * pace, 0, (-wish.right * sin - wish.forward * cos) * pace);
  const across = moveBody(level, player, level2d);
  // The ceiling where the hands are now: the body follows it up or down, as a vault curves.
  const height = ceilingOver(level, { ...player, ...across.at, y: player.y - CEILING_REACH }, CEILING_REACH * 2.5);
  if (height === undefined) return { player: falling({ ...player, ...across.at }), grip: undefined, stamina };
  const want = height - HEAD_ROOM - BODY_HEIGHT;
  const moved = moveBody(level, across.at, vec(0, want - across.at.y, 0));
  const at = { ...player, ...moved.at, vx: 0, vy: 0, vz: 0, standing: moved.isOnFloor };
  // A ceiling so low that the feet are on the floor is not clung to.
  if (moved.isOnFloor) return { player: at, grip: undefined, stamina };
  return { player: at, grip: { on: 'ceiling', height }, stamina };
}
