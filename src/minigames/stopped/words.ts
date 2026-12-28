// What is said of the guard who goes to see why his wheel has stopped.
import type { StoppedRun } from './stopped';

export const TASK = 'He’s winding our bridge up. Hold the wheel, and let go when he leans his whole weight on it.';
export const INTRO = 'The gate again. And this time there’s somebody in the wheel.';
export const HIMSELF = 'He let it down himself.';

export function saysNow({ phase, isHeld, seconds, mistakes }: Pick<StoppedRun, 'phase' | 'isHeld' | 'seconds' | 'mistakes'>): string | undefined {
  if (phase === 'it goes') return 'It goes again, he thinks.';
  if (phase === 'gives up') return 'He’s given it up. He’ll look again.';
  if (phase === 'dizzy') return HIMSELF;
  return phase === 'winds' && !isHeld && (seconds > 3 || mistakes > 0) ? 'Hold on to the wheel.' : undefined;
}
