// What is said while Bat tries his kit: what the button does now, and the row.
import { lieOf } from '../../ropes/ropes';
import type { MinigameResult } from '../frame';
import type { Says } from '../minigame';
import type { Kit, Next } from './kit';
import { KIT } from './measures';

const TASK = 'Go where you like. Hold, and let go.';
/** What he is about, in the corner. */
export const taskNow = ({ doing, across }: Kit) => (doing !== 'pulls tight' ? TASK : across!.tight >= KIT.across.tight ? 'Tight. Let go!' : 'Hold, and pull it tight.');
export const INTRO = 'All of the roof is the bat’s. Nothing to fetch tonight: try it all.';
const BUTTONS: Readonly<Record<Next, string>> = { leap: 'Leap', 'run along': 'Along', climb: 'Up', hook: 'Hook', glide: 'Wings', 'let go': 'Let go', slide: 'Down', throw: 'Throw', pull: 'Pull' };

/** It says to let go of the hook only while it would catch. */
export const buttonOf = (kit: Kit): string => (kit.doing === 'draws in' || (kit.doing === 'aims across' && !isReaching(kit)) ? 'Whirl' : kit.doing === 'aims across' ? 'Let go' : BUTTONS[kit.next]);
/** Whether the hook would catch if he let go of it now. */
export const isReaching = ({ doing, across }: Kit): boolean => doing === 'aims across' && (across?.reach ?? 0) >= KIT.whirl.catches;
const TOO_SHORT = 'Too short. He draws it in.';
/** How far the line is drawn, of the way: it touches the ring only when the hook would catch, for a stranger saw it touch and was told *Too short*. */
export const drawnReach = (reach: number): number => (reach >= KIT.whirl.catches ? 1 : Math.min(reach, KIT.whirl.catches) * 0.86);
const TOO_HARD = 'Too hard: the hook came off.';
const REACHES = 'It reaches. Let go!';

export function saysNow(kit: Kit): string | undefined {
  const { happenings, time, doing, across } = kit;
  if (doing === 'draws in') return TOO_SHORT;
  if (isReaching(kit)) return REACHES;
  if (doing === 'aims across' && time - (happenings.at(-1)?.at ?? 0) > 1.2) return across ? (lieOf(across.rope) === 'level' ? 'Level: somebody could walk it. Hold, to whirl the hook.' : 'It slopes: somebody could slide down it. Hold, to whirl the hook.') : 'Nothing there to hold. Turn a little.';
  // The bar is where these words would be.
  if (doing === 'pulls tight') return undefined;
  const last = happenings.at(-1);
  if (!last) return undefined;
  if (last.kind === 'is tight, level' && time - last.at < 3) return 'And the bat ties a rope across. He won’t need it.';
  if (last.kind === 'is tight, sloping' && time - last.at < 3) return 'And the bat ties a rope, going down. That’s for somebody in a hurry.';
  if (time - last.at > 1.2) return undefined;
  if (last.kind === 'is caught') return 'His wings have him.';
  if (last.kind === 'over the top') return 'And over.';
  if (last.kind === 'stands') return 'The rope stays, for somebody.';
  if (last.kind === 'falls short') return 'Nothing there to hold.';
  if (last.kind === 'slips') return TOO_HARD;
  if (last.kind === 'up the rope') return 'And there it is.';
  return undefined;
}

// In a heist: the plan told, and he goes by it.
export const OVER_INTRO = 'And the bat goes over the roofs.';
export const OVER_TOLD = 'And the bat goes over the roofs.';
/** Why he does not throw the lever that he lands beside, said for so long: it is why there is a rope at all. */
const LEVER = 'Our bat’s too light for the lever. So he brought a rope.';
const LEVER_SAID = 3;
/** A step at a time: he turns to it, whirls the hook, lets go of it as it reaches, and pulls. */
function stringing(kit: Kit, base: Says, isBridge: boolean): Says {
  const { doing, across, time, since, happenings } = kit;
  if (doing === 'pulls tight') return base;
  if (doing === 'throws across') return { task: 'Over it goes.', left: '' };
  if (doing === 'draws in') return { task: TOO_SHORT, left: '' };
  const task = !across ? happenings.at(-1)?.kind === 'falls short' && time - happenings.at(-1)!.at < LEVER_SAID ? 'Past it. Point the line at the ring.' : 'Point the line at the ring.' : across.reach === undefined ? 'Hold, to whirl the hook.' : 'Let go as it reaches across.';
  const last = happenings.at(-1);
  const now = isReaching(kit) ? REACHES : last?.kind === 'slips' && time - last.at < LEVER_SAID ? TOO_HARD : isBridge && time - since < LEVER_SAID && happenings.at(-1)?.kind === 'aims across' ? LEVER : undefined;
  return { task, left: '', ...(now && { now }) };
}
/**
 * In a heist the button has two names on the way, and keeps each for as long as he is on his feet or in the air, held or
 * not: a stranger could not learn six that changed as walls went by. At a wall either takes him up it.
 */
export const wayButton = ({ doing }: Pick<Kit, 'doing'>): string => (doing === 'leaps' || doing === 'glides' ? 'Wings' : 'Leap');
/** Until his wings have carried him once. */
const HOW = 'Hold: he leaps, and his wings carry him.';
export function overSays(kit: Kit, stage: 'over' | 'strings' | 'done', base: Says, isBridge: boolean, isOverIt: boolean): Says {
  if (stage === 'done') return { ...base, task: 'The rope is tight.', now: 'And the bat leaves the rope. We’ll need it later.' };
  if (stage === 'strings') return stringing(kit, base, isBridge);
  return { ...base, ...(isOverIt && { now: 'It’s right under him. Let go, and drop.' }), left: kit.happenings.some(({ kind }) => kind === 'opens his wings') ? '' : HOW, task: isBridge ? 'To the lamps, at the gap in the bridge.' : 'To the open window.' };
}
/** `isOver` where he threw it from the bridge's other half, and is on this one after. */
export const overVerdict = ({ grade }: Pick<MinigameResult, 'grade'>, isOver: boolean): string => (isOver ? 'And over he goes. That’s our way across, for later.' : grade === 'well' ? 'And that’s our way across, for later.' : 'It took a while. But the rope is there.');
