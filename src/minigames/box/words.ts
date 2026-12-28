// What is said at the puzzle box: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { BoxRun } from './box';

/** What is to be done, and what for (#161). */
export const INTRO = 'A puzzle box: somebody didn’t trust locks. What’s in it comes with us.';
export const TASK = 'Slide the gold bolt out to the right.';

export function saysNow({ happenings, held, cursor, shown, since }: BoxRun): string | undefined {
  const has = (kind: string) => happenings.some((one) => one.kind === kind);
  if (has('open')) return 'And there it is.';
  if (since !== undefined) return 'It’s opening.';
  if (shown) return 'That one, to where it shines.';
  if (!has('settles')) return cursor === undefined ? 'Bolts slide lengthways. Move the ones in its way.' : held === undefined ? 'Arrows choose a bolt, Space takes it.' : 'Arrows slide it, Space lets it go.';
  return undefined;
}

export function resultWords({ grade, mistakes }: MinigameResult, slides: number, best: number): string {
  // What came of it, and how well as a second half at most, with no numbers, for each is recorded (#161).
  if (slides <= best) return 'Open, and what was in it is ours, in as few slides as there are.';
  if (mistakes > 0) return 'Open, with a hint or two, and what was in it is ours.';
  return grade === 'well' ? 'Open, and what was in it is ours.' : 'Open at last, and what was in it is ours.';
}
