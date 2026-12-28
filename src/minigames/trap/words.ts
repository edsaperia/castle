// What is said on the trap floor: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { TrapRun } from './trap';

/** What is to be done, and what for (#161). */
export const INTRO = 'Half this floor is a trap. Our mouse finds the safe stones, to the lever that opens our way.';
export const TASK = 'Reach the lever. Some stones are false.';
const SAID_FOR = 2.2;

export function saysNow({ happenings, time, cursor, isPegging }: TrapRun): string | undefined {
  const has = (kind: string) => happenings.some((one) => one.kind === kind);
  const outcome = happenings.filter(({ kind }) => ['falls', 'far', 'pegged', 'shows', 'across', 'locked', 'climbs out'].includes(kind)).at(-1);
  const latest = (kind: string) => outcome?.kind === kind && time - outcome.at < SAID_FOR;
  if (has('locked')) return 'Every stone locked. Safe as houses.';
  if (has('across')) return 'Across. Now the lever.';
  if (latest('falls') || latest('climbs out')) return 'That was one of them.';
  if (latest('far')) return 'Too far to reach. One beside those you know.';
  if (latest('pegged')) return 'That one’s pegged. Hold it to take the peg out.';
  if (latest('shows')) return 'The one that shines sounds solid.';
  if (isPegging) return 'Pegs in hand. Tap the pouch to put them by.';
  const steps = happenings.filter(({ kind }) => kind === 'steps').length;
  if (steps === 0 && !has('pegs')) return time % 9 < 5 ? 'A number: the false ones in the eight round it.' : cursor === undefined ? 'Tap a stone that must be sound.' : 'Space tries a stone, R pegs it.';
  if (!has('pegs')) return cursor === undefined ? 'Hold a stone to peg it as false.' : 'R pegs a stone as false.';
  if (!has('sweeps')) return cursor === undefined ? 'All its false ones pegged? Tap a number.' : 'All its false ones pegged? Space on a number.';
  return undefined;
}

export function resultWords({ grade, noises, mistakes }: MinigameResult): string {
  if (noises === 0 && mistakes === 0) return grade === 'well' ? 'Across, and not a foot wrong.' : 'Across, one careful stone at a time.';
  if (noises === 0) return 'Across, with a good ear.';
  return noises === 1 ? 'Across, but for one stone.' : noises > 3 ? 'Across, by way of the cellar.' : 'Across, by paw and claw.';
}
