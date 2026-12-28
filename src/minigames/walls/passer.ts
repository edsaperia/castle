// Somebody who goes by outside the walls (docs/WALLS.md): he sets out as Mouse comes to where he goes, stops level with her
// and turns to the wall, and goes on. If she stirs near him he hears it, and bangs on the wall. Plain data.
import type { Point } from '../../grid/grid';
import { lengthOf, placeOf, type Boots, type Outside } from './inside';
import { BOOTS, HEARS } from './measures';

export type PasserTold = 'boots' | 'steps' | 'stops' | 'heard' | 'past';
export interface Passer {
  readonly boots: Boots;
  readonly outside: Outside;
  readonly hasSetOut: boolean;
  /** She has to keep still for him now. */
  readonly isNear: boolean;
  /** He has banged on the wall, and she cowers. */
  readonly isBanging: boolean;
  /** Lets time pass, with her there at such a pace; `isOn` where she is on his stretch. Says what happens. */
  tick(seconds: number, at: Point, pace: number, isOn: boolean): readonly PasserTold[];
}

export function createPasser(boots: Boots): Passer {
  const long = lengthOf(boots);
  const way: Point = [(boots.to[0] - boots.from[0]) / long, (boots.to[1] - boots.from[1]) / long];
  let [setOut, share, steps, stirs, waits] = [-1, 0, 0, 0, 0];
  let [hasStopped, hasBanged, isNear] = [false, false, false];
  return {
    boots,
    get outside() { return { share, isListening: waits > 0 }; },
    get hasSetOut() { return setOut >= 0; },
    get isNear() { return isNear || waits > 0; },
    get isBanging() { return hasBanged && waits > 0; },
    tick(seconds, [x, y], pace, isOn) {
      const told: PasserTold[] = [];
      isNear = false;
      if (setOut < 0) {
        if (!isOn) return told;
        setOut = 0;
        told.push('boots');
      }
      if (share >= 1) return told;
      setOut += seconds;
      const [hx, hy] = placeOf(boots, share);
      // How far she is before him, the way he goes; and he is soon past.
      const ahead = (x - hx) * way[0] + (y - hy) * way[1];
      const isBeside = Math.hypot(x - hx, y - hy) < HEARS.warns + BOOTS.outs[BOOTS.outs.length - 1] && ahead > -HEARS.past;
      // Once he has banged he is satisfied, and hears no more.
      isNear = isBeside && ahead < HEARS.warns && !hasBanged;
      if (waits > 0) { waits -= seconds; return told; }
      stirs = isNear && ahead < HEARS.near && setOut > HEARS.grace && pace > HEARS.pace ? stirs + seconds : 0;
      if (stirs > HEARS.after) {
        [waits, stirs, hasStopped, hasBanged] = [HEARS.listens, 0, true, true];
        return [...told, 'heard'];
      }
      if (isBeside && !hasStopped && ahead <= 0) {
        [waits, hasStopped] = [HEARS.stops, true];
        return [...told, 'stops'];
      }
      share = Math.min(1, share + (BOOTS.pace * seconds) / long);
      const now = Math.floor((share * long * 2) / BOOTS.stride);
      if (now > steps) { steps = now; told.push('steps'); }
      if (share === 1) told.push('past');
      return told;
    },
  };
}
