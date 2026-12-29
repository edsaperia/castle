// What is said as Dog stops the mill: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { TugKind, TugRun } from '../tug/tug';

const SAID_FOR = 1.4;
/** Over the stair to the wet cellar. */
export const RUNS_OFF = 'And the water runs out of the cellar.';
/** And where the vault is behind that. */
export const RUNS_OFF_VAULT = 'And the river runs off, from before the vault.';

export const TASK = 'Stop the mill: haul the sluice off its catch, and let it drop.';
/** What it is for, where it is for something: with the mill stopped, the river runs off (src/castle/wetCellar.ts). */
export const taskOf = (run: TugRun, isBeforeVault = false): string => (run.flungAt === undefined ? `${isBeforeVault ? 'The river stands before the vault. ' : ''}Haul the sluice off its catch.` : 'Down it comes.');

export function saysNow(run: TugRun): string | undefined {
  const { happenings, time, phase, dug, isDown } = run;
  if (run.flungAt !== undefined) return phase === 'flies' ? 'And let go…' : 'Good dog. And the mill stops.';
  if (phase === 'heaves all') return dug === undefined ? undefined : 'NOW LET GO!';
  if (phase === 'rages') return dug === undefined ? 'Dig in! It is off its catch.' : 'It is off its catch. Hold on… hold on…';
  const has = (kind: TugKind) => happenings.some((one) => one.kind === kind);
  const just = (kind: TugKind) => happenings.some((one) => one.kind === kind && time - one.at < SAID_FOR);
  if (isDown) return just('slips') ? 'Her paws slipped: she can’t dig in for ever.' : 'Back to it.';
  if (just('held on')) return 'It caught again. Let go as the river pulls its hardest.';
  if (just('dragged')) return 'Dig in before the river pulls: watch the red spots.';
  if (just('jerked')) return 'Not while the river pulls: wait till the chain hangs slack.';
  if (!has('digs in')) return 'Hold to dig in, and let go to heave.';
  if (!has('heaves') && phase === 'rests' && dug !== undefined) return 'The chain is slack: let go, and heave.';
  if (phase === 'tells' && !has('holds')) return 'The river is about to pull. Dig in, and hold.';
  if (just('feints')) return 'Only a ripple.';
  return undefined;
}

export function resultWords({ grade }: MinigameResult, run: TugRun): string {
  if (run.mistakes === 0) return 'The mill is stopped, and the river never moved her.';
  if (grade === 'well') return 'The mill is stopped, in no time at all.';
  return grade === 'slowly' ? 'The mill is stopped, in the end.' : 'The mill is stopped. The river put up a fight for it.';
}
