// What Fox says of something shut that is pushed at (castle/shutPush.ts): what it wants, told, with nobody named (#437).
import type { Told } from '../castle/shutPush';

export const SHUT_WORDS: Readonly<Record<Told, string>> = {
  key: 'Locked. It wants a key.',
  works: 'Shut fast. Something works it from somewhere else.',
  dog: 'Shut fast. That one is for our dog.',
  mouse: 'Locked. That one is for our mouse.',
  'other side': 'Barred, and from the other side.',
  theirs: 'Shut fast. That one is ours to shift, when its turn comes.',
  'not ours': 'Shut. And not our way.',
  shut: 'Shut fast.',
};

/** Every line, for whoever records them. */
export const everyShutLine = (): string[] => Object.values(SHUT_WORDS);

