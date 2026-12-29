// Fox by himself: where he is the only one of the crew at a heist, he talks to himself, and is "I" until whoever is locked up
// there is out; from then on it is "we", as everywhere else (Ed, 2026-12-29, #161: "it's only fox, so he is just talking to
// himself. This is ok but check the dialogue makes sense"). It goes by who is in it so far, and not by which castle it is. Every
// line is written once, as the plan of all of them, and is turned as it is shown and said. Plain data.
import type { CrewName } from './ask';
import { crewAfter, type Plan } from './plan';
import type { Change } from './scenes/scenes';

/** Whether it is Fox and nobody else. */
export const isFoxAlone = (crew: readonly CrewName[]): boolean => crew.length === 1 && crew[0] === 'fox';

/** What is still ours when it is only his: whoever he speaks of. */
const OF_THE_CREW = '(?! (?:mouse|bat|dog|friend)\\b)';
const TURNS: readonly (readonly [RegExp, string])[] = [
  [/\b[Aa]re we\b/g, 'am I'], [/\b[Ww]e(?: are\b|’re\b)/g, 'I’m'], [/\b[Ww]e were\b/g, 'I was'], [/\b[Ww]e\b/g, 'I'],
  [/\bourselves\b/g, 'myself'], [/\bours\b/g, 'mine'], [/\bus\b/g, 'me'],
  // The keys that he is after are another's: only for all of them together are they "ours".
  [/\bour keys\b/g, 'the keys'], [/\bOur keys\b/g, 'The keys'],
  [new RegExp(`\\bour\\b${OF_THE_CREW}`, 'g'), 'my'], [new RegExp(`\\bOur\\b${OF_THE_CREW}`, 'g'), 'My'],
];
/** A line as he says it by himself: "We have the keys. This is our floor." is "I have the keys. This is my floor." What somebody is quoted as saying is left as it is. */
export const byHimself = (line: string): string => line.split(/(“[^”]*”)/).map((part, i) => (i % 2 ? part : TURNS.reduce((words, [from, to]) => words.replace(from, to), part))).join('');

/** How a line is told with so many of a plan's beats done: by himself, or as it is written. */
export const tellerAt = (plan: Pick<Plan, 'crew' | 'beats'>, done: number): ((line: string) => string) => (isFoxAlone(crewAfter(plan, done)) ? byHimself : (line) => line);

/** A change with all that is said in it as it is told just now. */
export const toldBy = (change: Change, tells: (line: string) => string): Change => ({
  ...change, words: [tells(change.words[0]), tells(change.words[1])], ...(change.phrases && { phrases: change.phrases.map(tells) }), ...(change.says !== undefined && { says: tells(change.says) }),
  ...(change.escapes && { escapes: change.escapes.map((one) => ({ ...one, words: tells(one.words) })) }), ...(change.stake && { stake: { ...change.stake, words: tells(change.stake.words) } }),
  ...(change.asks && { asks: { ...change.asks, held: tells(change.asks.held), next: tells(change.asks.next), risk: tells(change.asks.risk) } }),
});
