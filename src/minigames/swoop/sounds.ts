// What is heard of the swoop, with sounds that there were already: a breath as each candle goes out, a step higher with each
// one after another, and his wings.
import type { HeardAt } from '../../sounds/ears';
import type { SwoopRun } from './swoop';

/** A step of the scale for each in a row. */
const STEPS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19];
const pitchOf = (run: number) => 2 ** (STEPS[Math.min(STEPS.length, Math.max(1, run)) - 1] / 12);

export function createSwoopEars(run: SwoopRun): (animal: string) => HeardAt[] {
  let told = 0;
  return () => {
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], loud = 1, pitch = 1) => heard.push({ name, loud, pitch });
    for (const { kind, number, run: row = 1 } of run.happenings) {
      if (number <= told) continue;
      if (kind === 'on the line') add('clean spring', 0.35, pitchOf(row));
      else if (kind === 'sets off') add('leap', 0.9, 0.7);
      else if (kind === 'out') { add('flame goes out', 0.9, 1); add('clean spring', 0.7, pitchOf(row) * 0.75); }
      else if (kind === 'flickers') add('paws scrabble', 0.5, 1.2);
      else if (kind === 'rolls') add('leap', 0.7, 1.2);
      else if (kind === 'opens') add('clean spring', 0.6, pitchOf(row) * 0.75);
      else if (kind === 'loop') add('leaves', 0.7, 1.1);
      else if (kind === 'all out') add('taken', 1, 0.9);
      else if (kind === 'out of breath') add('breath out', 0.8, 1);
    }
    told = run.happenings.at(-1)?.number ?? told;
    return heard;
  };
}
