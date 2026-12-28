// What is heard of Dog's tug (docs/SOUNDS.md), from what happens in it, with sounds there are already. Plain data.
import { createRng } from '../../rng';
import type { HeardAt } from '../../sounds/ears';
import type { TugKind, TugRun } from './tug';

/** What a river is heard doing on the other end, in place of a guard: the sluice in its frame, and then its fall. */
function riverSounds(add: (name: HeardAt['name'], loud?: number, pitch?: number, after?: number) => void): Readonly<Partial<Record<TugKind, () => void>>> {
  return {
    tells: () => add('board creaks', 1.1, 0.6),
    furious: () => { add('board creaks', 1.4, 0.45); add('hook bites', 1, 0.6); },
    flies: () => { add('leap', 1, 1.2); for (let i = 0; i < 9; i++) add('armour lands', 0.4, 1.6 - i * 0.07, i * 0.06); },
    crash: () => { add('stone lands', 1.6, 0.5); add('sack lands', 1.6, 0.4); add('clean spring', 1, 2, 0.5); },
  };
}

export function createTugEars(run: TugRun, against: 'guard' | 'river' = 'guard'): (animal: string) => HeardAt[] {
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
        add('sack lands', 2, 0.4);
        add('lid rings', 1.8, 0.45);
        add('armour lands', 1.5, 0.9, 0.05);
        // The chain runs up over its wheel, and the grille comes to rest.
        for (let i = 0; i < 7; i++) add('armour lands', 0.5, 1.3 + i * 0.1, i * 0.06);
        add('lid rings', 1.2, 0.7, 0.45);
        add('guard groans', 0.9, 1, 1.3);
        add('clean spring', 1, 2, 0.5);
      },
    };
    const other = against === 'river' ? riverSounds(add) : {};
    for (const { kind, number } of run.happenings) if (number > told) (other[kind] ?? SOUNDS[kind])?.();
    told = run.happenings.at(-1)?.number ?? told;
    if ((run.phase === 'pulls' || run.phase === 'heaves all') && run.time - scraped > 0.13) { scraped = run.time; add('paws scrabble', 0.8, 1); }
    return heard;
  };
}
