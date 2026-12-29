// Scripts that play the bonk, each by its own kind: patient (closes in only just after he has looked), hasty (walks straight
// up), a runner, and one who does nothing.
import { BONKS, type BonkRun } from '../../src/minigames/bonk/bonk';
import { pressed } from '../../src/minigames/pressed';
import { patience, towards } from '../../src/minigames/bonk/patience';
import type { Asked } from '../../src/minigames/frame';

const NOTHING: Asked = { right: 0, up: 0, press: false, isHeld: false };
export type Bonker = 'patient' | 'hasty' | 'runner' | 'idle';

export function playBonk(run: BonkRun, kind: Bonker): BonkRun {
  const patient = patience(run);
  const straight = (): Asked => (run.canBonk ? { ...NOTHING, deeds: pressed(run.deeds, BONKS) } : { ...NOTHING, ...towards(run.player, run.guard), fast: kind === 'runner' });
  const ask = { patient, hasty: straight, runner: straight, idle: () => NOTHING }[kind];
  while (!run.result && run.time < 200) run.tick(1 / 60, ask());
  return run;
}
