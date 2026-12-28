// What is said while Bat tries his kit: what the button does now, and the row.
import { lieOf } from '../../ropes/ropes';
import type { MinigameResult } from '../frame';
import type { Says } from '../minigame';
import type { Kit, Next } from './kit';
import { KIT } from './measures';

const TASK = 'Go where you like. Hold, and let go.';
/** What he is about, in the corner. */
export const taskNow = ({ doing, across }: Kit) => (doing !== 'pulls tight' ? TASK : across!.tight >= KIT.across.tight ? 'Tight. Let go!' : 'Hold, and pull it tight.');
export const INTRO = 'All of the roof is Bat’s.';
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

// In a heist: the plan told, and he goes by it.
export const OVER_INTRO = 'And Bat goes over the roofs.';
export const OVER_TOLD = 'And Bat goes over the roofs.';
/** Why he does not throw the lever that he lands beside, said for so long: it is why there is a rope at all. */
const LEVER = 'Bat’s too light for the lever. So he brought a rope.';
const LEVER_SAID = 3;
export function overSays(kit: Kit, stage: 'over' | 'strings' | 'done', base: Says, isBridge: boolean, isOverIt: boolean): Says {
  if (stage === 'done') return { ...base, task: 'The rope is tight.', now: 'And Bat leaves the rope. We’ll need it later.' };
  if (stage === 'strings') return kit.doing === 'pulls tight' ? base : kit.doing === 'throws across' ? { task: 'Over it goes.', left: '' } : { task: `Aim ${isBridge ? 'over the gap' : 'at the other window'}. Hold, and let go to throw.`, left: '', ...(isBridge && kit.time - kit.since < LEVER_SAID ? { now: LEVER } : kit.across ? { now: 'There. Let go to throw.' } : {}) };
  return { ...base, ...(isOverIt && { now: 'It’s right under him. Let go, and drop.' }), task: isBridge ? 'Over the roofs, to the gap in the bridge.' : 'Over the roofs, to the open window.' };
}
export const overVerdict = ({ grade }: Pick<MinigameResult, 'grade'>): string => (grade === 'well' ? 'Over, and the way left behind him.' : 'The long way over, and the rope is there.');
