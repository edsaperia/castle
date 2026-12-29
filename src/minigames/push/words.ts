// What is said during Dog's push: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { PushRun } from './run';

const SAID_FOR = 1.8;
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five'];

/** The task; with a grille, what the plates are for. */
export function taskOf(run: PushRun, hasGrille = false): string {
  const { board } = run.puzzle;
  const left = board.plates.filter((plate) => !run.state.crates.includes(plate)).length;
  if (left === 0) return hasGrille ? 'Every plate held down: the grille is up.' : 'Every plate held down.';
  const all = board.plates.length;
  if (all === 1) return hasGrille ? 'A crate on the plate lifts the grille.' : 'Push the crate on to the plate.';
  return hasGrille ? `Crates on the ${NUMBERS[all] ?? all} plates lift the grille.` : `Push the crates on to the ${NUMBERS[all] ?? all} plates.`;
}

/** What is left to do, in a word or two, for beside the clock. */
export function leftOf(run: PushRun): string | undefined {
  const { board } = run.puzzle;
  const left = board.plates.filter((plate) => !run.state.crates.includes(plate)).length;
  return left === 0 ? undefined : left === 1 ? 'one plate to go' : `${NUMBERS[left] ?? left} plates to go`;
}

export function saysNow(run: PushRun, hasGrille = false): string | undefined {
  const { happenings, time, holding, round, help } = run;
  const latest = happenings.at(-1);
  const just = (kind: string) => latest?.kind === kind && time - latest.at < SAID_FOR;
  if (just('done') || run.took < run.time) return hasGrille ? 'The grille goes up. Good dog.' : 'Held. Good dog.';
  if (just('plate')) return 'That one’s held.';
  if (just('again')) return 'From the start.';
  if (just('undo')) return 'Back one.';
  if (just('nothing to hold')) return 'Nothing to hold here: stand beside a crate.';
  if (help) return 'Follow the paw prints: they show the next move.';
  if (just('blocked')) {
    if (run.blocked === 'pull') return 'No room behind our dog to pull it.';
    if (run.blocked === 'crate') return holding ? 'It won’t go: something is behind it.' : 'It won’t go: something is behind it. Tap to take hold, then back away to pull.';
    if (run.blocked === 'barrel') return 'Barrels: too heavy for our dog to shift. Find a way round.';
    return 'Stone: the dog can’t go that way.';
  }
  if (holding) return 'Holding on: back away to pull, or push on.';
  const pushed = happenings.some(({ kind }) => kind === 'push' || kind === 'pull');
  if (!pushed) return round <= 2 ? 'Walk into a crate to push it. Tap to take hold, then back away to pull.' : 'Walk into a crate to push it; tap to take hold and pull.';
  return undefined;
}

export function resultWords({ grade, isHelped }: MinigameResult & { isHelped?: boolean }, run: PushRun): string {
  const extra = run.moves - run.puzzle.best;
  // What came of it first: the way is clear (#161).
  if (isHelped) return 'The way is clear, with a little help.';
  if (extra <= 0) return grade === 'well' ? 'The way is clear, in the fewest pushes there are.' : 'The way is clear, in the fewest pushes, if not the quickest.';
  if (grade === 'well') return 'The way is clear, and quick about it.';
  return grade === 'slowly' ? 'The way is clear, in the end.' : 'The way is clear. That took some shifting.';
}

/** And in a heist, once the way is clear, for whoever it was cleared for. Never a sneer at whoever took a while, or undid a move (#466). */
export function clearedWords(grade: MinigameResult['grade'], forWho: string): string {
  const they = `${forWho[0].toUpperCase()}${forWho.slice(1)}`;
  return grade === 'well' ? `Cleared, and quick. ${they} won’t even slow down.` : grade === 'slowly' ? `Cleared. ${they} can come through.` : 'Cleared, though it took some shifting.';
}

/** Said as she begins, in a heist. */
export const shiftsFor = (forWho: string): string => `These are in ${forWho}’s way, so our dog shifts them.`;
