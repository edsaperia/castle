// Everything that the telling can say (telling.ts), in the pieces that Fox's recordings join (src/narrator/pack.ts, three to a
// phrase at the most): who, what they do, and where, each once, for there is no end of scenes. For tools/narrator, and for the
// check that nothing is told that he cannot be given (test/telling.test.ts). Plain data.
import { CREW_NAMES, type CrewName } from '../ask';
import { thingName } from '../beats/pickUp';
import { everyForm, plain } from '../crewNames';
import { LOOT, SET_KINDS } from '../loot';
import { EVERY_WORD, floorName } from '../places';
import { GREAT_PRIZES } from '../../play/carry';
import { DOES, HER, isOnTheWay, JOINS, LAST_OF_ALL, moves, onAgain, SETS_OFF, SHE, thePieces, through, thePrize, verb, WHOLE } from './words';

const others = (who: CrewName) => everyForm(`{${who}}`).map((one) => one[0].toLowerCase() + one.slice(1));
const crew = CREW_NAMES.filter((who) => who !== 'fox').flatMap(others);
/** Up to so many floors, a castle has them. */
const FLOORS = 9;

export function everyTellingPiece(): string[] {
  const ups = [-3, -1, 0, 1, 3];
  const sets = [...SETS_OFF, ...ups.flatMap((up) => moves(up))].map(plain);
  const rooms = EVERY_WORD.rooms.map(({ name }) => name);
  const places = rooms.flatMap((name) => [`the ${name}`, `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`]);
  const floors = Array.from({ length: FLOORS }, (_, i) => `the ${floorName(i)}`);
  const shes = [...new Set(Object.values(SHE))];
  const own = (who: CrewName) => [...DOES.anybody, ...DOES[who]].map((does) => `${SHE[who]} ${verb(who, does)}.`);
  return [...new Set([
    ...JOINS.filter((joins) => joins !== 'Then'), 'Then,', ...crew.flatMap((one) => [`to ${one},`, `${one},`, `then ${one},`]),
    ...sets.flatMap((does) => [`will ${does},`, `I’ll ${does},`]), ...ups.flatMap((up) => [`${onAgain(up)},`, `then ${onAgain(up)},`, ...LAST_OF_ALL.map((one) => `${one[0].toLowerCase()}${one.slice(1)}`)]),
    // Where to, and where something is.
    ...[...places, ...floors, 'the door of the vault'].map((one) => `to ${one}.`), ...floors.map((one) => `${one}.`),
    // And by which.
    ...rooms.filter((short) => isOnTheWay({ short, isNotable: true })).flatMap((short) => [true, false].map((isOnly) => `${through({ short, isOnly, isOnlyShort: isOnly })}.`)), 'and,',
    ...rooms.flatMap((name, i) => [places[i * 2], places[i * 2 + 1]].map((one) => `${/^(bridge|wall-walk)/.test(name) ? 'on' : 'in'} ${one}.`)), 'in there.', 'on the way.', 'across the room.',
    // What they do: "she" and "he" as they do it, and "I".
    ...CREW_NAMES.flatMap(own), ...shes.filter((one) => one !== 'I').map((one) => `till ${one}’s needed.`), 'till I’m needed.',
    ...Object.values(HER).map((one) => `and nobody sees ${one} cross.`),
    // For whom, by whom, and with what.
    'so that,', 'for,', 'and out comes,', 'and in comes,', 'by the door that,', 'by the way that,',
    'so that I,', 'so that she,', 'so that he,', 'for me.', 'leaving a rope for me,', 'by the door that I’ve opened.', 'by the way that I’ve opened.', 'has opened.',
    ...WHOLE,
    // What there is to take.
    'there’s,', 'there are,', 'there’s a,', 'there’s an,', 'she takes,', 'he takes,', 'I take,',
    ...Object.values(LOOT).map(({ name }) => `the ${name}.`), ...EVERY_WORD.takes.flatMap(({ on }) => [`on ${on}.`, `from ${on}.`]),
    ...GREAT_PRIZES.map(thePrize), ...SET_KINDS.flatMap((kind) => [`${thingName(kind)},`, `${thingName(kind)}s,`, thePieces(kind, 1).replace(/^There’s an? | on the way, too\.$/g, '') + ',']),
  ])];
}
