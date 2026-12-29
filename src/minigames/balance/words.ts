// What is said while Fox balances: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { BalanceRun } from './balance';
import type { Stretch } from './place';

/** What is to be done, and what for, as it begins (#161): by our rope, round a barred door by the ledge, or over a hall by the beam. */
export const INTROS = { rope: 'And there’s our rope: along it, over their heads.', ledge: 'A barred door. An open window. Round by the ledge, then.', beam: 'Not by the stairs, not this time: over the hall, by the beam.' } as const;
export const introFor = ({ kind, isBuilt }: Pick<Stretch, 'kind' | 'isBuilt'>): string => (kind === 'rope' ? INTROS.rope : isBuilt ? INTROS.ledge : INTROS.beam);
export const TASKS = { ledge: 'Along the ledge, to the far window.', beam: 'Over the hall, by the beam.', rope: 'Across, by the rope.' } as const;
/** Over a bridge that is let down, on the rope pulled over its gap: the lever on this side is jammed, and that on the far one is not. */
const TO_LEVER = 'By the rope, to the far lever. This one’s jammed.';
export const taskFor = ({ kind, strung }: Pick<Stretch, 'kind' | 'strung'>): string => (strung ? TO_LEVER : TASKS[kind]);
export const taskOf = ({ course, on }: Pick<BalanceRun, 'course' | 'on'>): string => taskFor(course.stretches[on]);
const SAID_FOR = 1.5;

export function saysNow(run: BalanceRun): string | undefined {
  const { happenings, time, gust } = run;
  if (run.isAcross) return 'Across.';
  if (run.hangs !== undefined) return run.canClimb ? 'Let go, and hold again: up!' : 'Slipped, and caught it by the paws.';
  const lately = (kind: string) => happenings.some((one) => one.kind === kind && time - one.at < SAID_FOR);
  if (lately('stood it')) return 'On your feet, all through it! A second back.';
  if (lately('whisker')) return 'By a whisker! A second back.';
  const gusts = happenings.filter(({ kind }) => kind === 'gust').length;
  if (gust.nears > 0 && gusts < 3) return run.isUp ? 'A gust! Let go, to crouch.' : 'A gust is coming. Stay down till it’s past.';
  if (!happenings.some(({ kind }) => kind === 'up')) return 'Hold the button, to walk.';
  if (run.isSwinging && !run.isUp && gusts < 4) return 'Wait, until the rope hangs still.';
  if (run.isUp && Math.abs(run.lean) > 0.3 && (run.slips > 0 || gusts < 2)) return run.lean > 0 ? 'Lean left.' : 'Lean right.';
  if (gusts === 0) return 'Left and right, to keep upright.';
  if (gusts === 3 && gust.nears > 0 && run.isUp) return `Or lean ${gust.way > 0 ? 'left' : 'right'}, into the wind, and stay up.`;
  return undefined;
}

export function resultWords({ grade, mistakes, clean }: MinigameResult, isAcross: boolean): string {
  if (!isAcross) return 'On the belly, then. It gets us there.';
  if (mistakes === 0) return clean ? 'Across, and never a paw wrong, by a whisker.' : 'Across, and never a paw wrong.';
  return grade === 'well' ? 'Across, and don’t look down.' : grade === 'slowly' ? 'Across, in the end.' : 'Across. We won’t tell the others.';
}
