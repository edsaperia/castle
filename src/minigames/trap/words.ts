// What is said on the trap floor: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { TrapRun } from './trap';

export const INTRO = 'Mind the floor, Mouse. Some of it isn’t.';
export const TASK = 'Get across. Some of the stones are false.';
const SAID_FOR = 2.2;

export function saysNow({ happenings, time, cursor }: TrapRun): string | undefined {
  const has = (kind: string) => happenings.some((one) => one.kind === kind);
  const outcome = happenings.filter(({ kind }) => ['falls', 'far', 'pegged', 'shows', 'across', 'locked', 'climbs out'].includes(kind)).at(-1);
  const latest = (kind: string) => outcome?.kind === kind && time - outcome.at < SAID_FOR;
  if (has('locked')) return 'Every stone locked. Safe as houses.';
  if (has('across')) return 'Across. Now the lever.';
  if (latest('falls') || latest('climbs out')) return 'That was one of them.';
  if (latest('far')) return 'Too far to reach. One beside those you know.';
  if (latest('pegged')) return 'That one’s pegged. Hold it to take the peg out.';
  if (latest('shows')) return 'The one that shines sounds solid.';
  if (!has('steps')) return cursor === undefined ? 'A number is how many beside it are false. Tap a stone to try it.' : 'A number is how many beside it are false. Space tries a stone, R pegs it.';
  if (!has('pegs') && happenings.filter(({ kind }) => kind === 'steps').length >= 2) return cursor === undefined ? 'Hold a stone to peg it as false.' : 'R pegs a stone as false.';
  return undefined;
}

export function resultWords({ grade, noises, mistakes }: MinigameResult): string {
  if (noises === 0 && mistakes === 0) return grade === 'well' ? 'Across, and not a foot wrong.' : 'Across, one careful stone at a time.';
  if (noises === 0) return 'Across, with a good ear.';
  return noises === 1 ? 'Across, but for one stone.' : noises > 3 ? 'Across, by way of the cellar.' : 'Across, by paw and claw.';
}
