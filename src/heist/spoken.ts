// What the narrator says aloud of a heist, from what the page shows: the same words, with what tells one step from the next,
// so that a line is said once though its words follow the player ("ahead on your left", then "just here").
import type { ToSay } from '../narrator/turns';
import type { CrewName } from './ask';
import { NAMES } from './crewNames';
import type { Guiding } from './guide';

/** The step a guide's line is about: the room, how often it has been come into, and on a stair the floor passed. */
export function stepOf({ beat, at, room, mood, visits }: Guiding, height: number): string {
  // A floor is passed half way up the flight to it, as the line's own count has it.
  const floor = mood === 'climb' ? Math.round(height / 2) + 1 : '';
  return [beat, at, room ?? '', room ? visits[room] ?? 0 : 0, mood === 'climb' || mood === 'wrong' ? mood : '', floor].join(' ');
}

/**
 * A guide's line for the ear of someone walking: a room is crossed in two seconds, and the whole line takes four. A way out
 * close by is only which and where, for it is taken before where it leads could be said; a stair, how far; its floors
 * are counted as they pass. The whole line is for one who stops, or asks. Empty for what has been said already.
 */
export function forTheEar(line: string): string {
  return line
    .replace(/Just here ahead: the ([^:,.]+), (?:out )?(?:into|onto) [^.]*\./, 'The $1 straight ahead.')
    .replace(/Just here (?:ahead )?(on your (?:left|right)): the ([^:,.]+), (?:out )?(?:into|onto) [^.]*\./, 'The $2 $1.')
    .replace(/Just here ahead: the ([^:,.]+), (up|down) ([^,.]+), to the [^.]*\./, 'The $1 straight ahead, $2 $3.')
    .replace(/Just here (?:ahead )?(on your (?:left|right)): the ([^:,.]+), (up|down) ([^,.]+), to the [^.]*\./, 'The $2 $1, $3 $4.')
    .replace(/^(?:Up|Down) [^:]+: [^.]*\.(?: (The steps begin [^,]+), and wind [^.]*\.)?/, (_, begins?: string) => (begins ? `${begins}.` : ''))
    .replace(/^Nearly there: off at the next landing,[^.]*\./, 'Off at the next landing.')
    .replace(/Off here, on the [^.]*\./, 'Off here.');
}

/** The guide's line. In a doorway, where there is no room, the step is still the one before. */
export const guided = (guiding: Guiding, words: string, height: number): ToSay => ({ words, brief: forTheEar(words), step: stepOf(guiding, height), isWrong: guiding.mood === 'wrong', still: guiding.still });

/** What Fox says at the countdown's warnings (countdown.ts). */
export const WARNINGS = { 30: 'Thirty seconds.', 10: 'Ten seconds. Quickly, now.' } as const;

/** What Fox says as a minigame begins, its own first words if it has some; then he leaves the hands their quiet. The opening's climb was told of in the air: "First, I scale the wall." */
export const beginning = (intro: string | undefined): string => intro ?? 'Quietly, now.';
/** And when a guard has one of the crew. */
export const GROANS = 'Oh no.';

/** Over a cut to another of the crew. */
export const meanwhile = (who: CrewName): ToSay => ({ words: `Meanwhile, ${NAMES[who]}…`, step: `cut to ${who}` });

/** Once the offer has been made on the plan: each way. */
export const offered = (ways: readonly string[], still: number): ToSay => ({ words: ways.join(' '), step: 'offer', still });

/**
 * A line of the plan or the table as Fox says it: without the sums, which are for the eye. "Leave now with nothing, or go
 * deeper for the book and the astrolabe, worth 90 more. 40 s in hand." is "Leave now, or go deeper, for the book, and the
 * astrolabe."; and at home, "We have the crown. 1:05 to spare." is its first sentence.
 */
export function aloud(line: string): string {
  const offer = line.match(/^Leave now .*?, or go deeper(?: for (.*?), worth \d+ more)?\. /);
  if (!offer) return line.replace(/ \d+:\d\d to spare\.$/, '');
  const things = offer[1]?.split(/, | and /) ?? [];
  if (!things.length) return 'Leave now, or go deeper.';
  return `Leave now, or go deeper, for ${things.map((thing, i) => (i && i === things.length - 1 ? `and ${thing}` : i ? `for ${thing}` : thing)).join(', ')}.`;
}
