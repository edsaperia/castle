// What is said while Dog walks in the great wheel.
import type { WheelWalk } from './wheel';

export const TASK = 'The bridge is up. Walk it down, in the great wheel.';
export const INTRO = 'And Dog gets the gate. It’s a big gate.';
export const FOR_US = 'Dog lets the bridge down, for our way out.';

export function saysNow({ phase, share, isTreading }: WheelWalk): string | undefined {
  if (phase === 'there') return 'Down it comes. That’s our way out.';
  if (phase !== 'walks' || isTreading) return undefined;
  return share < 0.02 ? 'Hold to walk.' : 'It stays where she leaves it. Walk on.';
}

export const VERDICTS = { well: 'The bridge is down.', slowly: 'The bridge is down, in her own time.', badly: 'The bridge is down, at last.' } as const;
