// Fox by himself, till whoever is locked up is out (src/heist/alone.ts; #161): "I" and not "we", in all that he can say, and the
// briefing of somebody with nobody to brief.
import { describe, expect, it } from 'vitest';
import { CASTLES, crewOf } from '../src/campaign/castles';
import { byHimself, isFoxAlone, tellerAt, toldBy } from '../src/heist/alone';
import { everyLinkLine } from '../src/heist/links';
import { SLEEPER_SAYS } from '../src/heist/lightSleeper';
import type { NamedRoom } from '../src/heist/places';
import type { Beat, Plan } from '../src/heist/plan';
import { offerWords } from '../src/heist/rounds';
import { goalOf } from '../src/heist/scenes/goals';
import { toSee } from '../src/heist/scenes/lootWords';
import type { Change } from '../src/heist/scenes/scenes';
import { everyLastLine } from '../src/heist/scenes/words';
import { WHY_NOT } from '../src/heist/scenes/wentWrong';
import { everyShutLine } from '../src/heist/shutWords';
import { aloud } from '../src/heist/spoken';
import { DEFAULT_RECIPE } from '../src/recipe/recipe';
import { begins, whoDoesWhat } from '../src/tavern/briefing';
import { ALONE } from '../tools/narrator/always';
import { everyEnding, everyIntro } from '../tools/narrator/intros';

const NAMES = new Map(['dungeon', 'great hall', 'kitchen', 'treasure room'].map((name) => [name, { room: name, name, isOnly: true, kind: name === 'treasure room' ? 'topRoom' : 'room' } as unknown as NamedRoom]));
const beat = (round: number, room: string, more: object, who = 'fox') => ({ who, round, kind: 'pick up', hour: round, target: 60, where: { room, floor: 1 }, ...more }) as unknown as Beat;
const ALL = [
  beat(1, 'dungeon', { kind: 'spring', friend: { who: 'mouse', by: 'paw', cell: 0 } }), beat(2, 'great hall', { item: { kind: 'Silver thimble' } }, 'mouse'),
  beat(2, 'kitchen', { item: { kind: 'Golden teapot' } }, 'mouse'), beat(2, 'treasure room', { item: { kind: 'Golden cheese' } }),
];
const plan = (crew: string[], beats = ALL) => ({ seed: 0, crew, beats, starts: [{ who: 'fox', by: 'by a window' }] }) as unknown as Plan;

describe('Fox by himself', () => {
  it('is “I”, and speaks of the others as he always does', () => {
    expect([
      'The dungeon: we have the keys. Now the mouse’s door.', 'This is our floor.', 'The next landing is ours, by the door on the left as we come to it.', 'Not the one we tried: the door behind us.',
      'He stirs. We’re furniture, and we go softly.', 'We were nearly there. That’s our way out, for our mouse and our bat friend.', 'Fast asleep, with our keys on his hook.', WHY_NOT, 'So here’s what we do instead.',
    ].map(byHimself)).toEqual([
      'The dungeon: I have the keys. Now the mouse’s door.', 'This is my floor.', 'The next landing is mine, by the door on the left as I come to it.', 'Not the one I tried: the door behind me.',
      'He stirs. I’m furniture, and I go softly.', 'I was nearly there. That’s my way out, for our mouse and our bat friend.', 'Fast asleep, with the keys on his hook.', '…and that’s why I didn’t try that.', 'So here’s what I do instead.',
    ]);
    // Whoever is quoted has said what they said.
    expect(byHimself('“We are done for,” says the mouse. We go on.')).toBe('“We are done for,” says the mouse. I go on.');
  });

  it('makes sense of every line that there is: nobody is “we”, and nothing is “I are”', () => {
    const lines = [...everyIntro(), ...everyEnding(), ...everyLastLine(), ...everyShutLine(), ...everyLinkLine(), ...Object.values(SLEEPER_SAYS)];
    expect(lines.length).toBeGreaterThan(300);
    for (const line of [...lines.map(byHimself), ...ALONE]) expect(line.replace(/“[^”]*”/g, ''), line).not.toMatch(/\b(?:we|us|ours|ourselves)\b|\bour\b(?! (?:mouse|bat|dog|friend)\b)|\bI (?:are|were|is)\b|\bmy (?:mouse|bat|dog)\b/i);
    expect(new Set(ALONE).size).toBe(ALONE.length);
  });

  it('is so till whoever is locked up is out, and not a scene longer, and never where there are two', () => {
    const line = 'We have it.';
    expect([0, 1, 2].map((done) => tellerAt(plan(['fox']), done)(line))).toEqual(['I have it.', line, line]);
    expect(tellerAt(plan(['fox', 'mouse']), 0)(line)).toBe(line);
    expect(CASTLES.filter((castle) => isFoxAlone(crewOf(castle))).map(({ id }) => id)).toEqual(['mousehold']);
  });

  it('tells all of a change between scenes so', () => {
    const change = { words: ['A guard saw us.', 'We go on.'], says: 'Our way out.', escapes: [{ who: 'fox', words: 'I go down our own rope.' }], asks: { title: 'Go deeper', held: 'We keep the book', next: 'There’s still the crown', time: '40 seconds', risk: 'If time runs out, we lose everything' } } as unknown as Change;
    expect(toldBy(change, byHimself)).toMatchObject({ words: ['A guard saw me.', 'I go on.'], says: 'My way out.', escapes: [{ who: 'fox', words: 'I go down my own rope.' }], asks: { title: 'Go deeper', held: 'I keep the book', risk: 'If time runs out, I lose everything' } });
  });

  it('has his offer said without its sums, as the others’ is', () => {
    const offer = offerWords(['Silver thimble'], ['Golden teapot'], 40);
    expect(aloud(byHimself(offer))).toBe(byHimself(aloud(offer)));
    expect(aloud(byHimself(offer))).toMatch(/^I leave now, or I go deeper, for /);
  });
});

