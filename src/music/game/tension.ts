// How tense the music is, from the countdown: how many seconds less are left than were in hand to begin with
// (`HEIST.inHand`, 30), which is what "behind" means here. So 30 s behind is none left. All the figures are here.
import { HEIST } from '../../heist/measures';

export interface Tension {
  readonly name: string;
  /** It starts at this many seconds behind (less than 0 is ahead). */
  readonly from: number;
  /** How fast the music goes, against the theme as written. */
  readonly pace: number;
}

/** The last so many seconds of the countdown have their own level, and a knock for each second. */
export const LAST_SECONDS = 10;

/** More than a minute left is *Swagger*; less than half a minute, *Slipping*. */
export const TENSIONS: readonly Tension[] = [
  { name: 'Swagger', from: -Infinity, pace: 0.97 },
  { name: 'On plan', from: -HEIST.inHand, pace: 1 },
  { name: 'Slipping', from: 1, pace: 1.06 },
  { name: 'Nearly blown', from: HEIST.inHand - LAST_SECONDS, pace: 1.13 },
  { name: 'Blown', from: HEIST.inHand, pace: 1.27 },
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
