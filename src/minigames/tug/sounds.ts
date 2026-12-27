// What is heard of Dog's tug (docs/SOUNDS.md), from what happens in it, with sounds there are already. Plain data.
import { createRng } from '../../rng';
import type { HeardAt } from '../../sounds/ears';
import type { TugKind, TugRun } from './tug';

export function createTugEars(run: TugRun): (animal: string) => HeardAt[] {
  const rng = createRng(run.round * 31 + 7);
  let told = -1;
  let scraped = 0;
  return () => {
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], loud = 1, pitch = 1, after?: number) => heard.push({ name, loud: loud * (0.92 + 0.16 * rng()), pitch: pitch * (0.96 + 0.08 * rng()), ...(after !== undefined && { after }) });
    const SOUNDS: Readonly<Partial<Record<TugKind, () => void>>> = {
      'digs in': () => add('paws scrabble', 0.9, 0.8),
      'wound up': () => add('clean spring', 0.7, 1.3),
      heaves: () => { add('strains', 1); add('rope creaks', 0.9, 1.2); add('leap', 0.7, 0.8); },
      tells: () => add('guard grumbles', 0.8, 1.1),
      pulls: () => { add('strains', 1.2, 0.7); add('rope creaks', 1.1, 0.7); },
      holds: () => add('clean spring', 0.6, 1.6),
      dragged: () => { add('paws scrabble', 1.3, 1.2); add('gasps', 0.8); },
      slips: () => { add('paws scrabble', 1.1, 1.4); add('sack lands', 0.7, 0.9); },
      jerked: () => { add('paws scrabble', 1.2, 1.2); add('sack lands', 0.8, 0.8); },
      'over the line': () => add('clean spring', 1.1, 2),
      furious: () => add('guard shouts', 1.1),
      'held on': () => add('breath out', 1),
      flies: () => { add('leap', 1.3, 1.2); add('gasps', 1, 0.8); },
      crash() {
        add('stone breaks', 2, 0.5);
        add('sack lands', 2, 0.4);
        add('armour lands', 1.5, 0.9, 0.05);
        add('board creaks', 1.4, 0.6);
        for (const [after, pitch] of [[0.22, 0.6], [0.38, 0.8], [0.6, 0.95], [0.9, 0.8]]) add('stone lands', 1.3 - after, pitch, after);
        add('lid rings', 0.8, 0.8, 0.9);
        add('guard groans', 0.9, 1, 1.3);
        add('clean spring', 1, 2, 0.5);
      },
    };
    for (const { kind, number } of run.happenings) if (number > told) SOUNDS[kind]?.();
    told = run.happenings.at(-1)?.number ?? told;
    if ((run.phase === 'pulls' || run.phase === 'heaves all') && run.time - scraped > 0.13) { scraped = run.time; add('paws scrabble', 0.8, 1); }
    return heard;
  };
}
