// The grappling hook: where it can hold, and the rope that pulls the player up to it and then holds them hanging.
import type { Level } from '../player/level';
import { BODY_RADIUS, STEP_HEIGHT } from '../player/measures';
import type { Player, Wish } from '../player/movement';
import { fits, moveBody } from './body';
import type { Cast } from './bolts';
import {
  CHEST, EDGE_DEPTH, EDGE_SEARCH, GRAVITY, LOWEST_HOLD, OVER_THE_EDGE, PULL_SPEED, ROPE_CLIMB_SPEED, ROPE_RANGE, SHORTEST_ROPE,
  SWING_DAMPING, SWING_PUSH,
} from './measures';
import { add, length, scale, sub, unit, vec, type Vec } from './vec';

/** A place the hook holds: on a top (a wall's, a ledge's, a floor's edge), or overhead (a vault's rib, a beam, a ceiling). */
export interface Hold { anchor: Vec; over: 'top' | 'overhead' }
export type Refusal = 'Out of reach' | 'Nothing to hold' | 'Too low';
export type Aim = { hold: Hold } | { refusal: Refusal };

/** Whether a surface faces up, or down, by its normal's height. */
const UPWARD = 0.7;
const DOWNWARD = -0.5;

/**
 * Where a hook thrown from `eye` the way `way` (of length 1) would hold, for a player whose feet are at `feetY`. It holds
 * on anything overhead, on any top high enough, and on a wall only where a top is just above where it hits: a hook
 * catches on an edge, and slides down a smooth wall.
 */
export function aimHook(cast: Cast, eye: Vec, way: Vec, feetY: number): Aim {
  const hit = cast(eye, way, ROPE_RANGE);
  if (!hit) return { refusal: 'Out of reach' };
  const point = add(eye, way, hit.distance);
  if (hit.ny <= DOWNWARD) return point.y > eye.y ? { hold: { anchor: point, over: 'overhead' } } : { refusal: 'Nothing to hold' };
  if (hit.ny >= UPWARD) return point.y >= feetY + LOWEST_HOLD ? { hold: { anchor: point, over: 'top' } } : { refusal: 'Too low' };
  // A wall: look down on to it from above, a little way in from its face.
  const into = unit(vec(-hit.nx, 0, -hit.nz));
  const above = add(add(point, into, EDGE_DEPTH), vec(0, 1, 0), EDGE_SEARCH);
  const top = cast(above, vec(0, -1, 0), EDGE_SEARCH);
  if (!top || top.ny < UPWARD || top.distance < 1e-3) return { refusal: 'Nothing to hold' };
  const anchor = vec(above.x, above.y - top.distance, above.z);
  return anchor.y >= feetY + LOWEST_HOLD ? { hold: { anchor, over: 'top' } } : { refusal: 'Too low' };
}

export interface Rope {
  readonly hold: Hold;
  /** How long the rope is from the hold to the chest. */
  length: number;
  /** Being pulled in, or hanging. */
  phase: 'pull' | 'hang';
  /** The chest's pace while hanging, in grid units a second. */
  velocity: Vec;
  /** Ticks in a row in which the pull got nowhere. */
  stuck: number;
}

export const chestOf = (player: Pick<Player, 'x' | 'y' | 'z'>): Vec => vec(player.x, player.y + CHEST, player.z);

export function throwRope(player: Player, hold: Hold): Rope {
  return { hold, length: length(sub(hold.anchor, chestOf(player))), phase: 'pull', velocity: vec(0, 0, 0), stuck: 0 };
}

/** The player stood over the edge of a top the rope holds, if the body fits there. */
function overTheEdge(level: Level, player: Player, { anchor }: Hold): Vec | undefined {
  const level2d = unit(vec(anchor.x - player.x, 0, anchor.z - player.z));
  for (const beyond of [OVER_THE_EDGE, OVER_THE_EDGE * 2, 0]) {
    const at = add(anchor, level2d, beyond);
    const floor = level.surfaceBelow(at.x, at.z, anchor.y + STEP_HEIGHT, anchor.y - STEP_HEIGHT);
    if (floor === undefined) continue;
    const feet = vec(at.x, floor, at.z);
    if (fits(level, feet)) return feet;
  }
  return undefined;
}

