// The line that Bat flies along what a finger has drawn. He is languid: he makes for the line a little ahead of him, and
// swings wide of a corner. What is shown while it is drawn is this, and not what the finger did, so that what is seen is
// what he flies. Plain data.
import { FLYING } from './measures';
import type { Air, Place } from './hall';

/** A place on it: how far along, the way he goes there, how hard he bends (to the left above 0), and how much of what was drawn he has come by. */
export interface Flown extends Place { readonly s: number; readonly yaw: number; readonly bend: number; readonly of: number }

/** The line is worked out so finely. */
export const STEP = 0.05;
/** Turned so far in one step, off stone; and after so many steps that came to nothing. */
const [KICKS, STUCK] = [0.7, 8];
const turnBy = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export interface Line {
  /** What was drawn, as it was made to go round what is in the way. */
  readonly drawn: readonly Place[];
  readonly flown: readonly Flown[];
  /** Goes on to a place, until the line is as long as `most`. */
  to(place: Place, most?: number): void;
  /** Takes the end of it back to so far along. */
  cut(s: number): void;
  /** Flies on to the very end of what was drawn. */
  finish(most?: number): void;
}

export function createLine(start: Place, air: Pick<Air, 'nearest' | 'round' | 'has'>): Line {
  let drawn: Place[] = [{ x: start.x, z: start.z }];
  /** How far along what was drawn each of its places is. */
  let alongs = [0];
  let flown: Flown[] = [];
  const drawnTo = () => alongs.at(-1)!;
  function onDrawn(along: number): Place {
    let i = alongs.length - 1;
    while (i > 0 && alongs[i - 1] > along) i--;
    if (i === 0) return drawn[0];
    const k = Math.min(1, Math.max(0, (along - alongs[i - 1]) / Math.max(1e-9, alongs[i] - alongs[i - 1])));
    return { x: drawn[i - 1].x + (drawn[i].x - drawn[i - 1].x) * k, z: drawn[i - 1].z + (drawn[i].z - drawn[i - 1].z) * k };
  }
  function fly(isLast: boolean, most: number) {
    if (drawnTo() < FLYING.ahead * 0.5) return;
    if (flown.length === 0) {
      const to = onDrawn(Math.min(drawnTo(), FLYING.ahead));
      flown.push({ ...drawn[0], s: 0, yaw: Math.atan2(-(to.x - start.x), -(to.z - start.z)), bend: 0, of: 0 });
    }
    // No line goes on for ever: one that only circles its end is over.
    for (let guard = 0; guard < 4000; guard++) {
      const last = flown.at(-1)!;
      if (last.s >= most) return;
      let { of } = last;
      let to = onDrawn(of);
      while (of < drawnTo() && Math.hypot(to.x - last.x, to.z - last.z) < FLYING.ahead) to = onDrawn(of = Math.min(drawnTo(), of + STEP / 2));
      const far = Math.hypot(to.x - last.x, to.z - last.z);
      if (of >= drawnTo() && (!isLast || far < STEP * 1.5)) return;
      const wish = turnBy(last.yaw, Math.atan2(-(to.x - last.x), -(to.z - last.z)));
      // The end is behind him: he does not circle for it.
      if (of >= drawnTo() && Math.abs(wish) > Math.PI / 2) return;
      const turns = STEP / FLYING.bend;
      const turn = Math.max(-turns, Math.min(turns, wish));
      const on = (by: number) => ({ x: last.x - Math.sin(last.yaw + by) * STEP, z: last.z - Math.cos(last.yaw + by) * STEP });
      let [next, by] = [on(turn), turn];
      // At stone he bends harder, the way he was going, and slides along it.
      for (let k = 1; k <= 12 && !air.has(next); k++) {
        by = turn + Math.sign(wish || 1) * k * 0.16;
        next = on(by);
      }
      if (!air.has(next)) next = air.nearest(next);
      // Getting nowhere, in a niche or a corner, he kicks off the stone: straight for the line, close by as that is. The air
      // is kept so far from stone that he does not go through any.
      const before = flown[flown.length - STUCK];
      if (before && Math.hypot(last.x - before.x, last.z - before.z) < STUCK * STEP * 0.35) {
        by = Math.max(-KICKS, Math.min(KICKS, wish));
        next = { x: last.x + ((to.x - last.x) / far) * STEP, z: last.z + ((to.z - last.z) / far) * STEP };
      }
      flown.push({ ...next, s: last.s + STEP, yaw: last.yaw + by, bend: by / STEP, of });
    }
  }
  return {
    get drawn() { return drawn; },
    get flown() { return flown; },
    to(place, most = Infinity) {
      if ((flown.at(-1)?.s ?? 0) >= most) return;
      const last = drawn.at(-1)!;
      for (const one of air.round(last, air.nearest(place))) {
        const from = drawn.at(-1)!;
        const far = Math.hypot(one.x - from.x, one.z - from.z);
        if (far < 1e-3) continue;
        drawn.push(one);
        alongs.push(drawnTo() + far);
      }
      fly(false, most);
    },
    cut(s) {
      const i = flown.findIndex((one) => one.s >= s - 1e-6);
      if (i < 0) return;
      const { of } = flown[i];
      const end = onDrawn(of);
      const keeps = alongs.findIndex((along) => along >= of);
      drawn = [...drawn.slice(0, Math.max(1, keeps)), end];
      alongs = [...alongs.slice(0, Math.max(1, keeps)), Math.max(of, alongs[Math.max(1, keeps) - 1])];
      flown = flown.slice(0, i + 1);
    },
    finish(most = Infinity) { fly(true, most); },
  };
}

/** What he flies along places drawn one after another. */
export function flownAlong(start: Place, places: readonly Place[], air: Pick<Air, 'nearest' | 'round' | 'has'>): readonly Flown[] {
  const line = createLine(start, air);
  for (const one of places) line.to(one);
  line.finish();
  return line.flown;
}

/** Where on a line he comes nearest to a candle, if that is near enough to put it out. */
export function passes(flown: readonly Flown[], { x, z }: Place): Flown | undefined {
  let [best, least]: [Flown | undefined, number] = [undefined, FLYING.reach];
  for (const one of flown) {
    const off = Math.hypot(one.x - x, one.z - z);
    if (off < least) [best, least] = [one, off];
  }
  return best;
}
