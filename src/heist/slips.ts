// Where a heist has not gone by the plan, and the way that was walked instead: for the plan on the table, which has the line
// that was rubbed out and the other drawn (Ed, 2026-12-27: "if a bit of a plan is flubbed, then luckily fox made a backup plan").
export interface Place { readonly x: number; readonly y: number; readonly z: number }

/** A step of the way is kept for each so many grid units walked: 1 m. */
const STEP = 0.5;
/** So many noises in one scene are too many. */
export const TOO_LOUD = 3;

/** What went wrong in a beat: its minigame missed, a guard who saw, too much noise, or its minigame walked past. */
export type SlipWhy = 'missed' | 'seen' | 'loud' | 'passed';

export interface Slips {
  /** Where whoever plays a beat is now. */
  walk(beat: number, at: Place): void;
  /** That beat did not go by the plan, and why. It counts once, however much went wrong in it; the first why is kept. */
  note(beat: number, why: SlipWhy): void;
  /** Why a beat's slip was, if it had one. */
  whyOf(beat: number): SlipWhy | undefined;
  /** One that is told at once, and belongs to no beat's end: which it is, from 1. */
  now(): number;
  /** Which slip of the heist a beat's was, from 1; undefined for one that went as planned. */
  nthOf(beat: number): number | undefined;
  walked(beat: number): readonly Place[];
  /** There is one more beat in the plan now, before this one. */
  putIn(beat: number): void;
  /** How many there have been. */
  readonly count: number;
  clear(): void;
}

export function createSlips(): Slips {
  const [ways, noted, whys] = [new Map<number, Place[]>(), new Map<number, number>(), new Map<number, SlipWhy>()];
  let count = 0;
  return {
    walk(beat, { x, y, z }) {
      const way = ways.get(beat) ?? ways.set(beat, []).get(beat)!;
      const last = way.at(-1);
      if (!last || Math.hypot(last.x - x, last.z - z) >= STEP) way.push({ x, y, z });
    },
    note(beat, why) {
      if (noted.has(beat)) return;
      noted.set(beat, ++count);
      whys.set(beat, why);
    },
    whyOf: (beat) => whys.get(beat),
    now: () => ++count,
    nthOf: (beat) => noted.get(beat),
    walked: (beat) => ways.get(beat) ?? [],
    putIn(beat) {
      const moveIn = <T>(all: Map<number, T>) => {
        const old = [...all];
        all.clear();
        for (const [one, own] of old) all.set(one >= beat ? one + 1 : one, own);
      };
      moveIn(ways);
      moveIn(noted);
      moveIn(whys);
    },
    get count() { return count; },
    clear() { ways.clear(); noted.clear(); whys.clear(); count = 0; },
  };
}
