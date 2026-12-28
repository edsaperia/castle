import { describe, expect, it } from 'vitest';
import { keyOf, phrasesOf } from '../src/narrator/phrases';
import { aloud, beginning, forTheEar } from '../src/heist/spoken';
import { createTurns, HESITATES, SETTLES, type ToSay } from '../src/narrator/turns';

describe('a line’s phrases', () => {
  it('are cut at its stops, and keep whether the voice falls after them', () => {
    expect(phrasesOf('Just here ahead on the right: the door by the green shield, into the games room.').map(keyOf))
      .toEqual(['just here ahead on the right,', 'the door by the green shield,', 'into the games room.']);
  });
  it('are the same phrase whatever stands before them, and a longer breath follows a sentence', () => {
    const [a, b] = [phrasesOf('The door straight ahead, into a study. Then left.'), phrasesOf('This is our floor. The door straight ahead, into a study.')];
    expect(keyOf(a[0])).toBe(keyOf(b[1]));
    expect(a[1].breath).toBeGreaterThan(a[0].breath);
  });
  it('are none for no words, and a hyphen is no stop', () => {
    expect(phrasesOf(' … ')).toEqual([]);
    expect(phrasesOf('The right-hand door')).toMatchObject([{ words: 'the right-hand door', fall: 'ends' }]);
  });
});

describe('the narrator’s turns', () => {
  /** Runs pictures of a tenth of a second, and gives what was said and when. */
  function run(turns: ReturnType<typeof createTurns>, seconds: number, now: (t: number) => ToSay | undefined, isSpeaking = false) {
    const said: { at: number; words: string; when: string }[] = [];
    for (let i = 0; i < Math.round(seconds * 10); i++) {
      const one = turns.advance(0.1, now(i / 10), isSpeaking);
      if (one) said.push({ at: i / 10, ...one });
    }
    return said;
  }

  it('says a step once, though its words change as the player walks', () => {
    const said = run(createTurns(), 4, (t) => ({ step: 'hall', words: t < 1 ? 'The door ahead on the left.' : 'Just here on the left: the door.' }));
    expect(said).toHaveLength(1);
    expect(said[0]).toMatchObject({ words: 'The door ahead on the left.', when: 'after' });
    expect(said[0].at).toBeGreaterThanOrEqual(SETTLES - 0.05);
  });
  it('does not say a room that is only touched in passing', () => {
    const said = run(createTurns(), 2, (t) => (t < 0.2 ? { step: 'a', words: 'A.' } : { step: 'b', words: 'B.' }));
    expect(said.map(({ words }) => words)).toEqual(['B.']);
  });
  it('cuts in at once with a wrong turn', () => {
    const said = run(createTurns(), 2, (t) => (t < 1 ? { step: 'a', words: 'A.' } : { step: 'b', words: 'That’s not the plan.', isWrong: true }), true);
    expect(said[1]).toEqual({ at: 1, words: 'That’s not the plan.', when: 'now' });
  });
  it('says it again, as it is by then, when the player stands and hesitates, and no more than twice', () => {
    const said = run(createTurns(), 60, (t) => ({ step: 'a', words: t < 4 ? 'The door.' : 'The door. The one with the altar.', still: t }));
    expect(said.map(({ words }) => words)).toEqual(['The door.', 'The door. The one with the altar.', 'The door. The one with the altar.']);
    expect(said[1].at).toBeCloseTo(HESITATES[0]);
  });
  it('does not talk over itself for a hesitation', () => {
    expect(run(createTurns(), 20, (t) => ({ step: 'a', words: 'A.', still: t }), true)).toHaveLength(1);
  });
  it('says it again when asked, and not again straight after for standing still', () => {
    const turns = createTurns();
    run(turns, 1, () => ({ step: 'a', words: 'A.' }));
    turns.ask();
    expect(turns.advance(0.1, { step: 'a', words: 'A.', still: 5.1 }, false)).toEqual({ words: 'A.', when: 'now' });
    expect(run(turns, 3, () => ({ step: 'a', words: 'A.', still: 6 }))).toEqual([]);
  });
  it('says the brief line to one who walks, and the whole one when they stop or ask', () => {
    const turns = createTurns();
    const now = (still: number) => ({ step: 'a', words: 'The whole line.', brief: 'Brief.', still });
    expect(run(turns, 6, (t) => now(t)).map(({ words }) => words)).toEqual(['Brief.', 'The whole line.']);
    turns.ask();
    expect(turns.advance(0.1, now(0), false)?.words).toBe('The whole line.');
    expect(run(createTurns(), 4, () => ({ ...now(0), brief: '' }))).toEqual([]);
  });
  it('says nothing while there is nothing to say, and an ask then is not kept', () => {
    const turns = createTurns();
    turns.ask();
    expect(turns.advance(0.1, undefined, false)).toBeUndefined();
    expect(turns.advance(0.1, { step: 'a', words: 'A.' }, false)).toBeUndefined();
  });
});

describe('a line for the ear', () => {
  it.each([
    ['Just here ahead: the door, into a corridor with a torch.', 'The door straight ahead.'],
    ['Just here ahead on the right: the door by the green shield, out into a court.', 'The door by the green shield on the right.'],
    ['Just here on the left: the spiral stair, down two floors, to the ground floor.', 'The spiral stair on the left, down two floors.'],
    ['Up a spiral stair: one floor, to the first floor. The steps begin on the right, and wind up to the left.', ''],
    ['On up, round to the left: one floor, to the first floor.', ''],
    ['Up a stair: one floor, to the third floor.', ''],
    ['The next landing is ours, on the third floor, by the door on the right as we come to it.', 'The next landing is ours.'],
    ['This is our floor, the first floor. Just here on the left: the door, into the games room.', 'This is our floor. The door on the left.'],
    ['That’s not the plan. Back through the same door, into the great hall.', 'That’s not the plan. Back through the same door, into the great hall.'],
    ['The door straight ahead, into the library.', 'The door straight ahead, into the library.'],
    ['One more floor, to the third floor.', 'One more floor, to the third floor.'],
  ])('of “%s”', (line, brief) => expect(forTheEar(line)).toBe(brief));
});

it.each([
  ['We leave now with nothing, or we go deeper for the golden chess king and the jewelled book, worth 55 more coins. 900 s in hand.', 'We leave now, or we go deeper, for the golden chess king, and the jewelled book.'],
  ['We leave now with the reliquary and the astrolabe, worth 95 coins, or we go deeper for the crown, worth 200 more coins. 13 s behind.', 'We leave now, or we go deeper, for the crown.'],
  ['We leave now with nothing, or we go deeper for the reliquary, the astrolabe and the crown, worth 295 more coins. 5 s in hand.', 'We leave now, or we go deeper, for the reliquary, for the astrolabe, and the crown.'],
  ['We leave now with nothing, or we go deeper. 5 s in hand.', 'We leave now, or we go deeper.'],
  ['We have the crown. 1:05 to spare.', 'We have the crown.'],
  ['The jewelled book is ours.', 'The jewelled book is ours.'],
])('says “%s” without its sums', (line, said) => expect(aloud(line)).toBe(said));

it('begins a minigame with its own first words, or his', () => {
  expect([beginning('There’s a lock. That’s what our mouse is for.'), beginning(undefined)]).toEqual(['There’s a lock. That’s what our mouse is for.', 'And past them, without a sound.']);
});
