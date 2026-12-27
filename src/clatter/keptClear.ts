// What a scene past the guards needs clear of things that can fall (#158, #163): the way past them, where one waits, and the
// lines that the guards walk. The scene is found with nothing standing there, so whatever does would be in its way.
import type { Watch } from '../minigames/evade/place';
import { metres } from '../scale';

export interface Kept { readonly x: number; readonly y: number; readonly z: number }

/** Places a metre apart or nearer, all along whatever a scene past the guards uses. */
export function keptClear({ way, hides, guards }: Pick<Watch, 'way' | 'hides' | 'guards'>): Kept[] {
  const along = (from: Kept, to: Kept): Kept[] => {
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / metres(1)));
    return Array.from({ length: steps + 1 }, (_, i) => {
      const share = i / steps;
      return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, z: from.z + (to.z - from.z) * share };
    });
  };
  return [...way.flatMap((at, i) => (i ? along(way[i - 1], at) : [at])), ...hides, ...guards.flatMap(({ posts: [a, b] }) => along(a, b))];
}
