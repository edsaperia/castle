// What Fox says whatever the castle: the names, and each thing that can be taken, however the lines between scenes use them.
import { CREW_NAMES } from '../../src/heist/ask';
import { LEAVES_A_ROPE } from '../../src/heist/batRope';
import { beforehand, doing, everyForm, our, the } from '../../src/heist/crewNames';
import { ROPE_WORDS } from '../../src/heist/games/balance';
import { AGAIN, overTheWall } from '../../src/tavern/opening';
import { EVERY_WORD } from '../../src/heist/places';
import { everyGoal, NEXT_DAY } from '../../src/heist/scenes/goals';
import { everyLineAlone, everyLootLine } from '../../src/heist/scenes/lootWords';
import type { ThingKind } from '../../src/play/carry';
import { outWords } from '../../src/heist/carryOut';
import { thingName } from '../../src/heist/beats/pickUp';
import { everyLastLine, oursWords } from '../../src/heist/scenes/words';
import { CASTLES } from '../../src/campaign/castles';
import { WARNINGS } from '../../src/heist/spoken';
import { AT_HOME } from '../../src/campaign/atHome';
import { byHimself } from '../../src/heist/alone';
import { MOUSE_SAYS } from '../../src/heist/lightSleeper';
import { everyLineWrong } from '../../src/heist/scenes/wentWrong';
import { everyShutLine } from '../../src/heist/shutWords';
import { INTRO } from '../../src/minigames/paw/words';
import { CLOCK_LINE, everyWayIn, HER_OWN_DOOR, IN_ALONE, NO_TIME_LEFT, OPENS_ALONE } from '../../src/tavern/briefing';
import { everyTask } from '../../src/minigames/bonk/words';
import { draughtDoes, TO_HIS_CUP } from '../../src/heist/draughtWords';
import { AFTER_A_CRASH, DINNER, DRAUGHT, IN_THE_DARK, SOMEBODY } from '../../src/minigames/evade/words';
import { dinnerDoes, LEVER_LINE, ridesDoes } from '../../src/heist/dinnerWords';
import { waterDoes } from '../../src/heist/fountainWords';
import { FOR_US } from '../../src/minigames/wheel/words';
import { everyLeverLine } from '../../src/heist/leverWords';
import { everyLiftLine } from '../../src/heist/liftWords';
import { everyVaultLine } from '../../src/heist/vaultWords';
import { everyLatchedLine } from '../../src/heist/latchedWords';
import { everyLinkLine } from '../../src/heist/links';
import { everyOutAct } from '../../src/heist/rounds';
import { everyLastWord } from './endings';
import { everyEnding, everyIntro, everyPawEnding } from './intros';
import { LOOT, SET_KINDS } from '../../src/heist/loot';
import { everySetSaying } from '../../src/heist/sets';

const THINGS = Object.values(LOOT).map(({ name }) => name);

/** Each verb of the lines over the plan (`goals.ts`), by itself, for the thing or the place to follow. */
const VERBS = [...new Set(everyGoal(['*'], ['*']).filter((line) => line.includes('*')).map((line) => line.replace(/^(?:\S+,|Then|Here|Last of all,) /, '').replace(/ ?(?:the )?\*.*$/, ',')))];

/** Every line of the plan between scenes: made of a joining word, who does what, and the thing or the place. */
export const SELDOM: readonly string[] = [
  // The way out, and which side of them it is: put together from the two.
  ...everyOutAct().map((act) => `The gate hall: ${act}.`),
  ...everyGoal(THINGS, EVERY_WORD.rooms.flatMap(({ name }) => [`the ${name}`, `a ${name}`]).filter((name) => !/^a (stables|open|crown)/.test(name))),
  // What there is to take, counted off (`lootWords.ts`): in the only room of its kind, and in one of several.
  ...everyLootLine(EVERY_WORD.rooms.map(({ name }) => `the ${name}`)),
  ...EVERY_WORD.rooms.filter(({ name }) => !/^(stables|open|crown)/.test(name)).map(({ name }) => `And, ${/bedchamber/.test(name) ? 'hidden in' : 'in'} a ${name}.`),
];

