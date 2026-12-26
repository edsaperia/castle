// Crossbow bolts: they fly under gravity, stick in what they hit, and can be picked up again. Plain numbers only.
import type { Hit, Level } from '../player/level';
import { STONE, type Hits, type Target } from './hits';
import { BOLT_BITE, BOLT_SPEED, FLIGHT_STEP, GRAVITY, LONGEST_FLIGHT, LOWEST, MOST_BOLTS } from './measures';
import { add, dot, length, scale, unit, type Vec } from './vec';

/** The first surface on a line, if the level can say. */
export type Cast = (from: Vec, way: Vec, far: number) => Hit | undefined;
export const castIn = (level: Level): Cast => (from, way, far) => level.cast?.(from.x, from.y, from.z, way.x, way.y, way.z, far);

export interface Bolt {
  readonly id: number;
  /** Where its head is. */
  at: Vec;
  /** Its pace, in grid units a second. While it is still, which way it points, as a direction of length 1. */
  velocity: Vec;
  /** Flying; stuck in stone; falling, from something that is not stone; or lying where it fell. */
  state: 'flying' | 'stuck' | 'falling' | 'lying';
  /** Seconds since it was shot. */
  age: number;
}

/** The bolts in the world, oldest first. */
export interface Quarrels {
  readonly bolts: Bolt[];
  next: number;
}

export const createQuarrels = (): Quarrels => ({ bolts: [], next: 1 });

/** Looses a bolt from `from` the way `way` (of length 1) points. Past the most there can be, the oldest that is not flying goes. */
export function loose(quarrels: Quarrels, from: Vec, way: Vec, speed = BOLT_SPEED): Bolt {
  const bolt: Bolt = { id: quarrels.next++, at: from, velocity: scale(unit(way), speed), state: 'flying', age: 0 };
  quarrels.bolts.push(bolt);
  if (quarrels.bolts.length > MOST_BOLTS) {
    const old = quarrels.bolts.findIndex(({ state }) => state !== 'flying');
    quarrels.bolts.splice(old === -1 ? 0 : old, 1);
  }
  return bolt;
}

/** What a step of flight met first, if anything. */
interface Met { distance: number; target: Target; normal: Vec | undefined }

function firstMet(cast: Cast, targets: readonly Target[], from: Vec, way: Vec, far: number): Met | undefined {
  const hit = cast(from, way, far);
  let met: Met | undefined = hit && { distance: hit.distance, target: STONE, normal: { x: hit.nx, y: hit.ny, z: hit.nz } };
  for (const target of targets) {
    const distance = target.hitBy(from, way, met?.distance ?? far);
    if (distance !== undefined && distance <= (met?.distance ?? far)) met = { distance, target, normal: undefined };
  }
  return met;
}

/**
 * Lets `seconds` pass for every bolt. One that hits stone sticks in it, a little way in; one that hits anything else falls
 * from it, and lies where it lands. Each hit is told to `hits`.
 */
export function flyBolts(quarrels: Quarrels, seconds: number, cast: Cast, hits: Pick<Hits, 'targets' | 'tell'>): void {
  const steps = Math.max(1, Math.ceil(seconds / FLIGHT_STEP));
  const dt = seconds / steps;
  const lost = new Set<Bolt>();
  for (const bolt of quarrels.bolts) {
    if (bolt.state === 'stuck' || bolt.state === 'lying') continue;
    for (let i = 0; i < steps && (bolt.state === 'flying' || bolt.state === 'falling'); i++) {
      bolt.age += dt;
      // Exact for a steady pull: the path is a parabola through each step.
      const move = { x: bolt.velocity.x * dt, y: bolt.velocity.y * dt - 0.5 * GRAVITY * dt * dt, z: bolt.velocity.z * dt };
      const far = length(move);
      const way = unit(move);
      const met = far > 0 ? firstMet(cast, bolt.state === 'flying' ? hits.targets : [], bolt.at, way, far) : undefined;
      if (!met) {
        bolt.at = add(bolt.at, move);
        bolt.velocity = { ...bolt.velocity, y: bolt.velocity.y - GRAVITY * dt };
        if (bolt.at.y < LOWEST || (bolt.state === 'flying' && bolt.age > LONGEST_FLIGHT)) {
          lost.add(bolt);
          break;
        }
        continue;
      }
      // Where it met, and its pace then, which is near enough the pace through the step.
      const share = met.distance / far;
      const velocity = { ...bolt.velocity, y: bolt.velocity.y - GRAVITY * dt * share };
      const point = add(bolt.at, move, share);
      if (bolt.state === 'falling') {
        // A falling bolt lies down on what it lands on, along its fall.
        bolt.at = point;
        bolt.velocity = unit({ x: velocity.x, y: 0, z: velocity.z });
        if (length(bolt.velocity) === 0) bolt.velocity = { x: 1, y: 0, z: 0 };
        bolt.state = 'lying';
        break;
      }
      const speed = length(velocity);
      const pointing = unit(velocity);
      hits.tell(met.target, point, { way: pointing, speed, normal: met.normal, by: 'player' });
      if (met.target === STONE) {
        bolt.at = add(point, pointing, BOLT_BITE);
        bolt.velocity = pointing;
        bolt.state = 'stuck';
      } else {
        // It glances off, and drops.
        bolt.at = add(point, pointing, -0.02);
        bolt.velocity = { x: -velocity.x * 0.05, y: 0, z: -velocity.z * 0.05 };
        bolt.state = 'falling';
        continue;
      }
      break;
    }
  }
  if (lost.size) quarrels.bolts.splice(0, quarrels.bolts.length, ...quarrels.bolts.filter((bolt) => !lost.has(bolt)));
}

/** The still bolt nearest along a line within `far` whose shaft passes within `slack` of it, for picking up. */
export function boltAimedAt(quarrels: Quarrels, from: Vec, way: Vec, far: number, slack: number): Bolt | undefined {
  let best: { bolt: Bolt; along: number } | undefined;
  for (const bolt of quarrels.bolts) {
    if (bolt.state !== 'stuck' && bolt.state !== 'lying') continue;
    // The middle of its shaft, a little back from the head.
    const middle = add(bolt.at, bolt.velocity, -0.09);
    const to = { x: middle.x - from.x, y: middle.y - from.y, z: middle.z - from.z };
    const along = dot(to, way);
    if (along < 0 || along > far) continue;
    const off = length(add(to, way, -along));
    if (off <= slack && (!best || along < best.along)) best = { bolt, along };
  }
  return best?.bolt;
}
