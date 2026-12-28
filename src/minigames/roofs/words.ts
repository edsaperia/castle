// What is said while Bat tries his kit: what the button does now, and the row.
import type { Kit, Next } from './kit';

export const TASK = 'Go where you like. Hold, and let go.';
export const INTRO = 'The whole of the roof is yours.';
export const BUTTONS: Readonly<Record<Next, string>> = { leap: 'Leap', 'run along': 'Along', climb: 'Up', hook: 'Hook', glide: 'Wings', 'let go': 'Let go', slide: 'Down' };

export function saysNow({ happenings, time }: Kit): string | undefined {
  const last = happenings.at(-1);
  if (!last || time - last.at > 1.2) return undefined;
  if (last.kind === 'is caught') return 'His wings have him.';
  if (last.kind === 'over the top') return 'And over.';
  if (last.kind === 'stands') return 'The rope stays, for somebody.';
  if (last.kind === 'up the rope') return 'And there it is.';
  return undefined;
}
