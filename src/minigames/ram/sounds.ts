// What is heard of Dog's ram (docs/SOUNDS.md), from what happens in it, with sounds there are already: paws, thuds, timber
// and stones coming down. Plain data.
import { createRng } from '../../rng';
import type { HeardAt } from '../../sounds/ears';
import { woundUpSound } from '../windUp';
import type { Shut } from './place';
import type { RamKind, RamRun } from './ram';

/** Paws scrabble once in so long, in seconds, while she winds up. */
const SCRABBLES = 0.16;

export function createRamEars(run: RamRun, shut: Shut): (animal: string) => HeardAt[] {
  const rng = createRng(run.needs.length * 53 + run.needs[0]);
  let [told, scrabbled] = [-1, 0];
  return () => {
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], loud = 1, pitch = 1, after?: number) => heard.push({ name, loud: loud * (0.92 + 0.16 * rng()), pitch: pitch * (0.96 + 0.08 * rng()), ...(after !== undefined && { after }) });
    const lands = (count: number, loud: number) => { for (let i = 0; i < count; i++) add('stone lands', loud * (1 - i * 0.08), 0.7 + rng() * 0.5, 0.22 + i * 0.08 + rng() * 0.06); };
    const SOUNDS: Readonly<Partial<Record<RamKind, () => void>>> = {
      'wound up': () => woundUpSound(add, run.force),
      goes: () => add('leap', 1, 0.7),
      knocks: () => add(shut === 'door' ? 'board creaks' : 'put down', 1, 0.8),
      holds() {
        add('sack lands', 1.2, 0.6);
        if (shut === 'door') add('board creaks', 1, 0.7);
      },
      gives() {
        add('sack lands', 1.4, 0.5);
        if (shut === 'door') add('board creaks', 1.6, 0.6);
        else {
          add('stone breaks', 1.4, 0.7);
          lands(4, 1);
        }
      },
      loud: () => add('stone breaks', 1.6, 0.5),
      through() {
        add('sack lands', 1.8, 0.4);
        add('stone breaks', 1.7, 0.55);
        if (shut === 'door') add('board creaks', 1.8, 0.5, 0.1);
        else lands(8, 1.3);
        add('clean spring', 1, 2, 0.5);
      },
      slips: () => add('paws scrabble', 1.2, 1.4),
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
