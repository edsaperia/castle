// What is said during the bank shot: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import { metres } from '../../scale';
import { turnTo } from '../../sums';
import type { BankRun } from './bank';
import type { Wide } from './path';

const NUMBERS = ['no', 'one', 'two', 'three'];
export function taskOf({ cutAt }: BankRun): string {
  const left = cutAt.filter((at) => at === undefined).length;
  return left === 0 ? 'All down.' : left === 1 ? 'Cut the rope round the corner.' : `Cut the ${NUMBERS[left] ?? left} ropes round the corner.`;
}

/** How a bolt that cut nothing went by. */
function wideWords(wide: Wide | undefined): string {
  if (!wide) return 'Nowhere near. Look for the gold ropes.';
  const { off, goes } = wide;
  if (goes !== 'by') return goes === 'over' ? 'Over the top of it.' : 'Under it.';
  return off < metres(0.35) ? 'Just wide.' : off < metres(0.75) ? 'Wide, by half a metre.' : off < metres(1.5) ? 'Wide, by a metre.' : 'Wide, by two metres.';
}

/** Once a rope is down: which way the shield is for one that still hangs. */
function whereNext({ bank, cutAt, yaw }: BankRun): string | undefined {
  const next = cutAt.findIndex((at) => at === undefined);
  if (next < 0 || cutAt.every((at) => at === undefined)) return next < 0 ? undefined : 'Point at a shield.';
  const { x, z } = bank.shields[bank.ways[next].shields[0]].at;
  const turn = turnTo(yaw, Math.atan2(bank.feet.x - x, bank.feet.z - z));
  return `The next rope wants another shield, to the ${turn > 0 ? 'left' : 'right'}.`;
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
    if (latest.kind === 'missed') return happenings.at(-2)?.kind === 'so close' ? 'So close!' : wideWords(run.wentWide);
    if (latest.kind === 'nothing there' && !run.isOnShield) return 'Nothing there to bounce off. Find a shield.';
  }
  if (flight) return undefined;
  const loosed = happenings.filter(({ kind }) => kind === 'loosed').length;
  if (!run.isOnShield) return loosed ? whereNext(run) : 'Point at a shield.';
  if (run.isOnRope !== undefined) return run.isHeld ? 'On it. Let go!' : 'On it. Hold, and let go.';
  // The one that has done its work is no more use.
  if (run.cutAt.some((at) => at !== undefined) && run.bank.ways.every(({ shields: [first] }, i) => run.cutAt[i] !== undefined || first !== run.shield)) return whereNext(run);
  if (run.wide) return 'Turn a little, to close the red gap.';
  // On the screen the dots cross many a rope that they never get to.
  if (!loosed) return run.isHeld ? 'The dots stop short. Point them at the rope.' : 'Hold, to aim finely.';
  if (bank.bells.length && loosed === 1) return 'Mind the bell. Past it by a whisker gives a second back.';
  return undefined;
}

export function resultWords({ grade, mistakes, clean }: MinigameResult, left: number): string {
  if (left > 0) return 'That will have to do. The others can pull it down.';
  if (mistakes === 0) return clean ? 'All down, and not a bolt wasted, by a whisker.' : 'All down, and not a bolt wasted.';
  return grade === 'well' ? 'All down, and quick about it.' : grade === 'slowly' ? 'All down, in the end.' : 'All down. They will have heard that.';
}
