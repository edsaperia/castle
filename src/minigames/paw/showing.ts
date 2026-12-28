// How it is played, shown and not told (#541: two new players who came to the crown without the keys before it did not know
// what moved the ring): a ghost of the ring is lifted, goes along the wire over the first bend, and is let down into the next
// dip, and the page's own stick and button go with it. Over and over, each time two seconds and a bit, until whoever plays has
// taken hold. Nothing of it touches the run. Plain numbers.
import type { Shows } from '../minigame';
import { onWire, type Flat } from './wire';
import type { PawRun } from './paw';

/** Seconds that it hangs, is lifted, goes along, hangs in the dip, and is not there. */
const PARTS = { hangs: 0.3, lifts: 0.2, goes: 1.5, rests: 0.5, gone: 0.6 } as const;
const WHOLE = Object.values(PARTS).reduce((sum, one) => sum + one, 0);

export interface Ghost extends Shows { /** The middle of its ring. */ readonly ring: Flat; /** From 0 to 1. */ readonly there: number }

export function showing(run: Pick<PawRun, 'wire' | 'gap' | 'time' | 'happenings' | 'placed' | 'result'>): Ghost | undefined {
  if (run.result || run.happenings.some(({ kind }) => kind === 'lifted')) return undefined;
  const { wire: { dips: [from, to] }, wire, gap } = run;
  let t = run.time % WHOLE;
  const at = (far: number, up: number, more: Shows, there = 1): Ghost => { const { x, y } = run.placed(onWire(wire, far)); return { ...more, ring: { x, y: y - gap * (1 - up) }, there }; };
  const still = { right: 0, up: 0 };
  if (t < PARTS.hangs) return at(from, 0, { ...still, isHeld: false }, t / PARTS.hangs);
  t -= PARTS.hangs;
  if (t < PARTS.lifts) return at(from, t / PARTS.lifts, { ...still, isHeld: true });
  t -= PARTS.lifts;
  if (t < PARTS.goes) {
    const k = t / PARTS.goes;
    const far = from + (to - from) * k;
    const { way } = onWire(wire, far);
    return at(far, 1, { right: way.x, up: way.y, isHeld: true });
  }
  t -= PARTS.goes;
  return at(to, 0, { ...still, isHeld: false }, Math.max(0, 1 - Math.max(0, t - PARTS.rests) / 0.2));
}
