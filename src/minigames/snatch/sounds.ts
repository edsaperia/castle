// What is heard of the snatch: wings, a swoop, the keys off their hook, and the lock.
import { createRng } from '../../rng';
import { TREADS, type HeardAt } from '../../sounds/ears';
import type { SnatchRun } from './snatch';

/** A wingbeat is heard so often. */
const BEATS = 1.1;

export function createSnatchEars(run: SnatchRun): (animal: string) => HeardAt[] {
  const rng = createRng(run.snatch.seed * 29 + 3);
  let [told, beat] = [0, 0];
  return (animal) => {
    const { loud, pitch } = TREADS[animal] ?? TREADS.bat;
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], size = 1, high = 1) => heard.push({ name, loud: size * (0.94 + 0.12 * rng()), pitch: high * (0.99 + 0.02 * rng()) });
    if (Math.floor(run.time / BEATS) > beat) {
      beat = Math.floor(run.time / BEATS);
      add('leap', 0.45 * loud, 0.8 * pitch);
    }
    for (const { kind, number } of run.happenings) {
      if (number <= told) continue;
      if (kind === 'swoops') add('leap', 0.8 * loud, 1.1 * pitch);
      else if (kind === 'takes the keys') { add('armour clinks', 0.7, 1.7); add('clean spring', 0.7, 1.2); }
      else if (kind === 'turns the key') { add('armour clinks', 0.8, 1.2); add('clean spring', 0.8, 1.3); }
    }
    told = run.happenings.at(-1)?.number ?? told;
    return heard;
  };
}
