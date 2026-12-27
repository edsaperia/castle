// What is said during Dog's push: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import { next } from './puzzle';
import type { PushRun } from './run';

const SAID_FOR = 1.8;
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five'];

export function taskOf(run: PushRun): string {
  const { board } = run.puzzle;
  const left = board.plates.filter((plate) => !run.state.crates.includes(plate)).length;
  if (left === 0) return 'Every plate held down.';
  const all = board.plates.length;
  return `Push the crates on to the ${NUMBERS[all] ?? all} plates.`;
}

/** What is left to do, in a word or two, for beside the clock. */
export function leftOf(run: PushRun): string {
  const { board } = run.puzzle;
  const left = board.plates.filter((plate) => !run.state.crates.includes(plate)).length;
  return left === 0 ? 'all held' : left === 1 ? 'one plate to go' : `${NUMBERS[left] ?? left} plates to go`;
}

export function saysNow(run: PushRun): string | undefined {
  const { happenings, time, holding, round, help } = run;
  const latest = happenings.at(-1);
  const just = (kind: string) => latest?.kind === kind && time - latest.at < SAID_FOR;
  if (just('done') || run.took < run.time) return 'Held. Good dog.';
  if (just('plate')) return 'That one’s held.';
  if (just('again')) return 'From the start.';
  if (just('undo')) return 'Back one.';
  if (help) return 'Follow the paw prints: they show the next move.';
  if (just('blocked') && happenings.filter(({ kind }) => kind === 'push' || kind === 'pull').length < 3) {
    const ahead = next(run.puzzle.board, run.state.dog, run.facing);
    return ahead >= 0 && run.state.crates.includes(ahead) ? 'It won’t go: something is behind it. Hold on and back away to pull.' : 'In the way.';
  }
  if (holding) return 'Holding on: back away to pull, or push on.';
  const pushed = happenings.some(({ kind }) => kind === 'push' || kind === 'pull');
  if (!pushed) return round <= 2 ? 'Walk into a crate to push it. Tap to take hold, then back away to pull.' : 'Walk into a crate to push it; tap to take hold and pull.';
  if (round === 1 && !happenings.some(({ kind }) => kind === 'pull') && run.moves >= 4) return 'Stuck against a wall? Tap to take hold, then back away to pull.';
  return undefined;
}

export function resultWords({ grade, isHelped }: MinigameResult & { isHelped?: boolean }, run: PushRun): string {
  const extra = run.moves - run.puzzle.best;
  if (isHelped) return 'Done, with a little help.';
  if (extra <= 0) return grade === 'well' ? 'Done, in the fewest moves there are.' : 'Done, in the fewest moves, if not the quickest.';
  if (grade === 'well') return extra === 1 ? 'Done, and quick, for one move more than need be.' : 'Done, and quick about it.';
  return grade === 'slowly' ? 'Done, in the end.' : 'Done. That took some shifting.';
}
