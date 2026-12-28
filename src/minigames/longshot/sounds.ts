// What is heard of the long shot (docs/SOUNDS.md): the breath and the heart at the glass, the great string, and the umbrella
// as it opens. With sounds from the others until it has its own.
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { TREADS, type HeardAt } from '../../sounds/ears';
import type { LongRun } from './longshot';

export function createLongShotEars(run: LongRun): (animal: string) => HeardAt[] {
  const rng = createRng(run.range.seed * 23 + 1);
  let [told, beat] = [0, 0];
  return (animal) => {
    const { pitch } = TREADS[animal] ?? TREADS.fox;
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], size = 1, high = 1, more: Partial<HeardAt> = {}) => heard.push({ name, loud: size * (0.95 + 0.1 * rng()), pitch: high, ...more });
    const there = { at: run.range.mark, near: metres(14) };
    for (const { kind, number } of run.happenings) {
      if (number <= told) continue;
      if (kind === 'at the glass') add('breath in', 1, pitch);
      else if (kind === 'loosed') {
        add('bow looses', 1.5, 0.62);
        add('leaves', 0.9, 0.8, { after: 0.1 });
      } else if (kind === 'whisker') add('clean spring', 1, 1.2);
      else if (kind === 'hit') {
        add('bolt in a target', 1.5, 0.8, there);
        add('leaves', 1.6, 1.4, { ...there, after: 0.12 });
        add('rope creaks', 1.2, 0.8, { ...there, after: 0.3 });
      } else if (kind === 'missed') add('leaves', 1.4, 1.2, there);
      else if (kind === 'gasps') add('gasps', 1, pitch);
    }
    told = run.happenings.at(-1)?.number ?? told;
    if (!run.flown && run.glass > 0.6 && run.time >= beat) {
      add('heart beats', 0.6 + 0.5 * (1 - run.breath));
      beat = run.time + 0.45 + 0.4 * run.breath;
    }
    return heard;
  };
}
