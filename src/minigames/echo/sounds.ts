// What is heard of the echo, with sounds that there were already. What hangs rings high and what stands rings low, so that
// the ear can keep them as well as the eye.
import type { HeardAt } from '../../sounds/ears';
import type { EchoRun } from './echo';

const STEPS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const pitchOf = (run: number) => 2 ** (STEPS[Math.min(STEPS.length, Math.max(1, run)) - 1] / 12);

export function createEchoEars(run: EchoRun): (animal: string) => HeardAt[] {
  let told = 0;
  return () => {
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], loud = 1, pitch = 1) => heard.push({ name, loud, pitch });
    for (const { kind, number, hangs, run: row = 1, isClose } of run.happenings) {
      if (number <= told) continue;
      if (kind === 'rises') add('leap', 0.8, 0.8);
      else if (kind === 'cries') add('breath out', 0.7, 2);
      else if (kind === 'rings') add('clean spring', 0.8, hangs ? 1.5 : 0.75);
      else if (kind === 'nears') add('clean spring', 0.3, 2);
      else if (kind === 'dips' || kind === 'climbs') add('leaves', 0.35, kind === 'dips' ? 0.8 : 1.1);
      else if (kind === 'past') add('clean spring', isClose ? 0.7 : 0.4, pitchOf(row) * 0.75);
      else if (kind === 'brushes') add('paws scrabble', 1, hangs ? 1.4 : 0.8);
      else if (kind === 'all past') add('taken', 1, 0.9);
    }
    told = run.happenings.at(-1)?.number ?? told;
    return heard;
  };
}
