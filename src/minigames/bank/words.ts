// What is said during the bank shot: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { BankRun } from './bank';

const NUMBERS = ['no', 'one', 'two', 'three'];
export function taskOf({ cutAt }: BankRun): string {
  const left = cutAt.filter((at) => at === undefined).length;
  return left === 0 ? 'All down.' : left === 1 ? 'Cut the rope round the corner.' : `Cut the ${NUMBERS[left] ?? left} ropes round the corner.`;
}

const SAID_FOR = 1.5;
export function saysNow(run: BankRun): string | undefined {
  const { happenings, time, bank, flight, showing } = run;
  if (showing !== undefined) return bank.ropes.length > 1 ? `Rope ${showing + 1} of ${bank.ropes.length}.` : 'There it is.';
  const latest = happenings.filter(({ kind }) => kind !== 'loosed' && kind !== 'bounced').at(-1);
  if (latest && time - latest.at < SAID_FOR) {
    if (latest.kind === 'whisker') return 'By a whisker! A second back.';
    if (latest.kind === 'cut') return 'Snip.';
    if (latest.kind === 'rang') return 'The bell! They heard that.';
    if (latest.kind === 'so close') return 'So close!';
    if (latest.kind === 'missed') return happenings.at(-2)?.kind === 'so close' ? 'So close!' : 'Wide.';
    if (latest.kind === 'nothing there' && !run.isOnShield) return 'Nothing there to bounce off. Find a shield.';
  }
  if (flight) return undefined;
  const loosed = happenings.filter(({ kind }) => kind === 'loosed').length;
  if (!run.isOnShield) return loosed ? undefined : 'Point at a shield.';
  if (!loosed) return run.isHeld ? 'Bring the dots on to a rope, and let go.' : 'Hold, to aim finely.';
  if (bank.bells.length && loosed === 1) return 'Mind the bell. Past it by a whisker gives a second back.';
  return undefined;
}

export function resultWords({ grade, mistakes, clean }: MinigameResult, left: number): string {
  if (left > 0) return 'That will have to do. The others can pull it down.';
  if (mistakes === 0) return clean ? 'Not one wasted, and by a whisker.' : 'Not one wasted.';
  return grade === 'well' ? 'All down, and quick about it.' : grade === 'slowly' ? 'All down, in the end.' : 'All down. They will have heard that.';
}
