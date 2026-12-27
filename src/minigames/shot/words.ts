// What is said during the shot: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { Range } from './place';
import type { ShotRun } from './shot';

export function taskOf({ marks }: Range): string {
  const count = (kind: string) => marks.filter((one) => one.kind === kind).length;
  const jobs = [
    count('lantern') > 1 ? 'put out the lanterns' : count('lantern') ? 'put out the lantern' : '',
    count('rope') ? 'cut the sack’s rope' : '',
    count('bell') ? 'ring the bell' : '',
  ].filter(Boolean);
  const all = jobs.length > 1 ? `${jobs.slice(0, -1).join(', ')} and ${jobs.at(-1)}` : jobs[0];
  return `${all[0].toUpperCase()}${all.slice(1)}.`;
}

const SAID_FOR = 1.9;
/** Off by less than this, in radians, is not worth a word. */
const NEAR = 0.012;

/** Which way a miss went, and what to do about it. */
function ofMiss({ right, up }: { right: number; up: number }, isFirst: boolean): string {
  if (Math.abs(right) > Math.abs(up)) return right > 0 ? 'Wide, to the right.' : 'Wide, to the left.';
  if (up < 0) return isFirst || up < -4 * NEAR ? 'Low. A bolt falls as it flies: aim higher.' : 'A little low.';
  return up > 4 * NEAR ? 'High.' : 'A little high.';
}

export function saysNow(run: ShotRun): string | undefined {
  const { happenings, time, range, bolts, lastMiss } = run;
  const latest = (kind: string) => happenings.some((one) => one.kind === kind && time - one.at < SAID_FOR);
  if (latest('empty')) return 'No bolts left.';
  if (latest('missed') && lastMiss) return ofMiss(lastMiss, run.misses === 1);
  if (latest('centre')) return 'Dead centre.';
  if (latest('gasps')) return 'Out of breath. Wait, and hold again.';
  const has = (kind: string) => happenings.some((one) => one.kind === kind);
  if (run.steady > 0.9 && !has('loosed')) return 'Steady. Let go to shoot.';
  if (range.round <= 2 && !has('loosed')) return 'Point at a mark. Hold to steady the bow, and let go to shoot.';
  if (bolts === 1 && run.winding === 0 && run.hitAt.includes(undefined)) return 'The last bolt.';
  return undefined;
}

export function resultWords({ grade, mistakes, clean }: MinigameResult, left: number, all: number): string {
  if (left === all) return 'Not one. We’ll think of something.';
  if (left > 0) return `${left === 1 ? 'One' : String(left)} still there. It will have to do.`;
  if (mistakes === 0) return clean === all ? 'Every one, dead centre.' : 'Every one, and not a bolt wasted.';
  return grade === 'well' ? 'Done, and quick about it.' : grade === 'slowly' ? 'Done, in the end.' : 'Done. They will have heard that.';
}
