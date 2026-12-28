// What is said during the drop: the task, what matters just now, and how it went. One voice, as if in one's ear.
import type { MinigameResult } from '../frame';
import { HELP } from './measures';
import type { DropRun } from './drop';

export const INTRO = 'You fly round by yourself. Let go when the mark turns green.';
/** And what Fox says of it meanwhile. */
export const TOLD = 'The bat goes round, and lets go when the mark turns green.';
export const theStick = (who: string): string => `Lean with the stick, to bring the mark over ${who}.`;
/** They are said for so long, one after the other. */
const [INTRO_FOR, STICK_FOR] = [4, 5];
/** How long something that has just happened is spoken of. */
const SAID_FOR = 1.7;

const upper = (words: string) => `${words[0].toUpperCase()}${words.slice(1)}`;

/** Whoever waits below, as they are spoken of: "our dog". */
export function taskOf({ held, drop, which }: DropRun, friend: string): string {
  const thing = held ?? drop.things[which] ?? drop.things.at(-1)!;
  return thing.for === 'friend' ? `Drop ${thing.called} into ${friend}’s paws.` : `Drop ${thing.called} on a guard’s head.`;
}

export function saysNow({ time, happenings, held, misses }: DropRun, friend: string): string | undefined {
  const last = happenings.filter(({ kind }) => kind !== 'next' && kind !== 'lets go' && kind !== 'looks up').at(-1);
  if (last && time - last.at < SAID_FOR) {
    if (last.kind === 'caught') return `Caught! ${upper(friend)} has ${last.thing!.called}.`;
    if (last.kind === 'knocked') return 'Bonk! Out like a candle.';
    if (last.kind === 'beside') return `Beside ${friend}, with a clatter. It’ll do.`;
    if (last.kind === 'missed') return last.was === 'early' ? 'Too soon. Round again.' : last.was === 'late' ? 'Too late. Round again.' : last.was === 'wide' ? 'Too wide. Round again.' : 'Missed. Round again.';
    if (last.kind === 'done without') return last.thing!.for === 'friend' ? `Never mind. ${upper(friend)} will find another way.` : 'Never mind. Let him be.';
    // Said once: after that it is felt.
    if (last.kind === 'draught') return happenings.filter(({ kind }) => kind === 'draught').length === 1 ? 'A draught. It pushes you across.' : undefined;
    if (last.kind === 'nothing to drop') return undefined;
  }
  if (happenings.some(({ kind, at }) => kind === 'looks up' && time - at < SAID_FOR)) return '“What was that?”';
  if (time < INTRO_FOR) return INTRO;
  if (time < INTRO_FOR + STICK_FOR && held) return theStick(held.for === 'friend' ? friend : 'a guard');
  if (held && misses >= HELP.after) return 'Anywhere near will do.';
  return undefined;
}

export function resultWords({ grade, mistakes, clean }: MinigameResult): string {
  if (grade === 'well') return mistakes === 0 ? `${clean === 1 ? 'One drop' : 'Every drop'} on the mark. Nobody saw a thing.` : 'All dropped where they should be, near enough.';
  // Without a miss there was no clatter; done badly, some of it may have been left undone.
  if (mistakes === 0) return grade === 'slowly' ? 'Every one on the mark, in the end.' : clean > 0 ? 'Done, in the end.' : 'Nothing was dropped at all.';
  if (grade === 'slowly') return 'Done, with some clatter.';
  return upper('done, and half the castle heard it.');
}
