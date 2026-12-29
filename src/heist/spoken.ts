// What the narrator says aloud of a heist, from what the page shows: the same words, with what tells one step from the next,
// so that a line is said once though its words follow the player ("ahead on the left", then "just here").
import type { ToSay } from '../narrator/turns';
import type { CrewName } from './ask';
import { the } from './crewNames';
import type { Guiding } from './guide';
import { DOOR_LINES } from './links';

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
    .replace(/Just here (?:ahead )?(on the (?:left|right)): the ([^:,.]+), (?:out )?(?:into|onto) [^.]*\./, 'The $2 $1.')
    .replace(/Just here ahead: the ([^:,.]+), (up|down) ([^,.]+), to the [^.]*\./, 'The $1 straight ahead, $2 $3.')
    .replace(/Just here (?:ahead )?(on the (?:left|right)): the ([^:,.]+), (up|down) ([^,.]+), to the [^.]*\./, 'The $2 $1, $3 $4.')
    // Told once, before it. On it, only which landing is ours: which side the steps are on changes with every turn.
    .replace(/^(?:Up|Down) [^:]+: [^.]*\.(?: The steps begin [^.]*\.)?/, '')
    .replace(/^On (?:up|down), round to [^.]*\./, '')
    .replace(/^The next landing is ours,[^.]*\./, 'The next landing is ours.')
    .replace(/This is our floor, the [^.]*\./, 'This is our floor.');
}

/** One way in four or so is joined to the one before, for a story does so: "And, the door on the left." Always the same ones, by the beat and the step. */
function joined(line: string, { beat, at, mood }: Guiding): string {
  const nth = (beat * 5 + at * 3) % 8;
  return mood !== 'go' || at === 0 || !line.startsWith('The ') || nth > 1 ? line : `${nth ? 'Then' : 'And'}, t${line.slice(1)}`;
}

/** Stood still for so long, in seconds, whoever plays is given the whole line; and one line stays for at least so long, unless they have gone wrong. */
export const READS = { stays: 1.1 } as const;
/**
 * A guide's line for the eye of someone on the move: which way, and no more. Two strangers were given a thousand words in
 * their first three minutes, most of them these lines written anew at each step, and read the first two of each. The whole of
 * it, with where it leads and the shields and torches to know it by, is for one who stops.
 */
export function forTheEye(line: string): string {
  // On a stair, one line for each floor of it and not for each turn: pushing forward goes round with the steps, and left is right by the next picture.
  const stair = line.match(/^(?:On )?(up|down)\b[^:]*: ([^,.]+), to the /i);
  // But where they begin, which one searched for (#414).
  const [, begin] = line.match(/ (The steps begin [^,.]+)/) ?? [];
  if (stair) return `${stair[1][0].toUpperCase()}${stair[1].slice(1)} ${stair[2]}.${begin ? ` ${begin}.` : ''}`;
  return forTheEar(line)
    .replace(/^(That’s not the plan\. Back through the same [^,.]+), [^.]*\./, '$1.')
    .replace(/^((?:One|Two|Three|Four|Five|Six) more floors?), [^.]*\./, '$1.')
    .replace(/^((?:The|Straight on and round the corner, the) [^:.]+?): (up|down) ([^,.]+), to the [^.]*\./, '$1, $2 $3.')
    // Round a corner, only to the corner; what is there is said there.
    .replace(/^((?:Left|Right|Straight on|Back the other way)[^:.]*? to the end), then [^.]*\./, '$1.')
    .replace(/^((?:Left|Right|Straight on|Back the other way), then (?:left|right))[^:.]*: the [^.]*\./, '$1.')
    // Where a way goes, unless it is behind them, where they cannot see it.
    .replace(/((?:^|\. |^Not the one we tried: )(?:[Tt]he|We) (?!([^:.]+ )?behind us)[^:.]+?), (?:into|onto|out|past) [^.]*\./, '$1.')
    // And then, once they are through.
    .replace(/ Then just inside, [^.]*\./, '')
    .replace(/ The one with [^.]*\.(?: After it, [^.]*\.)?$/, '');
}

/** The guide's line. In a doorway, where there is no room, the step is still the one before. */
export const guided = (guiding: Guiding, words: string, height: number): ToSay => ({ words, brief: joined(forTheEar(words), guiding), step: stepOf(guiding, height), isWrong: guiding.mood === 'wrong', still: guiding.still });

/** At a barred door Fox says only that, for the room behind it is there to be read, and is recorded with no door's name. */
export const heardAt = (near: string): string => near.replace(/^We unbar the door to .+\.$/, DOOR_LINES.near);

/** What Fox says at the countdown's warnings (countdown.ts). */
export const WARNINGS = { 30: 'Thirty seconds.', 10: 'Ten seconds. We’re quick about it.' } as const;

/** Over a cut to another of the crew. */
export const meanwhile = (who: CrewName): ToSay => ({ words: `Meanwhile, ${the(who)}…`, step: `cut to ${who}` });

/** Once the offer has been made on the plan: each way. */
export const offered = (ways: readonly string[], still: number): ToSay => ({ words: ways.join(' '), step: 'offer', still });

/**
 * A line of the plan or the table as Fox says it: without the sums, which are for the eye. "We leave now with nothing, or we go
 * deeper for the book and the telescope. 40 seconds, and more with each scene." is "We leave now, or we go deeper, for the book, and the
 * telescope."; and at home, "We have the crown. 1:05 to spare." is its first sentence.
 */
export function aloud(line: string): string {
  const offer = line.match(/^(We|I) leave now .*?, or (?:we|I) (go deeper|try the vault)(?: for (.*?))?\. (?=\d)/);
  if (!offer) return line.replace(/ \d+:\d\d to spare\.$/, '');
  const [, who, further] = offer;
  const begins = `${who} leave now, or ${who.replace('We', 'we')} ${further}`;
  // One thing has an *and* of its own: the sun and planets.
  const things = offer[3]?.split(/, (?:and )?| and (?=the |one |two |three |four |five |six )/) ?? [];
  if (!things.length) return `${begins}.`;
  return `${begins}, for ${things.map((thing, i) => (i && i === things.length - 1 ? `and ${thing}` : i ? `for ${thing}` : thing)).join(', ')}.`;
}
