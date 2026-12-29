// How hard a heist is: how tight its times are, and how far behind blows the plan. Chosen at the tavern's table, and kept on
// the device. None of the numbers has been ruled on by Ed but the usual ones, which are as they were (measures.ts).
import { HEIST } from './measures';
import type { Plan } from './plan';

export type Hardness = 'easy' | 'usual' | 'hard';
/** `times` is each beat's target, and so each scene's time on the countdown, beside the usual one; `inHand`, the seconds on the countdown to begin with; `kept`, the most of what is left over that is taken on into the next scene. */
export const HARDNESS: Readonly<Record<Hardness, { readonly label: string; readonly times: number; readonly inHand: number; readonly kept: number }>> = {
  easy: { label: 'Easy', times: 1.35, inHand: 60, kept: 75 },
  usual: { label: 'Usual', times: 1, inHand: HEIST.inHand, kept: 75 },
  hard: { label: 'Hard', times: 0.8, inHand: 20, kept: 45 },
};
export const HARDNESSES = Object.keys(HARDNESS) as Hardness[];

const KEY = 'castle heist hardness';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

export interface HardnessChoice {
  readonly now: Hardness;
  /** Each beat's target beside the usual one: the hardness's own `times`, and as much more as whoever made it gives. */
  readonly times: number;
  /** Whether this is where the game is learnt: there whoever made it gives more time, and a thing taken is held in sight until a press (#161). */
  readonly isLearning: boolean;
  set(next: Hardness): void;
  /** Hears of every change. */
  listen(hear: () => void): void;
}

/** `more`: by how much more again the times are, asked afresh each time, as a campaign's first castle gives (src/campaign/). */
export function createHardness(store: Store | undefined, more: () => number = () => 1): HardnessChoice {
  let now: Hardness = 'usual';
  const hearing: (() => void)[] = [];
  try {
    const kept = store?.getItem(KEY);
    now = HARDNESSES.find((one) => one === kept) ?? now;
  } catch { /* A private window may keep nothing. */ }
  return {
    get now() { return now; },
    get times() { return HARDNESS[now].times * more(); },
    get isLearning() { return more() > 1; },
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
