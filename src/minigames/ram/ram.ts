// Dog's ram played, tick by tick, as plain numbers, so that a script can play it (docs/RAM.md): something shuts a doorway,
// and she winds up, lets go and runs at it. Each blow has to be just so hard: a softer one does nothing, a harder one does
// as well but is heard. After the last there is a way, and there is one from then on.
import { createRng } from '../../rng';
import { judge, type Asked, type Happening, type MinigameResult, type Round } from '../frame';
import { BACK, DOWN, HARDEST, HOLDS, PROUD, RAM, RUNS, type Force } from './measures';

export type RamKind = 'winds' | 'wound up' | 'goes' | 'knocks' | 'holds' | 'gives' | 'loud' | 'through' | 'slips' | 'done';

export interface RamRun {
  readonly round: Round;
  /** How hard each blow has to be, in turn, and how many of them it has had. */
  readonly needs: readonly Force[];
  readonly given: number;
  /** How hard the next has to be, as far as anybody has been shown. */
  readonly need: Force | undefined;
  /** How long she has been winding up; undefined while she is not. */
  readonly wound: number | undefined;
  readonly force: Force;
  /** On her way to it: from 0 to 1. */
  readonly runs: number | undefined;
  /** On her way back from it: from 0 to 1, and how hard she struck. */
  readonly back: number | undefined;
  readonly isDown: boolean;
  /** When each blow that told did, in seconds into the run. */
  readonly blows: readonly number[];
  readonly throughAt: number | undefined;
  readonly clean: number;
  readonly noises: number;
  readonly mistakes: number;
  readonly time: number;
  readonly took: number;
  readonly par: number;
  readonly happenings: readonly Happening<RamKind>[];
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

const MOST_KEPT = 40;

/** No two the same one after the other, and never the gentlest: that is what a knock is. */
export function needsOf(round: Round, seed: number): Force[] {
  const rng = createRng((seed * 3571 + round * 97) ^ 0x2d1);
  const needs: Force[] = [];
  while (needs.length < RAM[round].blows) {
    const others = ([2, 3, 4] as const).filter((one) => one !== needs.at(-1));
    needs.push(others[Math.floor(rng() * others.length)]);
  }
  return needs;
}

export function startRam(round: Round, seed: number): RamRun {
  const { winds, isHidden, par } = RAM[round];
  const needs = needsOf(round, seed);
  let [time, clean, noises, mistakes, given] = [0, 0, 0, 0, 0];
  let isShown = !isHidden;
  let wound: number | undefined;
  let struck: Force = 1;
  /** When she let go, and when she struck. */
  let wentAt: number | undefined;
  let hitAt: number | undefined;
  let downTill = 0;
  /** The button must be let go before it winds her up again. */
  let mustLetGo = false;
  let throughAt: number | undefined;
  let result: MinigameResult | undefined;
  const blows: number[] = [];
  const happenings: Happening<RamKind>[] = [];
  let number = 0;
  const tell = (kind: RamKind) => {
    happenings.push({ kind, number: number++, at: time });
    if (happenings.length > MOST_KEPT) happenings.shift();
  };
  const forceOf = (seconds: number) => Math.min(HARDEST, 1 + Math.floor(seconds / winds)) as Force;
  const lasts = () => RUNS.gentle + ((RUNS.hard - RUNS.gentle) * (struck - 1)) / (HARDEST - 1);

  function strike() {
    const need = needs[given];
    [wentAt, hitAt] = [undefined, time];
    if (struck < need) {
      // The first gentle one is a knock, and costs nothing: it tells how hard.
      if (!isShown) tell('knocks');
      else {
        mistakes++;
        tell('holds');
      }
      isShown = true;
      return;
    }
    blows.push(time);
    given++;
    isShown = !isHidden;
    if (struck === need) clean++;
    else {
      noises++;
      tell('loud');
    }
    if (given < needs.length) tell('gives');
    else {
      throughAt = time;
      tell('through');
    }
  }

  return {
    round, needs, par,
    get given() { return given; },
    get need() { return isShown && given < needs.length ? needs[given] : undefined; },
    get wound() { return wound; },
    get force() { return wound === undefined ? struck : forceOf(wound); },
    get runs() { return wentAt === undefined ? undefined : Math.min(1, (time - wentAt) / lasts()); },
    get back() { return hitAt === undefined || throughAt !== undefined ? undefined : Math.min(1, (time - hitAt) / BACK); },
    get isDown() { return time < downTill; },
    get blows() { return blows; },
    get throughAt() { return throughAt; },
    get clean() { return clean; },
    get noises() { return noises; },
    get mistakes() { return mistakes; },
    get time() { return time; },
    get took() { return throughAt ?? time; },
    get happenings() { return happenings; },
    get result() { return result; },

    tick(seconds, asked) {
      time += seconds;
      if (throughAt !== undefined) {
        if (!result && time - throughAt >= PROUD) {
          result = judge({ seconds: throughAt, par, noises, mistakes, clean });
          tell('done');
        }
        return;
      }
      if (!asked.isHeld) mustLetGo = false;
      if (wentAt !== undefined) {
        if (time - wentAt >= lasts()) strike();
        return;
      }
      if (hitAt !== undefined) {
        if (time - hitAt < BACK) return;
        hitAt = undefined;
      }
      if (time < downTill) return;
      if (wound === undefined) {
        if ((asked.isHeld || asked.press) && !mustLetGo) {
          wound = 0;
          tell('winds');
        }
        return;
      }
      if (!asked.isHeld) {
        struck = forceOf(wound);
        [wound, wentAt] = [undefined, time];
        tell('goes');
        return;
      }
      const was = forceOf(wound);
      wound += seconds;
      if (forceOf(wound) > was) tell('wound up');
      if (wound >= winds * (HARDEST - 1) + HOLDS) {
        [wound, mustLetGo, downTill] = [undefined, true, time + DOWN];
        mistakes++;
        tell('slips');
      }
    },
  };
}
