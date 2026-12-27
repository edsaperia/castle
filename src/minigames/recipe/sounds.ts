// What is heard of the recipe, from what happens to it. Plain data, with no browser.
import type { Vec } from '../../play/vec';
import { createRng } from '../../rng';
import type { HeardAt } from '../../sounds/ears';
import type { RecipeKind, RecipeRun } from './recipe';

/** Listens to one run. Called each picture, it gives what is new. `at` is where the bench is. */
export function createRecipeEars(run: RecipeRun, at: Vec): () => HeardAt[] {
  const rng = createRng(run.seed * 37 + 1);
  let told = 0;
  return () => {
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], loud: number, pitch: number, after?: number) => heard.push({ name, at, loud: loud * (0.92 + 0.16 * rng()), pitch: pitch * (0.97 + 0.06 * rng()), ...(after !== undefined && { after }) });
    for (const { number, kind, bottle = 0 } of run.happenings) {
      if (number <= told) continue;
      told = number;
      // Each bottle clinks on its own note.
      const note = 1.2 + 0.12 * bottle;
      const SOUNDS: Readonly<Record<RecipeKind, () => void>> = {
        taken: () => add('taken', 0.4, note),
        racked: () => add('put down', 0.7, note * 1.2),
        'put back': () => add('put down', 0.5, note),
        'not full': () => add('put down', 0.6, 0.8),
        poured: () => run.rack.forEach((_, k) => add('taken', 0.4, 0.9 + 0.1 * k, 0.12 * k)),
        // One note for each right one, higher for one in its place.
        smoke: () => run.tries.at(-1)!.smoke.filter((one) => one !== 'none').forEach((one, k) => add('clean spring', 0.5, one === 'gold' ? 1.5 : 1, 0.09 * k)),
        helped: () => add('put down', 0.8, note),
        right: () => add('bow winds', 0.8, 1.3),
        gold: () => add('clean spring', 1.2, 1.6),
      };
      SOUNDS[kind]();
    }
    return heard;
  };
}
