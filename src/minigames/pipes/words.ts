// What is said at the pipes: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { PipesRun } from './pipes';

/** What is to be done, and what for (#161): the one who minds the fountain goes to look (heist/fountain.ts). */
export const INTRO = 'Our mouse turns off the fountain, and the one who minds it goes to look.';
export const TASK = 'Turn the pipes: the water is to run to the copper goose, not to the fountain.';
const SAID_FOR = 2.4;

export function saysNow({ happenings, time, since, cursor }: PipesRun): string | undefined {
  if (happenings.some(({ kind }) => kind === 'dry')) return 'And there’s the fountain, stopped.';
  if (since !== undefined) return 'Out at the goose!';
  const last = happenings.filter(({ kind }) => kind !== 'further').at(-1);
  const isLatest = (kind: string) => last?.kind === kind && time - last.at < SAID_FOR;
  if (isLatest('helped')) return 'That one goes so.';
  if (isLatest('nothing there')) return 'No pipe there.';
  if (!happenings.some(({ kind }) => kind === 'turned')) return cursor === undefined ? 'Tap a pipe, or drag it round. Blue is water.' : 'Arrows choose a pipe, Space turns it.';
  if (happenings.filter(({ kind }) => kind === 'turned').length < 4 && isLatest('runs out')) return 'It stops where the next pipe is turned away.';
  return undefined;
}

export function resultWords({ grade, mistakes, clean }: MinigameResult, { taps }: PipesRun): string {
  if (clean > 0) return `Turned, in ${taps} turns.`;
  if (mistakes > 0) return 'Turned, with a little help.';
  return grade === 'well' ? 'Turned, before anybody missed it.' : 'Turned, in the end.';
}
