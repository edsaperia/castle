// What is said while Fox balances: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { BalanceRun } from './balance';

export const TASKS = { ledge: 'Along the ledge, to the far window.', beam: 'Over the hall, by the beam.' } as const;
export const taskOf = ({ course, on }: Pick<BalanceRun, 'course' | 'on'>): string => TASKS[course.stretches[on].kind];
const SAID_FOR = 1.5;

export function saysNow(run: BalanceRun): string | undefined {
  const { happenings, time, gust } = run;
  if (run.isAcross) return 'Across.';
  if (run.hangs !== undefined) return 'By the paws. Up again.';
  const lately = (kind: string) => happenings.some((one) => one.kind === kind && time - one.at < SAID_FOR);
  if (lately('whisker')) return 'By a whisker! A second back.';
  const gusts = happenings.filter(({ kind }) => kind === 'gust').length;
  if (gust.nears > 0 && gusts < 3) return run.isUp ? 'A gust is coming. Let go, to hold on!' : 'Hold on until it is by.';
  if (!happenings.some(({ kind }) => kind === 'up')) return 'Hold, to go.';
  if (run.isUp && Math.abs(run.lean) > 0.3 && (run.slips > 0 || gusts < 2)) return run.lean > 0 ? 'Lean left.' : 'Lean right.';
  if (gusts === 0) return 'Left and right, to keep upright.';
  return undefined;
}

export function resultWords({ grade, mistakes, clean }: MinigameResult, isAcross: boolean): string {
  if (!isAcross) return 'On the belly, then. It gets us there.';
  if (mistakes === 0) return clean ? 'Never a paw wrong, and by a whisker.' : 'Never a paw wrong.';
  return grade === 'well' ? 'Across, and don’t look down.' : grade === 'slowly' ? 'Across, in the end.' : 'Across. We won’t tell the others.';
}
