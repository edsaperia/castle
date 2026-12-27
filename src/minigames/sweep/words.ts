// What is said during the sweep: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { SweepRun } from './sweep';

export const TASK = 'To the far end, and never in the light.';
const SAID_FOR = 1.4;
export function saysNow(run: SweepRun): string | undefined {
  const { happenings, time } = run;
  if (run.isAcross) return 'Across.';
  if (run.caught !== undefined) return '“Who’s there?”';
  const latest = happenings.at(-1);
  if (latest?.kind === 'whisker' || happenings.some(({ kind, at }) => kind === 'whisker' && time - at < SAID_FOR)) return 'By a whisker! A second back.';
  if (run.seen > 0.15 && run.dark < 0) return 'In the light!';
  const dashes = happenings.filter(({ kind }) => kind === 'dashed').length;
  if (dashes === 0) return run.isHeld ? 'Left or right: your side. Let go as the light leaves.' : 'Hold, to make ready for a dash.';
  if (dashes === 1 && run.lanes.round === 1) return 'Red dots are in the light just now.';
  if (dashes === 2 && run.lanes.round <= 2) return 'Push up, to go past two lights at once.';
  return undefined;
}

export function resultWords({ grade, mistakes, clean }: MinigameResult, isAcross: boolean): string {
  if (!isAcross) return 'Too much light. We’ll go round.';
  if (mistakes === 0) return clean ? 'Nobody saw a thing, and by a whisker.' : 'Nobody saw a thing.';
  return grade === 'well' ? 'Across, and quick about it.' : grade === 'slowly' ? 'Across, in the end.' : 'Across. They will be talking about it.';
}
