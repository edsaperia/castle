// What is said as Dog hauls the vault's great door open: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { TugKind, TugRun } from '../tug/tug';

const SAID_FOR = 1.4;

export const INTRO = 'And this is what we bring a dog for.';
export const TASK = 'Haul the great door open.';
export const taskOf = (run: TugRun): string => (run.flungAt === undefined ? TASK : 'It’s open.');

export function saysNow(run: TugRun): string | undefined {
  const { happenings, time, phase, dug, isDown } = run;
  if (run.flungAt !== undefined) return phase === 'flies' ? 'And let go…' : 'Good dog.';
  if (phase === 'heaves all') return dug === undefined ? undefined : 'NOW LET GO!';
  if (phase === 'rages') return dug === undefined ? 'Dig in! It’s going.' : 'It’s going. Hold on… hold on…';
  const has = (kind: TugKind) => happenings.some((one) => one.kind === kind);
  const just = (kind: TugKind) => happenings.some((one) => one.kind === kind && time - one.at < SAID_FOR);
  if (isDown) return just('slips') ? 'Her paws slipped: she can’t dig in for ever.' : 'Back to it.';
  if (just('held on')) return 'It swung back. Let go as it pulls its hardest.';
  if (just('dragged')) return 'Dig in before it swings to: watch the red spots.';
  if (just('jerked')) return 'Not while it pulls: wait till the chain hangs slack.';
  if (!has('digs in')) return 'Hold until four yellow spots are lit, then let go to heave.';
  if (!has('heaves') && phase === 'rests' && dug !== undefined) return 'The chain is slack: let go, and heave.';
  if (phase === 'tells' && !has('holds')) return 'Red spots: it’s about to swing to. Hold on.';
  if (just('feints')) return 'Only a creak.';
  return undefined;
}

export function resultWords({ grade }: MinigameResult, run: TugRun): string {
  if (run.mistakes === 0) return 'Open, and it never moved her.';
  if (grade === 'well') return 'Open, in no time at all.';
  return grade === 'slowly' ? 'Open, in the end.' : 'Open. It’s a heavy door.';
}
