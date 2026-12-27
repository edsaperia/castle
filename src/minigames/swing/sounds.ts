// What is heard of the swing, with sounds that there were already: his paws on rope, his wings, and a note for each thing
// joined to the last, a step higher every time. The bell at the end is a small one.
import type { HeardAt } from '../../sounds/ears';
import type { SwingRun } from './swing';

const STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const pitchOf = (run: number) => 2 ** (STEPS[Math.min(STEPS.length, Math.max(1, run)) - 1] / 12);

export function createSwingEars(run: SwingRun): (animal: string) => HeardAt[] {
  let told = 0;
  return () => {
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], loud = 1, pitch = 1) => heard.push({ name, loud, pitch });
    for (const { kind, number, run: row = 1 } of run.happenings) {
      if (number <= told) continue;
      if (kind === 'leaps') add('leap', 0.9, 0.8);
      else if (kind === 'takes') add('paws scrabble', 0.5, 0.8);
      else if (kind === 'lets go') add('leap', 0.8, 1);
      else if (kind === 'joined') add('clean spring', 0.6, pitchOf(row) * 0.75);
      else if (kind === 'turns') add('clean spring', 0.8, pitchOf(row) * 0.75);
      else if (kind === 'misses') add('leaves', 0.8, 0.9);
      else if (kind === 'bell') add('taken', 1, 1.2);
    }
    told = run.happenings.at(-1)?.number ?? told;
    return heard;
  };
}
