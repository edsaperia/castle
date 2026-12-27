// What is heard of the glide (docs/SOUNDS.md), from what happens in it, with sounds that there are already: rings in a row
// each a step higher, wingbeats, stone brushed, and the landing. Plain data.
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { TREADS, type HeardAt } from '../../sounds/ears';
import type { GlideKind, GlideRun } from './glide';

/** Steps of a scale without a wrong note in it, for each ring in a row through its middle, as shares of the first's pitch. */
const RISES = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2] as const;

/** Listens to one run. Called each picture with who flies, it gives what is new. */
export function createGlideEars(run: GlideRun): (animal: string) => HeardAt[] {
  const rng = createRng(run.glide.course.seed * 19 + 1);
  const vary = (by: number) => 1 + by * (2 * rng() - 1);
  let told = 0;
  let row = 0;
  return (animal) => {
    const { loud, pitch } = TREADS[animal] ?? TREADS.bat;
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], size = 1, high = 1, more: Partial<HeardAt> = {}) => heard.push({ name, loud: size * vary(0.08), pitch: high * vary(0.01), ...more });
    const SOUNDS: Readonly<Partial<Record<GlideKind, () => void>>> = {
      middle() { add('clean spring', 1.1, RISES[Math.min(row++, RISES.length - 1)]); },
      through() {
        row = 0;
        add('clean spring', 0.5, 0.85);
      },
      missed() {
        row = 0;
        add('leaves', 0.8, 0.8);
      },
      flap: () => add('leap', 1.3 * loud, 0.7 * pitch),
      'no flap': () => add('paws scrabble', 0.4 * loud, pitch),
      'flap back': () => add('taken', 0.6, 1.3),
      dive: () => add('breath in', 0.8, 0.8),
      gust: () => add('leaves', 1.2, 0.6),
      brush() {
        row = 0;
        add('paws scrabble', loud, pitch);
        add('stone breaks', 0.5, 1.2);
      },
      light: () => add('who is there', 0.9, 1, { near: metres(20) }),
      lands: () => add('landing', loud, pitch),
    };
    for (const { kind, number } of run.happenings) if (number > told) SOUNDS[kind]?.();
    told = run.happenings.at(-1)?.number ?? told;
    return heard;
  };
}
