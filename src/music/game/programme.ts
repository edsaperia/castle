// What is played next while a heist is on: the level that fits how far behind the plan it is, changed on the bar line and
// carried on from the same place in the eight bars, so that the tune never starts again. When the plan is blown, the
// music falls apart once (the collapse) and then gives chase.
import type { Performance } from '../perform';
import type { Bar, Programme } from '../player';
import { BLOWN, tensionAt } from './tension';

export interface GameProgramme extends Programme {
  /** Says how far behind the plan it is now, in seconds; less than 0 is ahead. */
  setBehind(seconds: number): void;
}

/** `performances` are those of `performGame`: one for each level, and then the collapse. */
export function gameProgramme(performances: readonly Performance[], behind = 0): GameProgramme {
  const collapse = performances.length - 1;
  let level = tensionAt(behind);
  let seconds = behind;
  return {
    performances,
    setBehind(next) { seconds = next; },
    next(last: Bar | undefined, ready: (which: number) => boolean): Bar | undefined {
      if (!last) return { which: level = tensionAt(seconds), bar: 0 };
      if (last.which === collapse && last.bar + 1 < performances[collapse].bars) return { which: collapse, bar: last.bar + 1 };
      const was = level;
      const wanted = tensionAt(seconds, level);
      if (wanted !== level && ready(wanted) && (wanted !== BLOWN || ready(collapse))) level = wanted;
      if (level === BLOWN && was !== BLOWN) return { which: collapse, bar: 0 };
      // After the collapse everyone starts again together.
      return { which: level, bar: last.which === collapse ? 0 : (last.bar + 1) % performances[level].bars };
    },
  };
}