export interface RopeTick { player: Player; rope: Rope | undefined }

/**
 * One tick on the rope. While pulled in, the chest goes straight for the hold; at a top, the player is put over its edge
 * and the rope is let go, and anywhere else (or where the pull is stopped) they hang. Hanging, the stick's forward climbs
 * up the rope and back down it, and its sides swing; the rope is let go once the feet are on the ground and it is slack.
 */
export function ropeTick(level: Level, player: Player, rope: Rope, wish: Wish, tick: number): RopeTick {
  const chest = chestOf(player);
  const toHold = sub(rope.hold.anchor, chest);
  const distance = length(toHold);
  if (rope.phase === 'pull') {
    const near = rope.hold.over === 'top' ? BODY_RADIUS * 3 : SHORTEST_ROPE;
    if (distance <= near) {
      if (rope.hold.over === 'top') {
        const feet = overTheEdge(level, player, rope.hold);
        if (feet) return { player: { ...player, ...feet, vx: 0, vy: 0, vz: 0, standing: true }, rope: undefined };
      }
      return { player, rope: { ...rope, phase: 'hang', length: Math.max(SHORTEST_ROPE, distance), velocity: vec(0, 0, 0) } };
    }
    const step = scale(unit(toHold), Math.min(distance - near * 0.9, PULL_SPEED * tick));
    const moved = moveBody(level, player, step);
    const gone = length(sub(moved.at, player));
    const stuck = gone < length(step) * 0.2 ? rope.stuck + 1 : 0;
    const next = { ...player, ...moved.at, vx: 0, vy: 0, vz: 0, standing: false };
    // Pulled against something for a third of a second: it hangs there instead.
    if (stuck > 20) return { player: next, rope: { ...rope, phase: 'hang', length: Math.max(SHORTEST_ROPE, length(sub(rope.hold.anchor, chestOf(next)))), velocity: vec(0, 0, 0), stuck: 0 } };
    return { player: next, rope: { ...rope, stuck, length: length(sub(rope.hold.anchor, chestOf(next))) } };
  }

  // Hanging: a pendulum whose length the stick changes.
  const ropeLength = Math.min(ROPE_RANGE, Math.max(SHORTEST_ROPE, rope.length - wish.forward * ROPE_CLIMB_SPEED * tick));
  const [sin, cos] = [Math.sin(player.yaw), Math.cos(player.yaw)];
  const push = vec(wish.right * cos * SWING_PUSH, 0, -wish.right * sin * SWING_PUSH);
  let velocity = add(add(rope.velocity, vec(0, -GRAVITY, 0), tick), push, tick);
  velocity = scale(velocity, Math.max(0, 1 - SWING_DAMPING * tick));
  let next = add(chest, velocity, tick);
  // The rope stops the chest going further than its length from the hold, and takes the pace along it away.
  const out = sub(next, rope.hold.anchor);
  const far = length(out);
  if (far > ropeLength) {
    const along = unit(out);
    next = add(rope.hold.anchor, along, ropeLength);
    const outward = velocity.x * along.x + velocity.y * along.y + velocity.z * along.z;
    if (outward > 0) velocity = add(velocity, along, -outward);
  }
  const moved = moveBody(level, player, sub(next, chest));
  if (moved.isOnFloor || moved.isHeadStopped) velocity = vec(velocity.x, 0, velocity.z);
  const after = { ...player, ...moved.at, vx: 0, vy: 0, vz: 0, standing: moved.isOnFloor };
  if (moved.isOnFloor && length(sub(rope.hold.anchor, chestOf(after))) < ropeLength) return { player: after, rope: undefined };
  return { player: after, rope: { ...rope, length: ropeLength, velocity } };
}

/** Lets go of the rope, keeping the swing's pace for the fall. */
export function letGoOfRope(player: Player, rope: Rope): Player {
  return { ...player, vx: rope.velocity.x, vz: rope.velocity.z, vy: Math.min(0, rope.velocity.y), standing: false };
}
