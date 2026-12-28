// What is heard on the trap floor, with sounds there are already. Plain data, with no browser.
import { createRng } from '../../rng';
import { TREADS, type HeardAt } from '../../sounds/ears';
import { heardAt } from './floor';
import type { TrapKind, TrapRun } from './trap';

export function createTrapEars(run: TrapRun): (animal: string) => HeardAt[] {
  const rng = createRng(run.floor.seed * 13 + 5);
  let told = 0;
  let locked = 0;
  return (animal) => {
    const { loud, pitch } = TREADS[animal] ?? TREADS.mouse;
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], size = 1, high = 1, after?: number) => heard.push({ name, loud: size * (0.93 + 0.14 * rng()), pitch: high * (0.98 + 0.04 * rng()), ...(after !== undefined && { after }) });
    for (const { number, kind, stone } of run.happenings) {
      if (number <= told) continue;
      told = number;
      const SOUNDS: Readonly<Partial<Record<TrapKind, () => void>>> = {
        steps: () => add('step on stone', loud, pitch),
        // A tap for each false one that is heard.
        chalks: () => { for (let i = 0; i < heardAt(run.floor, stone!); i++) add('bow is ready', 0.4, 1.5, 0.05 + 0.07 * i); },
        pegs: () => add('bolt in a target', 0.5, 1.6),
        unpegs: () => add('taken', 0.5, 1.3),
        carries: () => add('taken', 0.4, 1.5),
        pegged: () => add('put down', 0.4, 1.6),
        far: () => add('put down', 0.4, 0.9),
        falls() {
          add('stone breaks', 1);
          add('gasps', 0.9, 1.4);
          add('stone lands', 0.8, 0.8, 0.7);
        },
        'climbs out': () => add('paws scrabble', 0.8, 1.2),
        shows: () => add('clean spring', 0.6),
        across: () => add('clean spring', 1, 1.5),
        lever: () => add('hook bites', 1.2, 0.6),
        // One after another, each a little higher.
        locks: () => add('bow is ready', 1, 0.7 + 0.03 * locked++),
        locked: () => add('sack lands', 1.2, 0.7),
      };
      SOUNDS[kind]?.();
    }
    return heard;
  };
}
