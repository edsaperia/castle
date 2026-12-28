// What is said at the pipes: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import { tapsBetween } from './course';
import type { PipesRun } from './pipes';

export const INTRO = 'And Mouse turns the water off.';
export const TASK = 'Turn the pipes, so that the water runs to the goose.';
const SAID_FOR = 2.4;

export function saysNow({ happenings, time, since, cursor }: PipesRun): string | undefined {
  if (happenings.some(({ kind }) => kind === 'dry')) return 'And the fountain stops.';
  if (since !== undefined) return 'Out at the goose!';
  const last = happenings.filter(({ kind }) => kind !== 'further').at(-1);
  const isLatest = (kind: string) => last?.kind === kind && time - last.at < SAID_FOR;
  if (isLatest('helped')) return 'That one goes so.';
  if (isLatest('nothing there')) return 'No pipe there.';
  if (!happenings.some(({ kind }) => kind === 'turned')) return cursor === undefined ? 'Tap a pipe to turn it. Blue glass has water in it.' : 'Arrows choose a pipe, Space turns it.';
  if (happenings.filter(({ kind }) => kind === 'turned').length < 4 && isLatest('runs out')) return 'It stops where the next pipe is turned away.';
  return undefined;
}

export function resultWords({ grade, mistakes, clean }: MinigameResult, { course }: PipesRun): string {
  if (clean > 0) return `Turned, and hardly a tap more than the ${tapsBetween(course, course.found, course.answer)} it takes.`;
  if (mistakes > 0) return 'Turned, with a little help.';
  return grade === 'well' ? 'Turned, before anybody missed it.' : 'Turned, in the end.';
}
