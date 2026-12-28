// What is said during the snatch: the task, what matters just now, and how it went. One voice, as if in one's ear.
import type { MinigameResult } from '../frame';
import { HELP } from './measures';
import type { SnatchRun } from './snatch';

export const INTRO = 'You fly round by yourself. Swoop when the light turns green.';
/** And what Fox says of it meanwhile. */
export const TOLD = 'The bat goes round, and swoops when the light turns green.';
const INTRO_FOR = 4;
/** How long something that has just happened is spoken of. */
const SAID_FOR = 1.6;

export const taskOf = ({ hasKeys }: Pick<SnatchRun, 'hasKeys'>, friend: string): string => (hasKeys ? `Swoop at the lock, and let ${friend} out.` : 'Swoop for the keys.');

export function saysNow({ time, happenings, misses, part, hasKeys }: SnatchRun): string | undefined {
  const last = happenings.filter(({ kind }) => kind !== 'swoops' && kind !== 'lands' && kind !== 'opens').at(-1);
  if (last && time - last.at < SAID_FOR) {
    if (last.kind === 'takes the keys') return 'In passing. Now the lock.';
    if (last.kind === 'turns the key') return 'And click.';
    if (last.kind === 'too soon') return 'Too soon. Round again.';
    if (last.kind === 'too late') return 'Too late. Round again.';
    if (last.kind === 'goes alone') return 'Now!';
  }
  if (time < INTRO_FOR && !hasKeys) return INTRO;
  if (misses >= HELP.after && part === 'round') return 'Take your time. The light stays longer now.';
  return undefined;
}

export function resultWords({ mistakes, clean }: MinigameResult): string {
  if (mistakes === 0) return clean === 2 ? 'Twice in passing, and not a whisker out of place.' : 'In passing, both of them.';
  return mistakes === 1 ? 'One more time round than he will admit to.' : 'He was only warming up.';
}
