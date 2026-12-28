// What is said during Dog's tug: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { TugKind, TugRun } from './tug';

const SAID_FOR = 1.4;

export const TASK = 'A portcullis, and a guard on its chain. Haul it up.';
export const taskOf = (run: TugRun): string => (run.flungAt === undefined ? 'Haul him over the gold line to lift the gate.' : 'Up it goes.');

export function saysNow(run: TugRun): string | undefined {
  const { happenings, time, phase, dug, isDown } = run;
  if (run.flungAt !== undefined) return phase === 'flies' ? 'And let go…' : 'Good dog. Up it goes, and out he goes.';
  if (phase === 'heaves all') return dug === undefined ? undefined : 'NOW LET GO!';
  if (phase === 'rages') return dug === undefined ? 'Dig in! He has lost his temper.' : 'Hold on… hold on…';
  const has = (kind: TugKind) => happenings.some((one) => one.kind === kind);
  const just = (kind: TugKind) => happenings.some((one) => one.kind === kind && time - one.at < SAID_FOR);
  if (isDown) return just('slips') ? 'Her paws slipped: she can’t dig in for ever.' : 'Back to it.';
  if (just('held on')) return 'She held on too long. Let go of it as he pulls his hardest.';
  if (just('dragged')) return 'Dig in before he pulls: watch the red spots.';
  if (just('jerked')) return 'Not while he pulls: wait till he rests.';
  if (!has('digs in')) return 'Hold to dig in, and let go to heave.';
  if (!has('heaves') && phase === 'rests' && dug !== undefined) return 'He rests: let go, and heave.';
  if (phase === 'tells' && !has('holds')) return 'He is about to pull. Dig in, and hold.';
  if (just('feints')) return 'He only made as if to.';
  return undefined;
}

export function resultWords({ grade }: MinigameResult, run: TugRun): string {
  if (run.mistakes === 0) return 'Through, and he never moved her.';
  if (grade === 'well') return 'Through, and he never saw it coming.';
  return grade === 'slowly' ? 'Through, in the end.' : 'Through. He put up a fight for it.';
}
