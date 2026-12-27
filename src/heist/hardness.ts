// How hard a heist is: how tight its times are, and how far behind blows the plan. Chosen at the tavern's table, and kept on
// the device. None of the numbers has been ruled on by Ed but the usual ones, which are as they were (measures.ts).
import { HEIST } from './measures';
import type { Plan } from './plan';

export type Hardness = 'easy' | 'usual' | 'hard';
/** `times` is each beat's target beside the usual one; `blownAfter` is in seconds. */
export const HARDNESS: Readonly<Record<Hardness, { readonly label: string; readonly times: number; readonly blownAfter: number }>> = {
  easy: { label: 'Easy', times: 1.35, blownAfter: 60 },
  usual: { label: 'Usual', times: 1, blownAfter: HEIST.blownAfter },
  hard: { label: 'Hard', times: 0.8, blownAfter: 20 },
};
export const HARDNESSES = Object.keys(HARDNESS) as Hardness[];

const KEY = 'castle heist hardness';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

export interface HardnessChoice {
  readonly now: Hardness;
  set(next: Hardness): void;
  /** Hears of every change. */
  listen(hear: () => void): void;
}

export function createHardness(store: Store | undefined): HardnessChoice {
  let now: Hardness = 'usual';
  const hearing: (() => void)[] = [];
  try {
    const kept = store?.getItem(KEY);
    now = HARDNESSES.find((one) => one === kept) ?? now;
  } catch { /* A private window may keep nothing. */ }
  return {
    get now() { return now; },
    set(next) {
      now = next;
      try { store?.setItem(KEY, next); } catch { /* It holds for this visit. */ }
      for (const hear of hearing) hear();
    },
    listen(hear) { hearing.push(hear); },
  };
}

/** A plan with its times made longer or shorter. */
export const paced = (plan: Plan, times: number): Plan => (times === 1 ? plan : { ...plan, beats: plan.beats.map((beat) => ({ ...beat, target: beat.target * times })) });
