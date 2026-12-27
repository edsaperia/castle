// What is heard of Dog's barge (docs/SOUNDS.md), from what happens in it, with sounds there are already: paws scrabbling,
// crockery, a thud, timber, and a rising note as she is wound up. Plain data.
import { createRng } from '../../rng';
import type { HeardAt } from '../../sounds/ears';
import type { BargeKind, BargeRun } from './run';

/** Paws scrabble on the polished floor once in so long, in seconds, while she winds up. */
const SCRABBLES = 0.16;

export function createBargeEars(run: BargeRun): (animal: string) => HeardAt[] {
  const rng = createRng(run.laid.best.length * 31 + run.laid.start.dog);
  let told = -1;
  let scrabbled = 0;
  return () => {
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], loud = 1, pitch = 1) => heard.push({ name, loud: loud * (0.92 + 0.16 * rng()), pitch: pitch * (0.96 + 0.08 * rng()) });
    const SOUNDS: Readonly<Partial<Record<BargeKind, () => void>>> = {
      'wound up': () => add('clean spring', 0.8, 0.9 + 0.2 * run.force),
      goes: () => add('leap', 1.1, 0.7),
      breaks() {
        // Each one higher than the last, in one charge.
        add('vase breaks', 1.1, 0.85 + 0.12 * run.crash);
        add('stone breaks', 0.5, 1.2);
      },
      strikes: () => add('put down', 1.3, 0.55),
      thud: () => add('sack lands', 1.1, 0.6),
      spent: () => add('paws scrabble', 0.8, 0.8),
      held() {
        add('sack lands', 1.3, 0.5);
        add('board creaks', 1.2, 0.7);
      },
      burst() {
        add('stone breaks', 1.5, 0.6);
        add('stone lands', 1.4, 0.7);
        add('sack lands', 1.4, 0.45);
        add('clean spring', 1.2, 2);
      },
      again: () => add('breath out', 0.7),
      undo: () => add('put down', 0.5, 0.9),
    };
    for (const { kind, number } of run.happenings) if (number > told) SOUNDS[kind]?.();
    told = run.happenings.at(-1)?.number ?? told;
    if (run.wound !== undefined && run.time - scrabbled > SCRABBLES) {
      scrabbled = run.time;
      add('paws scrabble', 0.45 + 0.15 * run.force, 0.9 + 0.15 * run.force);
    }
    return heard;
  };
}
