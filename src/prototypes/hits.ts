// What a shot can hit besides stone. A crossbow bolt (the player-abilities prototype) flies along a ray; anything that can
// be struck, such as a guard, is a target here. The shooter finds how far the stone is along the ray, asks every target
// for its own nearest hit within that, and strikes the nearest.
//
// Places are in the drawing's coordinates, in grid units, y up, as the player's are.

export interface Ray {
  readonly from: { readonly x: number; readonly y: number; readonly z: number };
  /** A unit vector. */
  readonly way: { readonly x: number; readonly y: number; readonly z: number };
}

export interface Target {
  /** How far along the ray it is first hit, if it is hit within `far`. */
  hitAlong(ray: Ray, far: number): number | undefined;
  /** It has been hit, `along` the ray. */
  strike(ray: Ray, along: number): void;
}

export interface Targets {
  /** Gives back a way to take it away again. */
  add(target: Target): () => void;
  /** Strikes the nearest target within `far` (the stone's distance), and says how far it was; undefined if none. */
  shoot(ray: Ray, far: number): number | undefined;
}

export function createTargets(): Targets {
  const targets = new Set<Target>();
  return {
    add(target) {
      targets.add(target);
      return () => targets.delete(target);
    },
    shoot(ray, far) {
      let [nearest, hit] = [far, undefined as Target | undefined];
      for (const target of targets) {
        const along = target.hitAlong(ray, nearest);
        if (along !== undefined && along <= nearest) [nearest, hit] = [along, target];
      }
      hit?.strike(ray, nearest);
      return hit && nearest;
    },
  };
}

/** The one list of targets on the page. */
export const TARGETS: Targets = createTargets();
