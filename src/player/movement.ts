// How the player moves: plain numbers in, plain numbers out, with no browser and no drawing. Everything happens in ticks
// of one fixed length, so the same inputs always give the same path.
//
// The body is an upright cylinder that starts one step's height above the feet. Whatever is lower than that passes under
// it and is stepped on to; whatever is higher pushes it away, level, which is what makes it slide along walls.
import type { Level } from './level';
import {
  ACCELERATION, BODY_HEIGHT, BODY_RADIUS, CROUCH_SPEED, FAST_SPEED, JUMP_SPEED, FASTEST_FALL, GRAVITY, STEEPEST_LOOK, STEP_HEIGHT, TICKS_PER_SECOND, WALK_SPEED,
} from './measures';

export interface Player {
  /** Where the feet are, in the drawing's coordinates: y is up. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** The way the player faces, in radians: 0 is along -z, and it grows to the left. */
  readonly yaw: number;
  /** How far the player looks up (or down, below 0), in radians. */
  readonly pitch: number;
  /** The pace, before anything gets in the way. */
  readonly vx: number;
  readonly vz: number;
  /** How fast the player is falling: 0 or less. */
  readonly vy: number;
  readonly standing: boolean;
  /** Whether it is crouched: slower, lower, and harder to see and hear. The body it collides with is the same. */
  readonly crouching?: boolean;
}

/** What the player wants to do. It holds until it changes. */
export interface Wish {
  /** From -1 (left) to 1 (right), as a share of the pace. */
  readonly right: number;
  /** From -1 (back) to 1 (forward). */
  readonly forward: number;
  readonly fast: boolean;
  /** Crouched, at the crouching pace. */
  readonly crouch?: boolean;
  /** A jump, for the tick in which it is pressed: taken only from the ground. */
  readonly jump?: boolean;
}

export const STAND_STILL: Wish = { right: 0, forward: 0, fast: false };

const TICK = 1 / TICKS_PER_SECOND;
/** Far smaller than anything that shows, and far bigger than the rounding of 32-bit geometry. */
const HAIR = 1e-4;
/** How far out from the middle the feet still hold the player up at the edge of a drop. */
const FOOTING = BODY_RADIUS * 0.8;
const FOOTING_POINTS = Array.from({ length: 8 }, (_, i) =>
  [FOOTING * Math.cos((i * Math.PI) / 4), FOOTING * Math.sin((i * Math.PI) / 4)] as const);

export function placePlayer(x: number, y: number, z: number, yaw = 0): Player {
  return { x, y, z, yaw, pitch: 0, vx: 0, vz: 0, vy: 0, standing: false };
}

/** Turns the head, by radians to the left and up. */
export function look(player: Player, left: number, up: number): Player {
  return {
    ...player,
    yaw: (player.yaw + left) % (2 * Math.PI),
    pitch: Math.min(STEEPEST_LOOK, Math.max(-STEEPEST_LOOK, player.pitch + up)),
  };
}

/** The nearest thing touching a body whose feet are at (x, y, z). */
const touching = (level: Level, x: number, y: number, z: number) =>
  level.nearest(x, z, y + STEP_HEIGHT + HAIR, y + BODY_HEIGHT, BODY_RADIUS);

/** Moves the body level until it touches nothing, or gives up where it cannot fit. */
export function pushOut(level: Level, x: number, y: number, z: number): { x: number; z: number } | undefined {
  for (let tries = 0; tries < 8; tries++) {
    const contact = touching(level, x, y, z);
    if (!contact) return { x, z };
    if (contact.distance < HAIR) return undefined;
    const push = (BODY_RADIUS + HAIR - contact.distance) / contact.distance;
    x -= contact.dx * push;
    z -= contact.dz * push;
  }
  return undefined;
}

/** What the feet find between one step up and `reach` down: under the middle, or else under the feet's edge. */
function groundUnder(level: Level, x: number, y: number, z: number, reach: number): number | undefined {
  const [top, bottom] = [y + STEP_HEIGHT + HAIR, y - reach];
  const middle = level.surfaceBelow(x, z, top, bottom);
  if (middle !== undefined) return middle;
  return FOOTING_POINTS.reduce<number | undefined>((highest, [dx, dz]) => {
    const height = level.surfaceBelow(x + dx, z + dz, top, bottom);
    return height !== undefined && (highest === undefined || height > highest) ? height : highest;
  }, undefined);
}

/**
 * The place reached by a level move, and the ground there if there is any; undefined if the body can't fit. `reach` is
 * how far down the feet may go this tick (less than 0 on the way up a jump, which finds no ground).
 */
function tryMove(level: Level, player: Player, dx: number, dz: number, reach: number, isStanding: boolean) {
  let [x, y, z] = [player.x + dx, player.y, player.z + dz];
  // A step up can bring the head against something, and a step down the feet: go round it at the new height.
  for (let tries = 0; tries < 3; tries++) {
    const free = pushOut(level, x, y, z);
    if (!free) return undefined;
    ({ x, z } = free);
    const ground = reach < 0 ? undefined : groundUnder(level, x, player.y, z, reach);
    // Past the edge of a drop, the feet stay at their height for this tick and start to fall in the next.
    y = ground ?? (isStanding ? player.y : player.y - reach);
    if (!touching(level, x, y, z)) return { x, y, z, standing: ground !== undefined };
  }
  return undefined;
}

const towards = (from: number, to: number, most: number) => from + Math.min(most, Math.max(-most, to - from));

/** One tick of the player's life. */
export function tick(level: Level, player: Player, wish: Wish): Player {
  // The wish is a pace in the direction faced. Two keys at once are no faster than one.
  const size = Math.hypot(wish.right, wish.forward);
  const pace = (wish.crouch ? CROUCH_SPEED : wish.fast ? FAST_SPEED : WALK_SPEED) / Math.max(1, size);
  const [sin, cos] = [Math.sin(player.yaw), Math.cos(player.yaw)];
  const wantX = (wish.right * cos - wish.forward * sin) * pace;
  const wantZ = (-wish.right * sin - wish.forward * cos) * pace;
  const change = Math.hypot(wantX - player.vx, wantZ - player.vz);
  const share = change > 0 ? Math.min(1, (ACCELERATION * TICK) / change) : 0;
  const vx = player.vx + (wantX - player.vx) * share;
  const vz = player.vz + (wantZ - player.vz) * share;

  // On the ground the feet follow it down a step; in the air they fall. A jump leaves the ground.
  const jumps = wish.jump === true && player.standing;
  const standing = player.standing && !jumps;
  const vy = jumps ? JUMP_SPEED : standing ? 0 : towards(player.vy, -FASTEST_FALL, GRAVITY * TICK);
  const attempt = (dx: number, dz: number, up: number) => {
    const moved = tryMove(level, player, dx, dz, standing ? STEP_HEIGHT : -up * TICK, standing);
    return moved && { ...player, ...moved, vx, vz, vy: moved.standing ? 0 : up, crouching };
  };
  const crouching = wish.crouch === true;
  // On the way up, a head against something stops rising there, and falls from the next tick.
  const rise = vy > 0 ? (attempt(vx * TICK, vz * TICK, vy) ?? attempt(vx * TICK, vz * TICK, 0) ?? attempt(0, 0, 0)) : undefined;
  // Where the body can't fit at all it stays put, wedged if it was falling, and is free to walk back out.
  return rise ?? attempt(vx * TICK, vz * TICK, vy) ?? attempt(0, 0, vy) ?? { ...player, vx, vz, vy: 0, standing: true, crouching };
}
