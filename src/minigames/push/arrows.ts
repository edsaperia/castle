// The arrows on what stands beside the dog, as the page draws them (docs/DEEDS.md): out for a push, in for a pull.
import type { Deed, Place } from '../../deeds/deed';

/** From the middle of the thing, as shares of how far it is from the dog: out beyond it for a push, and in on the dog's side for a pull. */
const [OUT, IN] = [0.35, 0.3];
/** On a computer the stick's keys push as well: Space is for pushing, and E, as a paw, for pulling. */
const KEYS = { push: 'Space', pull: 'KeyE' } as const;

export interface OnThing { readonly id: string; readonly kind: 'push' | 'pull'; /** The dog's place and the thing's, on the floor, and how high it is. */ readonly dog: Place; readonly thing: Place; readonly high: number; /** It is the one before the dog: its key is this one's. */ readonly isAhead: boolean }

export function arrowOn({ id, kind, dog, thing, high, isAhead }: OnThing): Deed {
  const [dx, dz] = [thing.x - dog.x, thing.z - dog.z];
  const to = (share: number): Place => ({ x: thing.x + dx * share, y: thing.y + high, z: thing.z + dz * share });
  const [at, way] = kind === 'push' ? [to(OUT), to(OUT + 1)] : [to(-IN), to(-IN - 1)];
  return { id, at, word: kind === 'push' ? 'Push' : 'Pull', shape: { kind: 'arrow', way }, gesture: { kind: 'hold' }, far: isAhead ? 0.5 : 1, key: KEYS[kind] };
}
