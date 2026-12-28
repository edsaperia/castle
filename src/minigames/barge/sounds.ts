// What is heard of Dog's barge (docs/SOUNDS.md), from what happens in it, with sounds there are already: paws scrabbling,
// crockery, a thud, timber, and a rising note as she is wound up. Plain data.
import { woundUpSound } from '../windUp';
import { againSounds } from '../again';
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
    const add = (name: HeardAt['name'], loud = 1, pitch = 1, after?: number) => heard.push({ name, loud: loud * (0.92 + 0.16 * rng()), pitch: pitch * (0.96 + 0.08 * rng()), ...(after !== undefined && { after }) });
    /** Bits coming down one after another. */
    const patter = (count: number, from: number) => { for (let i = 0; i < count; i++) add('vase chinks', 0.7 - i * 0.07, 1.1 + rng() * 0.6, from + i * 0.09 + rng() * 0.07); };
    const SOUNDS: Readonly<Partial<Record<BargeKind, () => void>>> = {
      'wound up': () => woundUpSound(add, run.force),
      goes: () => add('leap', 1.1, 0.7),
      breaks() {
        // Each one higher than the last, in one charge.
        add('vase breaks', 1.6, 0.8 + 0.12 * run.crash);
        add('glass breaks', 0.8, 0.75 + 0.1 * run.crash);
        add('stone breaks', 0.8, 1.1);
        patter(2 + run.crash, 0.35);
      },
      strikes: () => add('put down', 1.3, 0.55),
      thud: () => add('sack lands', 1.1, 0.6),
      spent: () => add('paws scrabble', 0.8, 0.8),
      held() {
        add('sack lands', 1.3, 0.5);
        add('board creaks', 1.2, 0.7);
      },
      burst() {
        add('stone breaks', 2, 0.5);
        add('stone breaks', 1.5, 0.8, 0.07);
        add('sack lands', 2, 0.4);
        add('board creaks', 1.4, 0.6);
        for (const [after, pitch] of [[0.22, 0.6], [0.36, 0.75], [0.47, 0.9], [0.7, 0.8], [0.95, 1.05]]) add('stone lands', 1.4 - after, pitch, after);
        add('lid rings', 0.6, 0.8, 1.1);
        add('clean spring', 1.1, 2, 0.5);
      },
      ...againSounds(add, 0.5),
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
