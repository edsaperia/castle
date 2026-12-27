// What is heard of the drop: wings, the thing let go, and where it comes down.
import type { HeardAt } from '../../sounds/ears';
import { TREADS } from '../../sounds/ears';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { DropRun } from './drop';
import type { ThingName } from './things';

const ON_THE_FLOOR: Readonly<Record<ThingName, readonly [name: HeardAt['name'], loud: number, pitch: number]>> = {
  key: ['armour clinks', 1.3, 1.5], rope: ['rope falls', 1, 1], ham: ['sack lands', 1, 1.15], flowerpot: ['vase breaks', 0.9, 0.9], flour: ['sack lands', 0.9, 0.9],
};
/** A wingbeat is heard so often. */
const BEATS = 1.25;

export function createDropEars(run: DropRun): (animal: string) => HeardAt[] {
  const rng = createRng(run.drop.seed * 29 + 1);
  let [told, beat] = [0, 0];
  return (animal) => {
    const { loud, pitch } = TREADS[animal] ?? TREADS.bat;
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], size = 1, high = 1, more: Partial<HeardAt> = {}) => heard.push({ name, loud: size * (0.94 + 0.12 * rng()), pitch: high * (0.99 + 0.02 * rng()), ...more });
    if (Math.floor(run.time / BEATS) > beat) {
      beat = Math.floor(run.time / BEATS);
      add('leap', 0.6 * loud, 0.75 * pitch);
    }
    for (const { kind, number, thing, where, guard } of run.happenings) {
      if (number <= told) continue;
      const there = where && { at: where, near: metres(8) };
      if (kind === 'lets go') add('breath out', 0.6 * loud, pitch);
      else if (kind === 'caught') {
        add('taken', 1, 1.1, there);
        add('clean spring', 0.8, 1.2);
      } else if (kind === 'knocked') {
        add('bolt in a target', 1.1, 1.3, there);
        add('guard groans', 0.9, 1, there);
        if (thing!.name === 'flowerpot') add('vase breaks', 0.7, 1.1, there);
      } else if (kind === 'missed' || kind === 'beside') {
        const [name, size, high] = ON_THE_FLOOR[thing!.name];
        add(name, size, high, there);
      } else if (kind === 'looks up') add('who is there', 0.7, 1, { at: run.guards[guard!].at, near: metres(8) });
      else if (kind === 'draught') add('leaves', 0.8, 0.7);
    }
    told = run.happenings.at(-1)?.number ?? told;
    return heard;
  };
}
