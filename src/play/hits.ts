// What a bolt can hit besides the castle, and who is told when it hits something. Another part of the game (the guards,
// say) adds its targets and listens:
//
//   const stop = hits.onHit((target, point, hit) => { if (target.name === 'guard 3') stun(); });
//   const remove = hits.addTarget(capsuleTarget('guard 3', () => guard.feet, metres(0.3), metres(1.8)));
import type { Vec } from './vec';

/** Anything a bolt can hit that is not part of the castle's stone. */
export interface Target {
  readonly name: string;
  /** How far along the line from `from` in the direction `way` (of length 1) it is first met, if within `far`. */
  hitBy(from: Vec, way: Vec, far: number): number | undefined;
}

/** The castle itself: its stone, its furniture and its land. */
export const STONE: Target = { name: 'stone', hitBy: () => undefined };

/** What is known of a hit. */
export interface HitEvent {
  /** Which way the bolt was going, as a direction of length 1, and how fast, in grid units a second. */
  way: Vec;
  speed: number;
  /** The surface's normal where it was hit, facing back at the bolt. Only the castle's stone has one. */
  normal: Vec | undefined;
  /** What shot it: the player, for now. */
  by: 'player';
}

export type HitListener = (target: Target, point: Vec, hit: HitEvent) => void;

export interface Hits {
  /** Tells `listener` of every hit from now on, until the function it gives back is called. */
  onHit(listener: HitListener): () => void;
  /** Lets bolts hit `target` from now on, until the function it gives back is called. */
  addTarget(target: Target): () => void;
  readonly targets: readonly Target[];
  /** Tells every listener. One that throws does not stop the others. */
  tell(target: Target, point: Vec, hit: HitEvent): void;
}

export function createHits(): Hits {
  const listeners = new Set<HitListener>();
  let targets: Target[] = [];
  return {
    get targets() { return targets; },
    onHit(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    addTarget(target) {
      targets = [...targets, target];
      return () => { targets = targets.filter((one) => one !== target); };
    },
    tell(target, point, hit) {
      for (const listener of listeners) {
        try {
          listener(target, point, hit);
        } catch (error) {
          console.error(error);
        }
      }
    },
  };
}

/** The page's own: every bolt in this page is told to these. */
export const hits = createHits();

/**
 * An upright capsule, as a body is: a cylinder of `radius` from the feet up to `height`, with round ends inside that height.
 * `feet` is asked at each hit, so it can move.
 */
export function capsuleTarget(name: string, feet: () => Vec, radius: number, height: number): Target {
  return {
    name,
    hitBy(from, way, far) {
      const base = feet();
      const [low, high] = [base.y + radius, base.y + height - radius];
      // The nearest point on the line to the capsule's spine, found as the nearest between two segments.
      const [ox, oy, oz] = [from.x - base.x, from.y, from.z - base.z];
      let best: number | undefined;
      // The round ends.
      for (const y of [low, high]) {
        const t = sphereHit(ox, oy - y, oz, way, radius);
        if (t !== undefined && t <= far && (best === undefined || t < best)) best = t;
      }
      // The upright side: a circle in plan, between the ends.
      const a = way.x * way.x + way.z * way.z;
      if (a > 1e-12) {
        const b = ox * way.x + oz * way.z;
        const c = ox * ox + oz * oz - radius * radius;
        const d = b * b - a * c;
        if (d >= 0) {
          const t = (-b - Math.sqrt(d)) / a;
          const y = oy + way.y * t;
          if (t >= 0 && t <= far && y >= low && y <= high && (best === undefined || t < best)) best = t;
        }
      }
      return best;
    },
  };
}

/** Where a line from a point, relative to a sphere's middle, first meets it. */
export function sphereHit(ox: number, oy: number, oz: number, way: Vec, radius: number): number | undefined {
  const b = ox * way.x + oy * way.y + oz * way.z;
  const c = ox * ox + oy * oy + oz * oz - radius * radius;
  const d = b * b - c;
  if (d < 0) return undefined;
  const t = -b - Math.sqrt(d);
  if (t >= 0) return t;
  // Starting inside, it is met at once.
  return c <= 0 ? 0 : undefined;
}
