// The ropes that somebody has left in a castle: one thing, whoever left it and whoever comes to it. It has two ends, and
// what it is good for follows from how it lies. Whoever leaves one says where; it is drawn by the castle's `ropes` feature,
// climbed by `climbing.ts`, and stays as it was left until the castle begins anew. Plain data, in the drawing's
// coordinates: up is y.
import { metres } from '../scale';
import type { Vec } from '../play/vec';

/** What holds an end. */
export interface RopeEnd { readonly at: Vec; readonly by: 'hook' | 'nothing' }
/** Where somebody stands who gets on it, or off. */
export interface Stands { readonly top: Vec; readonly foot: Vec }
export interface CastleRope {
  readonly id: number;
  /** The higher first. */
  readonly ends: readonly [RopeEnd, RopeEnd];
  /** For one that goes up a wall. */
  readonly stands?: Stands;
}
/** Hung by one end, it is a way up and down; tight and level, something to walk along; tight and sloping, to slide down. */
export type Lie = 'hangs' | 'level' | 'slopes';

export interface Ropes {
  /** Counts up with each change, for those who need only know that there was one. */
  readonly version: number;
  readonly all: readonly CastleRope[];
  leave(rope: Omit<CastleRope, 'id'>): CastleRope;
  /** Takes one up again. */
  take(id: number): void;
  clear(): void;
  /** Somebody is on one of them, here, and it gives under them; or nobody is. */
  bend(id: number, at: Vec | undefined): void;
  readonly bent: { readonly id: number; readonly at: Vec } | undefined;
}

export function createRopes(): Ropes {
  let all: readonly CastleRope[] = [];
  let [version, last] = [0, 0];
  let bent: Ropes['bent'];
  return {
    get version() { return version; },
    get all() { return all; },
    leave(rope) {
      const { ends: [a, b] } = rope;
      const left = { ...rope, ends: a.at.y >= b.at.y ? [a, b] as const : [b, a] as const, id: ++last };
      all = [...all, left];
      version++;
      return left;
    },
    take(id) {
      const kept = all.filter((one) => one.id !== id);
      if (kept.length === all.length) return;
      all = kept;
      version++;
    },
    get bent() { return bent; },
    bend(id, at) {
      if (!at && !bent) return;
      bent = at && { id, at };
      version++;
    },
    clear() {
      bent = undefined;
      if (all.length === 0) return;
      all = [];
      version++;
    },
  };
}

/** No steeper than this, up over along, it is walked: about 10°. */
const WALKED = 0.18;
/** Nobody walks or balances along one longer than this, across the level, which is Bat's longest: it is for riding down (#276). */
export const LONGEST_WALKED = metres(16);
export function lieOf({ ends: [{ at: a, by }, { at: b, by: lower }] }: Pick<CastleRope, 'ends'>): Lie {
  if (by === 'nothing' || lower === 'nothing') return 'hangs';
  const across = Math.hypot(a.x - b.x, a.z - b.z);
  return across <= LONGEST_WALKED && a.y - b.y <= WALKED * across ? 'level' : 'slopes';
}

/** Whether two are the same rope, by where their ends are. */
export const isSameRope = ({ ends }: Pick<CastleRope, 'ends'>, { ends: others }: Pick<CastleRope, 'ends'>): boolean =>
  ends.every(({ at }) => others.some((end) => Math.hypot(end.at.x - at.x, end.at.y - at.y, end.at.z - at.z) < 0.05));

/** The nearest rope that somebody can get on where they stand, at its foot or its top: one that hangs, unless another lie is asked for. */
export function ropeAt(ropes: Pick<Ropes, 'all'>, at: Vec, end: keyof Stands, reach: number, high: number, lie: Lie = 'hangs'): CastleRope | undefined {
  let [found, nearest]: [CastleRope | undefined, number] = [undefined, reach];
  for (const rope of ropes.all) {
    const stand = rope.stands?.[end];
    if (!stand || lieOf(rope) !== lie || Math.abs(stand.y - at.y) > high) continue;
    const far = Math.hypot(stand.x - at.x, stand.z - at.z);
    if (far <= nearest) [found, nearest] = [rope, far];
  }
  return found;
}
