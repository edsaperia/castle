// What is played next in a heist, bar by bar. A change waits for the bar line and carries on from the same place in the
// eight bars, so the tune never starts again; only the collapse, and the end, do that.
import type { Performance } from '../perform';
import type { Bar, Programme } from '../player';
import { SCENES } from './scenes';
import { BLOWN, tensionAt } from './tension';

/** Where the heist has got to: on the road before the clock starts, in play, in the crown room, or done. */
export type Moment = 'road' | 'in play' | 'crown room' | 'done';

export interface Score extends Programme {
  /** Says where the heist is, and how far behind the plan, in seconds; less than 0 is ahead. */
  now(moment: Moment, behind: number): void;
  /** Gives the same heist other performances: another of the crew is played. Then tell the player, with `turnTo`. */
  recast(performances: readonly Performance[]): void;
}

/** After the collapse, the chase goes round so many times and is over, and so does the finale. */
const ROUNDS = 2;
/** Hurried past this level, nobody holds their breath in the crown room. */
const HUSHED_TO = 2;

export function scoreFor(performances: readonly Performance[], moment: Moment = 'road', behind = 0, cues: readonly Performance[] = []): Score {
  let level = tensionAt(behind);
  /** Rounds played of the chase or the finale. */
  let rounds = 0;
  const wanted = (): number => {
    if (moment === 'road') return SCENES.road;
    if (moment === 'done') return SCENES.finale;
    const next = tensionAt(behind, level);
    return moment === 'crown room' && next <= HUSHED_TO ? SCENES.crown : next;
  };
  return {
    get performances() { return performances; },
    cues,
    recast(others) { performances = others; },
    now(next, seconds) {
      // A heist started again owes nothing to the one before.
      if (next === 'road' && moment !== 'road') level = tensionAt(seconds);
      [moment, behind] = [next, seconds];
    },
    next(last: Bar | undefined, ready: (which: number) => boolean): Bar | undefined {
      const which = wanted();
      if (which <= BLOWN) level = which;
      if (!last) return { which, bar: 0 };
      const ends = last.bar + 1 === performances[last.which].bars;
      // The collapse is never cut short, but by a new start.
      if (last.which === SCENES.collapse && !ends && which !== SCENES.road) return { which: last.which, bar: last.bar + 1 };
      if (which === last.which) {
        if (!ends) return { which, bar: last.bar + 1 };
        const isLast = which === BLOWN || which === SCENES.finale;
        return isLast && ++rounds >= ROUNDS ? undefined : { which, bar: 0 };
      }
      const opens = which === BLOWN && last.which !== SCENES.collapse ? SCENES.collapse : which;
      if (!ready(which) || !ready(opens)) return { which: last.which, bar: (last.bar + 1) % performances[last.which].bars };
      rounds = 0;
      const startsAgain = opens === SCENES.collapse || last.which === SCENES.collapse || which === SCENES.finale;
      return { which: opens, bar: startsAgain ? 0 : (last.bar + 1) % performances[which].bars };
    },
  };
}
