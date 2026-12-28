// What is heard of the steady paw (docs/SOUNDS.md): his breath, which is what it is played by, the ring on the wire, and
// the heart as he comes near to waking. With sounds from the others until it has its own.
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { Vec } from '../../play/vec';
import type { HeardAt } from '../../sounds/ears';
import type { PawRun } from './paw';
import type { Table } from './place';

/** The heart is heard once he is this near to stirring, and beats this often. */
const HEART = { from: 0.45, every: 0.55 } as const;

export function createPawEars(run: PawRun, hook: Vec, takes?: Table['takes']): () => HeardAt[] {
  const rng = createRng(run.round * 97 + 5);
  const there = { at: hook, near: metres(3) };
  let [told, beat] = [0, 0];
  return () => {
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], size = 1, high = 1, more: Partial<HeardAt> = there) => heard.push({ name, loud: size * (0.95 + 0.1 * rng()), pitch: high * (0.98 + 0.04 * rng()), ...more });
    for (const { kind, number } of run.happenings) {
      if (number <= told) continue;
      if (kind === 'breathes') {
        add('breath in', 2, 0.62);
        add('breath out', 1.8, 0.55, { ...there, after: 0.75 });
      } else if (kind === 'lifted') add('armour clinks', 0.25, 2);
      else if (kind === 'new dip') add('put down', 0.8, 1.6);
      else if (kind === 'whisker') add('clean spring', 1, 1.2);
      else if (kind === 'clinked') {
        add(takes === 'bell' ? 'bell rings' : 'armour clinks', takes === 'bell' ? 0.16 : 1.4, takes === 'bell' ? 2.6 : 1.5);
        // And he is heard to mind.
        if (takes === 'bell') add('guard grumbles', 0.5, 1, { ...there, after: 0.3 });
      }
      else if (kind === 'stirred') add('guard mutters', 1);
      else if (kind === 'free') {
        add('taken', 1.2, 1.1);
        add('armour clinks', 0.7, 1.8, { ...there, after: 0.15 });
      }
    }
    told = run.happenings.at(-1)?.number ?? told;
    if (run.roused > HEART.from && run.time >= beat && !run.isFree) {
      add('heart beats', 0.5 + run.roused, 1, {});
      beat = run.time + HEART.every;
    }
    return heard;
  };
}
