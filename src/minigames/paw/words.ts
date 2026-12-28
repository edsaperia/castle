// What is said during the steady paw: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { PawRun } from './paw';

export const TASK = 'The keys, off his hook, and not a clink.';
const SAID_FOR = 1.6;
export function saysNow(run: PawRun): string | undefined {
  const { happenings, time } = run;
  if (run.isFree) return 'Got them.';
  if (run.stirring !== undefined) return 'He stirs. Keep still.';
  const latest = happenings.filter(({ kind }) => ['whisker', 'clinked', 'new dip'].includes(kind)).at(-1);
  if (latest && time - latest.at < SAID_FOR) {
    if (latest.kind === 'whisker') return 'By a whisker! A second back.';
    if (latest.kind === 'clinked') return 'Clink! Softly.';
  }
  if (run.isHeld) {
    if (run.nears > 0 && run.heave === 0 && run.dip < 2) return 'He is about to breathe. Into a dip, and let go!';
    return run.dip === 0 ? 'Steer it along the hook, without touching. Let go in a dip.' : undefined;
  }
  // Until it has been done twice, what the hook's colour says is said in words too.
  if (run.dip >= 2) return undefined;
  if (run.heave > 0 || run.nears > 0) return 'He breathes, and the hook heaves. Let it.';
  return 'He is still: hold to lift the ring, and steer it along.';
}

export function resultWords({ grade, mistakes, clean }: MinigameResult, isFree: boolean, stirs: number): string {
  if (!isFree) return 'He has rolled over on them. We’ll find another way.';
  if (mistakes === 0) return clean ? 'Not a clink, and by a whisker.' : 'Not a clink.';
  if (stirs === 0) return grade === 'well' ? 'Off, and he never stirred.' : 'Off, in the end, and he never stirred.';
  return 'Off. He will say he dreamed it.';
}
