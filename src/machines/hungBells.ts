// How a small bell in a room swings when it is rung, whichever machine has it. Plain data, with no drawing.
import type { MachineRun } from './run';

/** For so many seconds, by so much at first, in radians, and so fast. */
const SWING = { for: 3, by: 0.55, pace: 11 } as const;

export function letSwing(run: MachineRun, bell: string): void {
  const ago = run.rungAgo(bell);
  run.put(bell, ago < SWING.for ? SWING.by * Math.exp((-ago * 4) / SWING.for) * Math.sin(ago * SWING.pace) : 0);
}
