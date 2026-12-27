// The sweep itself (docs/MINIGAMES.md), tick by tick, as plain numbers, so that a script can play it. The stick points a
// dash, its way and how far; holding the button crouches for it, and letting go goes. In the light too long, Fox is seen,
// and is back in the last dark place. Past the edge of a light by a whisker, time slows and a second comes back.
import { judge, type Asked, type Happening, type MinigameResult } from '../frame';
import { darkness, type Lanes, type On } from './floor';
import { BACK, DASH, FOX, HELPS, LINGERS, REST, SEEN, SWEEP, THERE, WHISKER } from './measures';

export type SweepKind = 'crouched' | 'dashed' | 'landed' | 'whisker' | 'seen' | 'across';
export interface SweepRun {
  readonly lanes: Lanes;
  readonly time: number;
  /** The lights' own time, which goes with everything else as it slows. */
  readonly took: number;
  readonly fox: On;
  /** The way of the dash under way, and how far through it is. */
  readonly dash: { readonly from: On; readonly to: On; readonly k: number } | undefined;
  /** Where a dash would land now. */
  readonly aims: On;
  readonly isHeld: boolean;
  /** How far seen, 0 to 1; how large the pools are; and how far out of the light Fox is. */
  readonly seen: number;
  readonly size: number;
  readonly dark: number;
  /** Seconds since being seen, while it still holds Fox back. */
  readonly caught: number | undefined;
  readonly slowed: number;
  readonly whiskers: number;
  readonly times: number;
  readonly isAcross: boolean;
  readonly happenings: readonly Happening<SweepKind>[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

/** A turn of the lights for each row, less a little, and a look at them all first. */
export const parOf = ({ round }: Lanes): number => {
  const { rows, every } = SWEEP[round];
  return Math.round(5 + rows * ((every[0] + every[1]) / 2) * 0.6);
};
const LONGEST = 4;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function startSweep(lanes: Lanes): SweepRun {
  const { lights, half, long } = lanes;
  const par = parOf(lanes);
  const happenings: Happening<SweepKind>[] = [];
  let [time, clock, given] = [0, 0, 0];
  let fox: On = { far: 0, side: 0 };
  let safe: On = fox;
  let dash: { from: On; to: On; k: number; long: number; nearest: number; wasLit: boolean; isTold: boolean } | undefined;
  let aims: On = { far: DASH.most, side: 0 };
  let [isHeld, rested, seen, size, slow] = [false, 0, 0, 1, 0];
  let caught: number | undefined;
  let [whiskers, times] = [0, 0];
  let overAt: number | undefined;
  let isAcross = false;
  let isSpent = false;
  let result: MinigameResult | undefined;
  const tell = (kind: SweepKind) => {
    happenings.push({ kind, number: (happenings.at(-1)?.number ?? 0) + 1, at: time });
    if (happenings.length > 24) happenings.shift();
  };
  const dark = () => darkness(lights, fox, time, size);

  function aim({ right, up }: Asked) {
    const push = Math.hypot(right, up);
    // With the stick let be, straight on and all the way.
    const [ahead, aside] = push < 0.15 ? [1, 0] : [up / push, right / push];
    const far = push < 0.15 ? DASH.most : DASH.least + (DASH.most - DASH.least) * Math.min(1, (push - 0.15) / 0.8);
    aims = { far: clamp(fox.far + ahead * far, 0, long), side: clamp(fox.side + aside * far, -half + FOX, half - FOX) };
  }

  function step(seconds: number, asked: Asked) {
    slow = Math.max(0, slow - seconds);
    if (slow > 0) seconds *= WHISKER.pace;
    time += seconds;
    if (overAt !== undefined) {
      if (time - overAt >= LINGERS) result = judge({ seconds: Math.max(1, clock - given), par, noises: times, mistakes: times, clean: whiskers }, !isAcross);
      return;
    }
    clock += seconds;
    if (!asked.isHeld) isSpent = false;
    if (caught !== undefined) {
      caught += seconds;
      isHeld = false;
      isSpent = asked.isHeld;
      // Nothing sees Fox while they look the wrong way.
      if (caught < BACK) return;
      caught = undefined;
      seen = 0;
    }
    if (dash) {
      dash.k = Math.min(1, dash.k + (DASH.pace * seconds) / dash.long);
      const { from, to, k } = dash;
      fox = { far: from.far + (to.far - from.far) * k, side: from.side + (to.side - from.side) * k };
      const now = dark();
      if (now < 0) dash.wasLit = true;
      // By a whisker, once a dash: as the light is as near as it comes.
      if (!dash.isTold && !dash.wasLit && dash.nearest < WHISKER.within && now > dash.nearest + 0.002 && k > 0.15) {
        dash.isTold = true;
        whiskers++;
        given += WHISKER.gives;
        slow = WHISKER.lasts;
        tell('whisker');
      }
      dash.nearest = Math.min(dash.nearest, now);
      if (k >= 1) {
        dash = undefined;
        rested = 0;
        tell('landed');
        if (fox.far >= long - THERE) {
          isAcross = true;
          overAt = time;
          tell('across');
          return;
        }
      }
    } else {
      rested += seconds;
      aim(asked);
      const holds = asked.isHeld && !isSpent;
      if (holds && !isHeld) tell('crouched');
      if (isHeld && !holds && rested >= REST) {
        const far = Math.hypot(aims.far - fox.far, aims.side - fox.side);
        if (far > 0.1) {
          dash = { from: fox, to: aims, k: 0, long: far, nearest: dark(), wasLit: dark() < 0, isTold: false };
          tell('dashed');
        }
      }
      isHeld = holds;
    }
    const now = dark();
    if (now < 0) seen += seconds / SEEN.after;
    else {
      seen = Math.max(0, seen - seconds / SEEN.forgets);
      // A dark place that stays dark for a moment is one to come back to.
      if (!dash && rested > 0.25 && now > 0.05) safe = fox;
    }
    if (seen >= 1) {
      times++;
      caught = 0;
      seen = 1;
      size = Math.max(HELPS.least, size * HELPS.by);
      dash = undefined;
      fox = safe;
      isHeld = false;
      tell('seen');
    }
    if (clock > par * LONGEST) overAt = time;
  }

  return {
    lanes, par, happenings,
    get time() { return time; },
    get took() { return Math.max(0, clock - given); },
    get fox() { return fox; },
    get dash() { return dash; },
    get aims() { return aims; },
    get isHeld() { return isHeld; },
    get seen() { return Math.min(1, seen); },
    get size() { return size; },
    get dark() { return dark(); },
    get caught() { return caught; },
    get slowed() { return slow / WHISKER.lasts; },
    get whiskers() { return whiskers; },
    get times() { return times; },
    get isAcross() { return isAcross; },
    get result() { return result; },
    tick(seconds, asked) { if (!result) step(seconds, asked); },
  };
}
