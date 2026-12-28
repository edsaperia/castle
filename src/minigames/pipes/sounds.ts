// What is heard of the pipes, from what happens to them. The water that runs out at the goose, and the fountain's, are the
// castle's own (src/castle/toHear.ts). Plain data, with no browser.
import type { HeardAt } from '../../sounds/ears';
import { createRng } from '../../rng';
import type { PipesKind, PipesRun } from './pipes';

type At = { readonly x: number; readonly y: number; readonly z: number };
/** `squareAt` is where a square of the panel is. */
export function createPipesEars(run: PipesRun, whereIs: (square: number) => At): () => HeardAt[] {
  const rng = createRng(run.course.seed * 37 + 5);
  let told = 0;
  return () => {
    const heard: HeardAt[] = [];
    for (const { number, kind, square = 0 } of run.happenings) {
      if (number <= told) continue;
      told = number;
      const add = (name: HeardAt['name'], loud: number, pitch: number, after?: number) => heard.push({ name, at: whereIs(square), loud: loud * (0.92 + 0.16 * rng()), pitch: pitch * (0.98 + 0.04 * rng()), ...(after !== undefined && { after }) });
      const how = run.flow.squares.indexOf(square);
      const SOUNDS: Readonly<Record<PipesKind, () => void>> = {
        // Copper on copper, and its collar home.
        turned: () => { add('bow winds', 0.35, 1.8); add('hook bites', 0.5, 1.2, 0.1); },
        'nothing there': () => add('claws', 0.6, 1.2),
        // It fills, and the note goes up as a jug's does.
        further: () => add('put down', 0.35, 1.1 + 0.09 * how),
        'runs out': () => { add('put down', 0.6, 0.7); add('board creaks', 0.4, 1.6, 0.08); },
        helped: () => add('hook bites', 0.7, 0.9),
        goose: () => { add('clean spring', 0.9, 1.2); add('put down', 0.8, 0.6); },
        dry: () => add('breath out', 0.8, 0.8),
      };
      SOUNDS[kind]();
    }
    return heard;
  };
}
