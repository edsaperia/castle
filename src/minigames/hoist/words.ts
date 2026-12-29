// What is said of the guard who goes up with the hoist.
import type { Round } from '../frame';
import type { HoistRun } from './hoist';

const PLAN = 'The mill has stopped. When the guard hangs on the rope to see why, haul, and up he goes. Let go while he’s up there.';
export const taskOf = (isBeforeVault = false): string => `${isBeforeVault ? 'The river stands before the vault. ' : ''}${PLAN}`;
export const TASK = PLAN;
export const INTRO = 'And the dog stops the mill. The guard in there will want to know why.';
export const WENT_UP = 'He went up to see.';
export const RUNS_OFF_VAULT = 'And the river runs off, from before the vault.';

export function saysNow({ phase, isHeld, seconds }: Pick<HoistRun, 'phase' | 'isHeld' | 'seconds'>, round: Round): string | undefined {
  if (phase === 'stuck' || phase === 'over') return WENT_UP;
  if (phase === 'works' && isHeld && seconds > 3) return 'It goes for as long as she hauls.';
  if (phase === 'hauls' && isHeld) return 'Here comes the river…';
  // When, his feet say. That it takes as long to stop is only told once she has let go, in the first round.
  if (phase === 'rides') return round === 1 && !isHeld ? 'The river takes a moment to stop, too.' : undefined;
  if (phase === 'it goes') return 'It goes again, he thinks.';
  if (phase === 'gives up') return 'He’s given it up. He’ll look again.';
  if (phase === 'let down') return 'And it let him down again.';
  return phase === 'drops off' ? 'Not high enough: he only let go.' : undefined;
}