describe('at the table by himself', () => {
  const told = (own: Plan) => [...toSee(own, NAMES), ...whoDoesWhat(own, 'They’re all in bed.')].map(({ words }) => words);

  it('he says whom he goes for, what he may take besides, how he gets in, and until when', () => {
    expect(told(plan(['fox']))).toEqual([
      'They have our mouse in the dungeon. I can’t do locks. She can.',
      'And while I’m there, maybe I can swipe some goodies: a thimble, pure silver,', 'And a teapot made from solid gold.',
      'And the big one, a cheese made from solid gold, at the very top.', 'In by an open window, high up.', 'They’re all in bed.',
    ]);
  });

  it('each thing is seen as he says it', () => {
    expect(toSee(plan(['fox']), NAMES).map(({ shown }) => shown.map(({ kind, friend }) => kind ?? friend?.who))).toEqual([['mouse'], ['Silver thimble'], ['Golden teapot'], ['Golden cheese']]);
  });

  it('what there is to take is one sentence, however many there are, and with nobody to fetch he is not “there” yet', () => {
    const things = ALL.slice(1);
    expect(told(plan(['fox'], [things[0], ...things]))[1]).toBe('A thimble, pure silver,');
    expect(told(plan(['fox'], things))[0]).toBe('Maybe I can swipe some goodies: a thimble, pure silver,');
  });

  it('begins with a word to himself, in three ways, and only where he goes alone for somebody', () => {
    const { recipe, jobs } = CASTLES.find((castle) => isFoxAlone(crewOf(castle)))!;
    const own = { recipe: { ...DEFAULT_RECIPE, ...recipe } } as Parameters<typeof begins>[1];
    expect(begins(0, own, jobs)).toEqual(['Okay, foxy. Time to pay a visit to an old friend.', 'Mousehold is like an open book.']);
    expect(new Set([0, 1, 2, 3].map((seed) => begins(seed, own, jobs)[0])).size).toBe(3);
    expect(begins(0, { recipe: { ...own.recipe, pathsToTopRoom: 2 } }, jobs)).toHaveLength(1);
    expect(begins(0, { recipe: { ...own.recipe, frees: null } }, jobs)).toHaveLength(1);
  });

  it('a castle won before is told again: its name and that come first, in place of what sort of job it is, and he speaks to nobody', () => {
    for (const { name, recipe, jobs } of CASTLES) {
      const own = { recipe: { ...DEFAULT_RECIPE, ...recipe } } as Parameters<typeof begins>[1];
      const ways = [0, 1, 2].map((seed) => begins(seed, own, jobs, name));
      expect(new Set(ways.map(([first]) => first)).size).toBe(3);
      for (const [seed, [first, ...rest]] of ways.entries()) {
        expect(first.startsWith(`${name}. `) && !/\byour?\b/i.test(first), first).toBe(true);
        // What he says to himself where he goes alone is still said.
        expect(rest).toEqual(begins(seed, own, jobs).slice(0, -1));
      }
    }
  });

  it('with anybody else there, it is counted off as it was', () => {
    expect(told(plan(['fox', 'bat']))[0]).toBe('First, we check in on an old friend. They have our mouse in the dungeon, and we need her: she does the locks.');
  });

  it('the first thing he does is first', () => {
    expect([goalOf(plan(['fox']), 0, NAMES).joins, goalOf(plan(['fox', 'bat']), 0, NAMES).joins]).toEqual(['First,', 'Next,']);
  });
});
