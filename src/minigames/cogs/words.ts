// What is said at the clockwork: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { CogsRun } from './cogs';
import type { Works } from './works';

export const INTRO = 'This has stopped, and we need it going. Our mouse starts it.';
export const INTRO_FOR_GRILLE = 'That grille goes up by clockwork.';
export const INTRO_FOR_CLOCK = 'The mouse starts the clock: we’ll need it to strike.';
export const INTRO_FOR_LIFT = 'This clock drives the lift. Our mouse starts it.';
export const TASK = 'Turn the gold wheel as shown.';
export const TASK_FOR_TWO = 'Turn both gold wheels as shown.';
export const taskOf = ({ goals }: Works): string => (goals.length > 1 ? TASK_FOR_TWO : TASK);
const SAID_FOR = 3;

export function saysNow({ happenings, time, since, cursor, held, turning }: CogsRun, drivesLift = false): string | undefined {
  // Whatever is put on after it makes what was said before old.
  const last = happenings.filter(({ kind }) => ['no room', 'jams', 'wrong way', 'helped', 'placed'].includes(kind)).at(-1);
  const isLatest = (kind: string) => last?.kind === kind && time - last.at < SAID_FOR;
  if (happenings.some(({ kind }) => kind === 'lifts')) return 'And up it goes.';
  if (happenings.some(({ kind }) => kind === 'strikes')) return 'Hear it strike!';
  if (since !== undefined) return happenings.some(({ kind }) => kind === 'goes') ? (drivesLift ? 'And down it comes.' : 'And the clock goes.') : 'It runs!';
  if (turning.isJammed) return 'Jammed. Two that touch can’t turn the same way.';
  if (isLatest('no room')) return 'No room for that one there.';
  if (isLatest('wrong way')) return 'It turns, but the wrong way. One cog more, or one less.';
  if (isLatest('helped')) return 'That one goes there.';
  if (!happenings.some(({ kind }) => kind === 'turns')) return cursor === undefined ? 'Drag cogs onto the pegs. Those that touch turn each other.' : held === undefined ? 'Arrows choose a cog, Space takes it.' : 'Arrows choose a peg, Space puts it on, R puts it back.';
  return undefined;
}

export function resultWords({ grade, mistakes, clean }: MinigameResult): string {
  if (clean > 0) return grade === 'well' ? 'Running, and every cog right first time.' : 'Running. Every cog right first time.';
  if (mistakes > 0) return 'Running, with a little help.';
  return grade === 'well' ? 'Running like clockwork.' : 'Running at last.';
}
