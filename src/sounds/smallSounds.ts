// The small sounds that the crew make themselves as they are played (docs/SOUNDS.md): a grunt at a crate or a hard landing,
// a gasp at a slip or when a guard has heard something. At most one in half a minute, so that each is a surprise. Plain data.
import type { HeardAt } from './ears';
import type { Spot } from './places';

/** How high each of them is, beside Fox. */
const PITCH: Readonly<Record<string, number>> = { fox: 1, mouse: 1.75, bat: 1.35, dachshund: 1.9 };
/** No more than one in so long, in seconds. */
export const APART = 30;
/** Coming down faster than this, in grid units a second, is a hard landing: a fall of 1.5 m. */
export const HARD = 2.75;
/** A guard who asks within this, in grid units, is a near miss. */
const NEAR = 9;

export interface SmallMoment {
  readonly seconds: number;
  readonly animal: string;
  readonly at: Spot;
  readonly vy: number;
  readonly standing: boolean;
  /** What else is new to be heard: of a minigame or a guard. */
  readonly heard: readonly HeardAt[];
}

export function createSmallSounds(): (moment: SmallMoment) => HeardAt[] {
  let since = APART;
  let fell = 0;
  return ({ seconds, animal, at, vy, standing, heard }) => {
    since += seconds;
    const isHard = standing && fell > HARD;
    fell = standing ? 0 : Math.max(fell, -vy);
    const has = (name: HeardAt['name']) => heard.some((one) => one.name === name);
    // Paws that scrabble as something heavy moves are at work; by themselves, they have slipped.
    const isAtWork = has('paws scrabble') && has('sack lands');
    const isAsked = heard.some((one) => one.name === 'who is there' && (!one.at || Math.hypot(one.at.x - at.x, one.at.y - at.y, one.at.z - at.z) < NEAR));
    const name = isHard || isAtWork ? 'strains' : isAsked || has('paws scrabble') ? 'catches a breath' : undefined;
    if (!name || since < APART) return [];
    since = 0;
    return [{ name, loud: 1, pitch: PITCH[animal] ?? 1 }];
  };
}
