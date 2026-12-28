// What is heard of Dog's topple (docs/SOUNDS.md), from what happens in it, with sounds there are already: each fall louder
// than the last and a step higher, with what comes off it. Plain data.
import { woundUpSound } from '../windUp';
import { againSounds } from '../again';
import { createRng } from '../../rng';
import type { HeardAt } from '../../sounds/ears';
import type { ToppleKind, ToppleRun } from './run';

const SCRABBLES = 0.16;
/** Each that comes down in a run is a step up this scale. */
const RISES = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3] as const;

export function createToppleEars(run: ToppleRun): (animal: string) => HeardAt[] {
  const rng = createRng(run.laid.entry * 31 + run.laid.pieces.length);
  let told = -1;
  let scrabbled = 0;
  return () => {
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], loud = 1, pitch = 1, after?: number) => heard.push({ name, loud: loud * (0.92 + 0.16 * rng()), pitch: pitch * (0.97 + 0.06 * rng()), ...(after !== undefined && { after }) });
    const SOUNDS: Readonly<Partial<Record<ToppleKind, () => void>>> = {
      walk: () => add('step on stone', 0.8),
      turn: () => add('paws scrabble', 0.7, 0.8),
      'wound up': () => woundUpSound(add, run.force),
      goes: () => add('leap', 1.1, 0.7),
      strikes() {
        add('sack lands', 1.4, 0.6);
        add('board creaks', 1.3, 0.8);
      },
      lands() {
        const { cascade } = run.falling!;
        const loud = 1 + Math.min(1, run.count * 0.12);
        const { kind } = run.pieces[cascade.falls[run.count - 1].piece];
        if (kind === 'armour') {
          add('armour lands', 1.3 * loud);
          add('armour clinks', 0.8, 1, 0.18);
        } else if (kind === 'bookcase') {
          add('sack lands', 1.6 * loud, 0.5);
          for (const after of [0.06, 0.13, 0.22, 0.34]) add('put down', 1 - after, 0.8 + rng() * 0.5, after);
        } else {
          add('stone breaks', 1.6 * loud, 0.55);
          for (const after of [0.1, 0.24, 0.42]) add('stone lands', 1.2 - after, 0.6 + after, after);
        }
        add('clean spring', 0.7, RISES[Math.min(run.count - 1, RISES.length - 1)]);
      },
      rocks: () => add('board creaks', 1, 1.1),
      face: () => add('armour clinks', 0.9, 0.7),
      thud: () => add('sack lands', 1, 0.6),
      barricade: () => { add('sack lands', 1.3, 0.5); add('board creaks', 1.2, 0.7); },
      held: () => add('board creaks', 1.4, 0.6),
      short: () => add('breath out', 0.7),
      burst() {
        add('stone breaks', 2, 0.45);
        add('sack lands', 2, 0.4);
        add('board creaks', 1.4, 0.6);
        for (const [after, pitch] of [[0.2, 0.6], [0.34, 0.75], [0.5, 0.9], [0.8, 0.8]]) add('stone lands', 1.4 - after, pitch, after);
        add('lid rings', 0.6, 0.8, 1.1);
        add('clean spring', 1.1, 2, 0.5);
      },
      ...againSounds(add, 0.8),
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
