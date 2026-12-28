// What is said while Bat tries his kit: what the button does now, and the row.
import { lieOf } from '../../ropes/ropes';
import type { Kit, Next } from './kit';
import { KIT } from './measures';

const TASK = 'Go where you like. Hold, and let go.';
/** What he is about, in the corner. */
export const taskNow = ({ doing, across }: Kit) => (doing !== 'pulls tight' ? TASK : across!.tight >= KIT.across.tight ? 'Tight. Let go!' : 'Hold, and pull it tight.');
export const INTRO = 'The whole of the roof is yours.';
export const BUTTONS: Readonly<Record<Next, string>> = { leap: 'Leap', 'run along': 'Along', climb: 'Up', hook: 'Hook', glide: 'Wings', 'let go': 'Let go', slide: 'Down', throw: 'Throw', pull: 'Pull' };

export function saysNow({ happenings, time, doing, across }: Kit): string | undefined {
  if (doing === 'aims across' && time - (happenings.at(-1)?.at ?? 0) > 1.2) return across ? (lieOf(across.rope) === 'level' ? 'Level: somebody could walk it. Let go to throw.' : 'It slopes: somebody could slide down it. Let go to throw.') : 'Nothing there to hold. Turn a little.';
  // The bar is where these words would be.
  if (doing === 'pulls tight') return undefined;
  const last = happenings.at(-1);
  if (!last) return undefined;
  if (last.kind === 'is tight, level' && time - last.at < 3) return 'And Bat ties a rope across. It isn’t for Bat.';
  if (last.kind === 'is tight, sloping' && time - last.at < 3) return 'And Bat ties a rope, going down. That’s for somebody in a hurry.';
  if (time - last.at > 1.2) return undefined;
  if (last.kind === 'is caught') return 'His wings have him.';
  if (last.kind === 'over the top') return 'And over.';
  if (last.kind === 'stands') return 'The rope stays, for somebody.';
  if (last.kind === 'falls short') return 'Nothing there to hold.';
  if (last.kind === 'slips') return 'Too hard: the hook came off.';
  if (last.kind === 'up the rope') return 'And there it is.';
  return undefined;
}
