// How tense the music is, from how far ahead of the plan or behind it the player is. All the figures are here. They are
// shares of the time that blows the plan (`HEIST.blownAfter`), so they follow whatever that is set to.
import { HEIST } from '../../heist/measures';

export interface Tension {
  readonly name: string;
  /** It starts at this many seconds behind (less than 0 is ahead). */
  readonly from: number;
  /** How fast the music goes, against the theme as written. */
  readonly pace: number;
}

export const TENSIONS: readonly Tension[] = [
  { name: 'Swagger', from: -Infinity, pace: 0.97 },
  { name: 'On plan', from: -HEIST.blownAfter / 2, pace: 1 },
  { name: 'Slipping', from: HEIST.blownAfter / 6, pace: 1.06 },
  { name: 'Nearly blown', from: HEIST.blownAfter / 2, pace: 1.13 },
  { name: 'Blown', from: HEIST.blownAfter, pace: 1.27 },
];
export const ON_PLAN = 1;
export const BLOWN = TENSIONS.length - 1;

/** How far past an edge the player has to come back before the music does, in seconds, so that it never flickers. */
export const MARGIN = 2;

/** Which level to play at `behind` seconds behind the plan, when `now` is being played. Rising is at once. */
export function tensionAt(behind: number, now?: number): number {
  const level = (seconds: number) => TENSIONS.filter(({ from }) => seconds >= from).length - 1;
  const next = level(behind);
  if (now === undefined || next >= now) return next;
  return Math.min(now, level(behind + MARGIN));
}
