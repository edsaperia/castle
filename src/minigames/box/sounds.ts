// What is heard of the puzzle box, from what happens to it. Plain data, with no browser.
import type { Vec } from '../../play/vec';
import { createRng } from '../../rng';
import type { HeardAt } from '../../sounds/ears';
import type { BoxKind, BoxRun } from './box';

/** Listens to one run. Called each picture, it gives what is new. `at` is where the box is. */
export function createBoxEars(run: BoxRun, at: Vec): () => HeardAt[] {
  const rng = createRng(run.seed * 23 + 5);
  let [told, back] = [0, 0];
  return () => {
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], loud: number, pitch: number, after?: number) => heard.push({ name, at, loud: loud * (0.92 + 0.16 * rng()), pitch: pitch * (0.97 + 0.06 * rng()), ...(after !== undefined && { after }) });
    for (const { number, kind, bolt = 0 } of run.happenings) {
      if (number <= told) continue;
      told = number;
      const size = run.lid.bolts[bolt].long === 2 ? 1.2 : 1;
      const SOUNDS: Readonly<Record<BoxKind, () => void>> = {
        taken: () => add('claws', 0.5, 1.4 * size),
        'put back': () => add('claws', 0.4, 1.1 * size),
        // A click for every square it goes over.
        square: () => add('bow is ready', 0.35, 1.5 * size),
        knocks: () => add('put down', 0.7, 1.2 * size),
        settles: () => add('bow is ready', 0.8, 0.95 * size),
        shows: () => add('clean spring', 0.5, 1.3),
        free: () => add('bow winds', 0.6, 1.6),
        out: () => add('hook bites', 1.3, 0.7),
        'draws back': () => add('bow is ready', 0.9, 0.85 + 0.06 * back++),
        opens: () => add('board creaks', 0.8, 1.3),
        open: () => add('clean spring', 1, 1.5),
      };
      SOUNDS[kind]();
    }
    return heard;
  };
}
