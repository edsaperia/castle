// Who is told when a bolt hits something, and an upright body that bolts can hit. What can be hit besides stone is in
// the shared list of targets (src/prototypes/hits.ts, agreed with the guards): a bolt asks it at each step of its flight,
// and the target it hits is struck there. Anything else that cares listens here:
//
//   const stop = hits.onHit((struck, point, hit) => { if (struck === 'stone') chips(point, hit.normal); });
//   const remove = TARGETS.add(capsuleTarget(() => guard.feet, metres(0.3), metres(1.8), () => stun(guard)));
import { createTargets, TARGETS, type Target, type Targets } from '../prototypes/hits';
import type { Vec } from './vec';

/** What a bolt hit: the castle itself (its stone, its furniture and its land), or one of the targets. */
export type Struck = 'stone' | 'target';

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

export type HitListener = (struck: Struck, point: Vec, hit: HitEvent) => void;

export interface Hits {
  /** The targets bolts can hit besides stone. */
  readonly targets: Pick<Targets, 'shoot'>;
  /** Tells `listener` of every hit from now on, until the function it gives back is called. */
  onHit(listener: HitListener): () => void;
  /** Tells every listener. One that throws does not stop the others. */
  tell(struck: Struck, point: Vec, hit: HitEvent): void;
}

export function createHits(targets: Pick<Targets, 'shoot'> = createTargets()): Hits {
  const listeners = new Set<HitListener>();
  return {
    targets,
    onHit(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    tell(struck, point, hit) {
      for (const listener of listeners) {
        try {
          listener(struck, point, hit);
        } catch (error) {
          console.error(error);
        }
      }
    },
  };
}

/** The page's own: every bolt in this page hits the page's targets, and is told to these listeners. */
export const hits = createHits(TARGETS);

/**
 * An upright capsule, as a body is: a cylinder of `radius` from the feet up to `height`, with round ends inside that height.
 * `feet` is asked at each shot, so it can move; `strike` is told when it is hit.
 */
export function capsuleTarget(feet: () => Vec, radius: number, height: number, strike: Target['strike'] = () => {}): Target {
  return {
    strike,
    hitAlong({ from, way }, far) {
      const base = feet();
      const [low, high] = [base.y + radius, base.y + height - radius];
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
