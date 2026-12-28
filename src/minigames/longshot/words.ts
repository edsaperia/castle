// What is said of the long shot: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { LongRun } from './longshot';

export const TASK = 'To the post with the lantern.';
export function saysNow(run: LongRun): string | undefined {
  const { flown, happenings, time, range } = run;
  if (flown?.since !== undefined) return flown.isHit ? 'Fast.' : missed(run);
  if (flown) return happenings.some(({ kind, at }) => kind === 'whisker' && time - at < 1.5) ? 'By a whisker!' : undefined;
  if (happenings.some(({ kind, at }) => kind === 'gasps' && time - at < 1.6)) return 'Out of breath. Let go, and hold again.';
  if (run.glass < 0.5) return 'Find the lantern. Hold, to put an eye to the glass.';
  if (range.round > 2) return undefined;
  if (Math.abs(run.wind) > 0.25) return run.wind > 0 ? 'The wind takes it to the right. Wait for the ribbons to hang, or aim left. Let go to shoot.' : 'The wind takes it to the left. Wait for the ribbons to hang, or aim right. Let go to shoot.';
  return 'The ribbons hang. On the board? Let go.';
}
function missed({ off }: LongRun): string {
  if (!off) return 'Wide.';
  if (Math.abs(off.right) > Math.abs(off.up)) return off.right > 0 ? 'Wide, to the right.' : 'Wide, to the left.';
  return off.up > 0 ? 'Over it.' : 'Short.';
}

/** What is to be done, and what for, as it begins (#161). */
export const INTRO = 'One bolt, with our rope behind it: the way home, over the river.';

export function resultWords({ grade, clean }: MinigameResult, isHit: boolean, wasLoosed: boolean): string {
  if (!wasLoosed) return 'It will be light before we shoot. The other way, then.';
  if (!isHit) return 'Well. It’s an umbrella. The other way, then.';
  if (clean) return 'One bolt, and by a whisker.';
  return grade === 'well' ? 'One bolt. One was all we had.' : 'One bolt, and all the time in the world.';
}
