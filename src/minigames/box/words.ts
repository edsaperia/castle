// What is said at the puzzle box: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { BoxRun } from './box';

export const INTRO = 'A puzzle box. Somebody didn’t trust locks.';
export const TASK = 'Slide the gold bolt out to the right.';

export function saysNow({ happenings, held, cursor, shown, since }: BoxRun): string | undefined {
  const has = (kind: string) => happenings.some((one) => one.kind === kind);
  if (has('open')) return 'And there it is.';
  if (since !== undefined) return 'It’s opening.';
  if (shown) return 'That one, to where it shines.';
  if (!has('settles')) return cursor === undefined ? 'Every bolt slides along its own groove. Move the ones in its way.' : held === undefined ? 'Arrows choose a bolt, Space takes it.' : 'Arrows slide it, Space lets it go.';
  return undefined;
}

export function resultWords({ grade, mistakes }: MinigameResult, slides: number, best: number): string {
  const many = `${slides} slides`;
  if (slides <= best) return `Open in ${many}. It can’t be done in fewer.`;
  if (mistakes > 0) return `Open, with a hint or two. ${best} slides would do it.`;
  return grade === 'well' ? `Open in ${many}. ${best} would do it.` : `Open at last, in ${many}. ${best} would do it.`;
}
