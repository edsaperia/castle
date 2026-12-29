// How the crew are spoken of, wherever the heist speaks of them, on the screen and aloud. Never by a name (Ed, 2026-12-28:
// "Narrator shouldn't say "mouse", "dog" etc; those aren't their names. Instead "the dog will open the way for us" "our mouse
// will pick the lock" "our bat friend will leave a rope for old fox""). Fox tells it, so Fox is "I" and "me", and now and then
// "old fox". What builders and docs call them is another thing. Plain data.
import type { CrewName } from './ask';

/** The animal each is. */
const ANIMALS: Readonly<Record<CrewName, string>> = { fox: 'fox', mouse: 'mouse', bat: 'bat', dachshund: 'dog' };
type How = 'the' | 'our' | 'friend';
const formOf = (who: CrewName, how: How): string => (who === 'fox' ? 'old fox' : how === 'friend' ? `our ${ANIMALS[who]} friend` : `${how} ${ANIMALS[who]}`);

/** "Our bat friend" is the rarest: once in so many turns, which is once or twice in a heist. */
const FRIEND_EVERY = 12;
/** One way after another, so that no two turns on end are the same. */
const howAt = (turn: number): How => {
  const nth = ((turn % FRIEND_EVERY) + FRIEND_EVERY) % FRIEND_EVERY;
  return nth === 7 ? 'friend' : nth % 2 ? 'our' : 'the';
};
/** A turn for each way there is. */
const TURNS = [0, 1, 7] as const;

const MARKED = /\{(fox|mouse|bat|dachshund)\}/g;
/**
 * A line in which the crew are marked, as "{dachshund} breaks through a wall, so that {mouse} can come through.", with how each
 * is spoken of at this turn, by the plan's seed and beat: "The dog breaks through a wall, so that our mouse can come through."
 */
export function spokenOf(line: string, turn: number): string {
  let how = howAt(turn);
  return line.replace(MARKED, (_, who: CrewName, at: number) => {
    const own = formOf(who, how);
    how = how === 'the' ? 'our' : 'the';
    return at === 0 || /[.!?…]\s+$/.test(line.slice(0, at)) ? capital(own) : own;
  });
}
/** Every way a line with the crew marked in it can come out, for whoever records them. */
export const everyForm = (line: string): string[] => [...new Set(TURNS.map((turn) => spokenOf(line, turn)))];

const capital = (words: string) => words[0].toUpperCase() + words.slice(1);

/** One of the crew, marked, for a line that `spokenOf` finishes. */
export const marked = (who: CrewName): string => `{${who}}`;
/** The one who does something, for a line told by Fox: "I", or marked. */
export const doer = (who: CrewName): string => (who === 'fox' ? 'I' : marked(who));
/** The one something is done to or for: "me", or marked. */
export const doneTo = (who: CrewName): string => (who === 'fox' ? 'me' : marked(who));

/** Of a thing of theirs, after they have been named: "her room", "my room". */
export const WHOSE: Readonly<Record<CrewName, string>> = { fox: 'my', mouse: 'her', bat: 'his', dachshund: 'her' };

/** "the mouse", "our mouse": where it is always the one or the other. */
export const the = (who: CrewName): string => formOf(who, 'the');
export const our = (who: CrewName): string => formOf(who, 'our');
/** At a sentence's beginning: "Our mouse", "Old fox". */
export const ourFirst = (who: CrewName): string => capital(our(who));
/** On a label: "The mouse", "Old fox". */
export const labelOf = (who: CrewName): string => capital(the(who));

/** What somebody does, as it is asked for: "unbars a door" to "unbar a door", "scurries to the hall" to "scurry to the hall". */
export function plain(does: string): string {
  const [verb, ...rest] = does.split(' ');
  const own = verb === 'has' ? 'have' : verb === 'goes' ? 'go' : /[^aeiou]ies$/.test(verb) ? `${verb.slice(0, -3)}y` : /(?:ch|sh|ss|x)es$/.test(verb) ? verb.slice(0, -2) : verb.replace(/s$/, '');
  return [own, ...rest].join(' ');
}
/** What somebody does, said of them: "I unbar a door", "{mouse} unbars a door". */
export const doing = (who: CrewName, does: string): string => (who === 'fox' ? `I ${plain(does)}` : `${marked(who)} ${does}`);
/** The same of what is still to come, which is told with *will*: "I’ll unbar a door", "{mouse} will unbar a door". */
export const willDo = (who: CrewName, does: string): string => (who === 'fox' ? `I’ll ${plain(does)}` : `${marked(who)} will ${plain(does)}`);
/** A sentence of what is so, as "Our mouse unbars a door, so that I can come through.", told before it is: "Our mouse will unbar a door, …". */
export const beforehand = (sentence: string): string => sentence
  .replace(/^((?:The|Our) (?:mouse|bat|dog)(?: friend)?) (.*)$/, (_, who: string, does: string) => `${who} will ${plain(does)}`)
  .replace(/^I (?=[a-z])/, 'I’ll ');

/** What is said, on the plan and at home, once a castle's great prize is theirs, by its name: "We have the crown." */
export const wonWords = (prize: string): string => `We have the ${prize}.`;
