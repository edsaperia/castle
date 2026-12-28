// Dog's ram played, tick by tick, as plain numbers, so that a script can play it (docs/RAM.md): something shuts a doorway,
// and she winds up, lets go and runs at it. Each blow has to be just so hard: a softer one does nothing, a harder one does
// as well, but is heard, and leaves her seeing stars. After the last there is a way, and there is one from then on.
import { createRng } from '../../rng';
import { judge, type Asked, type Happening, type MinigameResult, type Round } from '../frame';
import { createWind } from '../windUp';
import { BACK, DOWN, HARDEST, HOLDS, KNOCK, PROUD, RAM, RUNS, STARS, type Force } from './measures';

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
  /** Down for having gone at it too hard, and not for holding on too long. */
  readonly seesStars: boolean;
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
    // Where it has to be knocked for, all she has is seldom right: once at most, and never for the last.
    const isSeldom = RAM[round].isHidden && (needs.includes(4) || needs.length === RAM[round].blows - 1);
    const others = ([2, 3, 4] as const).filter((one) => one !== needs.at(-1) && !(isSeldom && one === 4));
    needs.push(others[Math.floor(rng() * others.length)]);
  }
  return needs;
}

export function startRam(round: Round, seed: number): RamRun {
  const { isHidden, par } = RAM[round];
  const needs = needsOf(round, seed);
  let [time, clean, noises, mistakes, given] = [0, 0, 0, 0, 0];
  let isShown = !isHidden;
  const wind = createWind();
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
  /** Whether she only knocks. */
  let isKnock = false;
  const lasts = () => (isKnock ? KNOCK.runs : RUNS.gentle + ((RUNS.hard - RUNS.gentle) * (struck - 1)) / (HARDEST - 1));
  const goesBack = () => (isKnock ? KNOCK.back : BACK);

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
    if (given < needs.length) {
      tell('gives');
      if (struck > need) [mustLetGo, downTill] = [true, time + BACK + STARS];
    }
    else {
      throughAt = time;
      tell('through');
    }
  }

  return {
    round, needs, par,
    get given() { return given; },
    get need() { return isShown && given < needs.length ? needs[given] : undefined; },
    get wound() { return wind.wound; },
    get force() { return wind.wound === undefined ? struck : wind.force; },
    get runs() { return wentAt === undefined ? undefined : Math.min(1, (time - wentAt) / lasts()); },
    get back() { return hitAt === undefined || throughAt !== undefined ? undefined : Math.min(1, (time - hitAt) / goesBack()); },
    get isDown() { return time < downTill; },
    get seesStars() { return time < downTill && happenings.filter(({ kind }) => kind === 'loud' || kind === 'slips').at(-1)?.kind === 'loud'; },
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
        if (time - hitAt < goesBack()) return;
        hitAt = undefined;
      }
      if (time < downTill) return;
      if (wind.wound === undefined) {
        if ((asked.isHeld || asked.press) && !mustLetGo) {
          wind.begin();
          tell('winds');
        }
        return;
      }
      if (!asked.isHeld) {
        struck = wind.force;
        isKnock = struck === 1 && !isShown;
        wentAt = time;
        wind.stop();
        tell('goes');
        return;
      }
      if (wind.hold(seconds)) tell('wound up');
      if (wind.wound >= HOLDS) {
        wind.stop();
        [mustLetGo, downTill] = [true, time + DOWN];
        mistakes++;
        tell('slips');
      }
    },
  };
}