/** What is said as a scene is over: never in a heist's first minutes, so it can come with the last file. */
export const ENDINGS: readonly string[] = [...everyEnding(), ...everyLastWord()];

/** What one of them does for another where a castle has a dinner lift, a fountain or a pot, or Bat's rope: as it is done, and told of at the table before it is (`beforehand`). */
const FOR_ANOTHER: readonly string[] = [
  ...CREW_NAMES.flatMap((other) => [...(other === 'mouse' ? [] : [doing('mouse', ridesDoes(other))]), doing('mouse', waterDoes(other)), doing('mouse', draughtDoes(other)), ...CREW_NAMES.map((who) => doing(who, dinnerDoes(who, other)))]).map((words) => `${words}.`), LEAVES_A_ROPE,
].flatMap(everyForm).flatMap((line) => [line, beforehand(line)]);

/**
 * What Fox may say by himself, till whoever is locked up is out (src/heist/alone.ts): at the table, his directions, the keys off
 * the gaoler's hook, whoever stirs or sees him, what is shut, and a plan that is blown. Only those that are not as they are for all of them.
 */
export const ALONE: readonly string[] = [...new Set([
  ...OPENS_ALONE, IN_ALONE['by a window']!, ...everyLineAlone(['Silver thimble', 'Bracelet', 'Golden teapot'], 'mouse'), 'First, I’ll spring our mouse from the dungeon.', 'First, I’ll spring the mouse from the dungeon.',
  ...[
    AGAIN, HER_OWN_DOOR.replace('The rest of us wait', 'I wait'), INTRO, ...everyPawEnding(['the jail’s keys']), 'Nothing there. We have the keys. Now the mouse’s door, the one with paws at the bars.',
    'This is our floor.', 'The next landing is ours, by the door on the left as we come to it.', 'Not the one we tried: the door behind us.', 'The door by the red shield, behind us.',
    ...Object.values(MOUSE_SAYS), ...everyShutLine(), ...everyLatchedLine(), ...everyLeverLine(), ...everyLineWrong(), ...Object.values(WARNINGS),
  ].flatMap((line) => (byHimself(line) === line ? [] : [byHimself(line)])),
])];

