// What the narrator says aloud of a heist, from what the page shows: the same words, with what tells one step from the next,
// so that a line is said once though its words follow the player ("ahead on your left", then "just here").
import type { ToSay } from '../narrator/turns';
import type { CrewName } from './ask';
import type { Guiding } from './guide';

/** The step a guide's line is about: the room, how often it has been come into, and on a stair the floor passed. */
export function stepOf({ beat, at, room, mood, visits }: Guiding, height: number): string {
  // A floor is passed half way up the flight to it, as the line's own count has it.
  const floor = mood === 'climb' ? Math.round(height / 2) + 1 : '';
  return [beat, at, room ?? '', room ? visits[room] ?? 0 : 0, mood === 'climb' || mood === 'wrong' ? mood : '', floor].join(' ');
}

/** The guide's line. In a doorway, where there is no room, the step is still the one before. */
export const guided = (guiding: Guiding, words: string, height: number): ToSay => ({ words, step: stepOf(guiding, height), isWrong: guiding.mood === 'wrong', still: guiding.still });

/** Over a cut to another of the crew. */
export const meanwhile = (who: CrewName): ToSay => ({ words: `Meanwhile, the ${who}…`, step: `cut to ${who}` });

/** The offer between rounds: the question first, then each way. */
export const offered = (ways: readonly string[], still: number): ToSay => ({ words: ['Leave now, or go deeper?', ...ways].join(' '), step: 'offer', still });
