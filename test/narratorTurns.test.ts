import { describe, expect, it } from 'vitest';
import { keyOf, phrasesOf } from '../src/narrator/phrases';
import { createTurns, HESITATES, SETTLES, type ToSay } from '../src/narrator/turns';

describe('a line’s phrases', () => {
  it('are cut at its stops, and keep whether the voice falls after them', () => {
    expect(phrasesOf('Just here ahead on your right: the door by the green shield, into the games room.').map(keyOf))
      .toEqual(['just here ahead on your right,', 'the door by the green shield,', 'into the games room.']);
  });
  it('are the same phrase whatever stands before them, and a longer breath follows a sentence', () => {
    const [a, b] = [phrasesOf('The door straight ahead, into a study. Then left.'), phrasesOf('Off here. The door straight ahead, into a study.')];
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
    const said = run(createTurns(), 4, (t) => ({ step: 'hall', words: t < 1 ? 'The door ahead on your left.' : 'Just here on your left: the door.' }));
    expect(said).toHaveLength(1);
    expect(said[0]).toMatchObject({ words: 'The door ahead on your left.', when: 'after' });
    expect(said[0].at).toBeGreaterThanOrEqual(SETTLES - 0.05);
  });
  it('does not say a room that is only touched in passing', () => {
    const said = run(createTurns(), 2, (t) => (t < 0.2 ? { step: 'a', words: 'A.' } : { step: 'b', words: 'B.' }));
    expect(said.map(({ words }) => words)).toEqual(['B.']);
  });
  it('cuts in at once with a wrong turn', () => {
    const said = run(createTurns(), 2, (t) => (t < 1 ? { step: 'a', words: 'A.' } : { step: 'b', words: 'Not that way.', isWrong: true }), true);
    expect(said[1]).toEqual({ at: 1, words: 'Not that way.', when: 'now' });
  });
  it('says it again, as it is by then, when the player stands and hesitates, and no more than twice', () => {
    const said = run(createTurns(), 60, (t) => ({ step: 'a', words: t < 4 ? 'The door.' : 'The door. Look for the altar.', still: t }));
    expect(said.map(({ words }) => words)).toEqual(['The door.', 'The door. Look for the altar.', 'The door. Look for the altar.']);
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
  it('says nothing while there is nothing to say, and an ask then is not kept', () => {
    const turns = createTurns();
    turns.ask();
    expect(turns.advance(0.1, undefined, false)).toBeUndefined();
    expect(turns.advance(0.1, { step: 'a', words: 'A.' }, false)).toBeUndefined();
  });
});
