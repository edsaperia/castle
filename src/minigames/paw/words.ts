// What is said during the steady paw: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import { STIRS } from './measures';
import { isPrizes, type Table } from './place';
import { sinceFree, type PawRun } from './paw';

export const TASK = 'The keys, off his hook, and not a clink.';
export const CROWN_TASK = 'The crown, off its hook, and not a clink.';
/** Said as it begins: what is to be done, and what for (#161). */
export const INTRO = 'Fast asleep, with our keys on his hook. Off they come, for the door ahead.';
export const CROWN_INTRO = 'My cousin. Asleep, with the crown on his hook.';
/** The bell, which is not to ring (#553). */
export const BELL_TASK = 'The bell, off its hook, and not a ring.';
export const BELL_INTRO = 'He sleeps over it. Off comes the bell, and it doesn’t ring once.';
export const taskOf = (takes: Table['takes']): string => (takes === 'crown' ? CROWN_TASK : takes === 'bell' ? BELL_TASK : TASK);
export const introOf = (takes: Table['takes']): string => (takes === 'crown' ? CROWN_INTRO : takes === 'bell' ? BELL_INTRO : INTRO);
const SAID_FOR = 1.6;
/** That it takes both thumbs: nothing said so (#429). */
const LIFT = 'One thumb holds, to lift the ring. The other steers it.';
export function saysNow(run: PawRun, takes?: Table['takes']): string | undefined {
  const { happenings, time } = run;
  const isPrize = isPrizes({ takes });
  // The crown: he stirs as it comes off, and only then is it theirs.
  if (run.isFree) return !isPrize ? 'Got them.' : sinceFree(run)! < STIRS ? 'He stirs. Not a whisker…' : takes === 'bell' ? 'The bell.' : 'The crown.';
  if (run.stirring !== undefined) return 'He stirs. Keep still.';
  // Until the ring has been up once, only how that is done: "he breathes, let it" was said over the ring that shows it (a stranger, #541).
  if (takes !== 'crown' && run.dip === 0 && !happenings.some(({ kind }) => kind === 'lifted')) return LIFT;
  const latest = happenings.filter(({ kind }) => ['whisker', 'clinked', 'new dip'].includes(kind)).at(-1);
  if (latest && time - latest.at < SAID_FOR) {
    if (latest.kind === 'whisker') return 'By a whisker! A second back.';
    if (latest.kind === 'clinked') return takes === 'bell' ? 'Ting! Softly.' : 'Clink! Softly.';
  }
  if (run.isHeld) {
    if (run.nears > 0 && run.heave === 0 && run.dip < 2) return 'He is about to breathe. Into a dip, and let go!';
    return run.dip === 0 ? 'Keep holding, and steer with the other thumb. Let go in a dip.' : undefined;
  }
  // Until it has been done twice, what the hook's colour says is said in words too.
  if (run.dip >= 2) return undefined;
  if (run.heave > 0 || run.nears > 0) return isPrize ? 'He breathes. Let it hang.' : 'He breathes, and the hook heaves. Let it.';
  return isPrize ? 'He is still: one thumb holds, the other steers the ring.' : LIFT;
}

export function resultWords({ grade, mistakes, clean }: MinigameResult, isFree: boolean, stirs: number, takes?: Table['takes']): string {
  // What is needed is had however it went.
  if (!isFree && takes === 'the jail’s keys') return 'He rolled over, and they slid off by themselves. We’ll take them.';
  if (!isFree) return takes === 'bell' ? 'He turned over, and it slid off by itself. We’ll take it.' : takes === 'crown' ? 'He rolled over, and it slid off by itself. We’ll take it.' : 'He has rolled over on them. We’ll find another way.';
  // What came of it, the keys or the crown ours (#161: a fresh player could not tell whether the keys were got).
  const ours = takes === 'crown' ? 'The crown is ours' : takes === 'bell' ? 'The bell is ours' : 'The keys are ours';
  const never = takes === 'bell' ? 'it never rang' : 'not a clink';
  if (mistakes === 0) return clean ? `${ours}: ${never}, and by a whisker.` : `${ours}: ${never}.`;
  // He did stir, as a prize came free.
  const still = isPrizes({ takes }) ? 'he never woke' : 'he never stirred';
  if (stirs === 0) return grade === 'well' ? `${ours}, and ${still}.` : `${ours}, in the end, and ${still}.`;
  return `${ours}. He will say he dreamed it.`;
}