export const ALWAYS: readonly string[] = [
  ...ALONE,
  ...FOR_ANOTHER, NEXT_DAY,
  // And of the great prizes, which the verbs above are not said of: put together from these, as each thing is.
  ...VERBS, ...['take', 'swipe', 'lift'].flatMap((verb) => [`Will ${verb},`, `I’ll ${verb},`]), 'We take, for, and, then, here, last of all.',
  // The links between their scenes (#194).
  ...everyLinkLine(), ...everyLatchedLine(), ...everyLiftLine(), ...everyLeverLine(), ...everyVaultLine(), ...everySetSaying(SET_KINDS), FOR_US, HER_OWN_DOOR,
  ...everyWayIn(), ...everyLastLine(),
  ...['down in its valley', 'up on its crag', 'on the edge of the sea', 'with a river running through it', 'astride its gorge'].map((stands) => `Tonight, this castle, ${stands}: six floors.`),
  ...['a square wall round it', 'an eight-sided wall round it', 'a crooked wall round it', 'one wall inside another'].map((wall) => `Six floors, and ${wall}.`),
  ...THINGS.map((thing) => `The ${thing}.`), ...(Object.keys(LOOT) as ThingKind[]).map(oursWords),
  outWords('Crown', false), outWords('Jewelled bell', false), outWords('Crown', true), ...(['Crown', 'Jewelled bell'] as const).map((kind) => `Out with the ${thingName(kind)}.`),
  ...CREW_NAMES.map((who) => `Meanwhile, ${the(who)}.`), 'And, then, the door.',
  'Over the wall. The clock starts at the top.',
  'We leave now, or we go deeper.', 'We leave now, or we go deeper, and so on.', 'Blown!',
  ...EVERY_WORD.rooms.map(({ name }) => `Or deeper, to the ${name},`), 'Deeper, to the chapel.',
  // Home, and the campaign's castles.
  ...[2, 3].flatMap((rounds) => Array.from({ length: rounds - 1 }, (_, i) => `Out after round ${i + 1} of ${rounds}.`)), ...[1, 2, 3].map((round) => `Blown in round ${round}, but not empty-handed.`), 'And away with nothing. With nothing.',
  ...CASTLES.map(({ name }) => `${name} is won.`), 'Is not won.', ...CASTLES.flatMap(({ jobs }) => jobs),
  'Then: out by the gate; or deeper.', 'Out over the wall: the way we came.', 'Out the way we came.', 'Deeper.',
  // Springing a friend (`beats/`), and home with them.
  ...['my', ...CREW_NAMES.filter((who) => who !== 'fox').map((who) => `${the(who)}’s`)].flatMap((their) => [`The keys first, and then ${their} door.`, `We have the keys. Now ${their} door.`, `Our mouse picks the lock on ${their} door, on the left.`, `The bat flies for the keys, and then ${their} door.`]),
  ...CREW_NAMES.flatMap((who) => [`Out after round 1 of 3, with ${our(who)}.`, overTheWall(who), `For ${who === 'fox' ? 'me' : our(who)}, then ${who === 'fox' ? 'me' : our(who)}.`]), ...everyForm(LEAVES_A_ROPE), ROPE_WORDS, 'The one with the barred cells.',
  // As a minigame begins.
  IN_THE_DARK, ...everyTask(), ...everyIntro(),
  ...Object.values(WARNINGS),
  // Of a castle's machines, at the table.
  CLOCK_LINE,
  // Of a dinner sent up to a guard, and of whoever is in the kitchen for it.
  LEVER_LINE, ...Object.values(DINNER), ...Object.values(SOMEBODY), ...Object.values(AFTER_A_CRASH), ...Object.values(DRAUGHT), TO_HIS_CUP,
  // Of the briefing, and home: what is said depends on how hard it is, and on how it went.
  // Why a castle is empty, and until when; and at half a minute left.
  ...Object.values(AT_HOME).flatMap(({ why, soon }) => (soon ? [why, soon] : [why])), NO_TIME_LEFT,
  '60 seconds in hand to begin with, and more as each of us sets out. If the time runs out, the plan is blown.', '30 seconds in hand to begin with, 20 seconds in hand to begin with, and so on.', 'The time ran out.', 'As planned.',
];

/** What any heist may say in its first minutes, whichever castle it is: at the table, on the way in, on every way, and at its first change. */
export const SOON: readonly string[] = [
  // In the air, of a castle by day.
  NEXT_DAY,
  // And of Fox by himself, whose castle is the first that anybody plays.
  ...ALONE,
  // Whoever is locked up here, and why we need them, told among the loot at the table.
  ...everyLootLine([]).filter((line) => /in the dungeon/.test(line)),
  ...CASTLES.flatMap(({ jobs }) => jobs), ...Object.values(AT_HOME).map(({ why }) => why), NO_TIME_LEFT, ...CREW_NAMES.map((who) => `Meanwhile, ${the(who)}.`), ...everyWayIn(), 'First, I’ll scale the wall.', 'Over the wall. The clock starts at the top.',
  'And, the door on the left.', 'Then, the arch on the right.', ...Object.values(WARNINGS), 'We leave now, or we go deeper.', 'We leave now, or we go deeper, and so on.',
  'That’s not the plan.', 'Too far, for the plan.', 'The plan goes up this stair, not down.', 'The plan goes down this stair, not up.', 'Blown! Run!',
];
