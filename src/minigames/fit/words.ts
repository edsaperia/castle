// What is said while Mouse is at the lock: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import { FIT, TELLS_WRONG } from './measures';
import type { FitRun } from './fit';

export const INTRO = 'A lock, between us and the way on. That’s what our mouse is for.';
export const TASK = 'Fill the lock with its pieces.';

/** What has just happened is said for so long, in seconds. */
const SAID_FOR = 1.8;

/** `isCell` for the door of a dungeon's cell, which Mouse opens for somebody else; `opens` is said as the lock gives. */
export function saysNow(run: FitRun, isCell = false, opens = isCell ? 'There. Open.' : 'And in we go.'): string | undefined {
  const { happenings, time, puzzle: { round, pieces }, homes } = run;
  const has = (kind: string) => happenings.some((one) => one.kind === kind);
  const outcome = happenings.filter(({ kind }) => kind !== 'over its place' && kind !== 'taken').at(-1);
  // What became of the last piece let go is said until another is taken, and no longer (#382).
  const isTaking = happenings.filter(({ kind }) => kind !== 'over its place').at(-1)?.kind === 'taken';
  const latest = (kind: string) => !isTaking && outcome?.kind === kind && time - outcome.at < SAID_FOR;
  if (has('door')) return opens;
  if (has('full')) return 'That’s the one.';
  if (latest('helped')) return 'That one found its own place.';
  if (latest('nearly')) return `Nearly. A little ${run.nearly}.`;
  if (latest('turned wrong')) return 'Turn it first.';
  if (latest('slips')) return 'It doesn’t fit there.';
  // That pieces turn is said until one has been turned, in every round where they do: nothing else shows it.
  if (FIT[round].turns && !has('turned')) return run.paws.isByKeys ? 'R turns a piece. Space takes it, and lets it go.' : has('home') ? 'Tap a piece to turn it.' : 'Tap a piece to turn it. Drag it into the lock.';
  if (!has('home')) {
    if (!has('taken')) return run.paws.isByKeys ? 'Space takes a piece, and lets it go.' : 'Drag a piece into the lock.';
    if (round === 1) return 'It goes where the lock glows.';
  }
  if (time - (happenings.at(-1)?.at ?? 0) > TELLS_WRONG && run.isSpoilt) return 'Something’s in the wrong place. Take it out again.';
  if (homes === pieces.length - 1) return 'One more.';
  return undefined;
}

/** `isPartOnly` where the lock was not all that kept the door shut. */
export function resultWords({ grade, mistakes, clean, seconds, par }: MinigameResult, pieces: number, isPartOnly = false): string {
  if (isPartOnly) return mistakes > 0 ? 'Unlocked, with a little luck.' : clean === pieces ? 'Unlocked, and every piece right first time.' : 'Unlocked. That’s our part.';
  if (mistakes > 0) return mistakes > pieces / 2 ? 'Open. The lock did most of it.' : 'Open, with a little luck.';
  if (clean === pieces) return 'Open, and every piece right first time.';
  if (grade === 'well') return 'Open, as if it had never been shut.';
  return seconds <= par ? 'Open, and in good time.' : 'Open, in the end.';
}
