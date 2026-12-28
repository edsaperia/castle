// What happens to whoever is caught: a step of its own, so that another can take its place (issue #94: a guard who leads
// them off, and another of the crew who comes for them). This one holds them up by the scarf, kicking, and lets them slip
// back to where they last hid, some seconds the worse. Plain data, no drawing.
import { yawTowards } from '../../guards/senses';
import type { Player } from '../../player/movement';
import { metres } from '../../scale';
import { EVADE } from './measures';
import type { Spot } from './round';

/** Somebody in a guard's hands. */
export interface Capture {
  /** What it costs on the clock, besides the time it takes. */
  readonly costs: number;
  /** For how long so far. */
  readonly since: number;
  /** Over: they are free again, and go on from where they last hid. */
  readonly isOver: boolean;
  /** Or he keeps hold of them, and the scene is over with it. */
  readonly isTaken?: boolean;
  /** Where the two of them are, the guard running at first. */
  readonly player: Player;
  readonly guard: Spot & { readonly yaw: number; readonly isRunning: boolean; readonly stride: number };
  tick(seconds: number): void;
}
/** Begins as a guard at `from` is sure of whoever is at `at`. */
export type OnCaught = (from: Spot, at: Player) => Capture;

/** He runs to whoever he has seen, and has them by this long after. */
const DASH = 0.35;
/** He holds them up this high, and this far in front of him. */
const LIFT = metres(0.45);
export const HOLDS = metres(0.75);

const holding = (costs: number, holds: number, isTaken?: boolean): OnCaught => (from, at) => {
  const yaw = yawTowards(from, at);
  const far = Math.hypot(at.x - from.x, at.z - from.z);
  let since = 0;
  return {
    costs, ...(isTaken && { isTaken }),
    get since() { return since; },
    get isOver() { return since >= holds; },
    get player() {
      const lifted = Math.min(1, Math.max(0, (since - DASH) / 0.25));
      return { ...at, vx: 0, vz: 0, vy: lifted > 0 ? -0.5 : 0, standing: lifted === 0, y: at.y + LIFT * lifted * (2 - lifted) + (lifted === 1 ? 0.02 * Math.sin(since * 9) : 0) };
    },
    get guard() {
      const k = Math.min(1, since / DASH);
      // As near as he need come, and no nearer than he is.
      const go = Math.max(0, 1 - HOLDS / Math.max(far, 1e-6)) * k * (2 - k);
      return { x: from.x + (at.x - from.x) * go, y: from.y + (at.y - from.y) * go, z: from.z + (at.z - from.z) * go, yaw, isRunning: k < 1, stride: k * 5 };
    },
    tick(seconds) { since += seconds; },
  };
};

export const byTheScarf: OnCaught = holding(EVADE.caughtCosts, EVADE.heldFor);
/** Somebody comes for them (src/heist/capture.ts): they are held up for long enough to be told so, and what it costs is in the coming. */
export const ledOff: OnCaught = holding(0, EVADE.takenFor, true);
