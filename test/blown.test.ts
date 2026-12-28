// The scramble out of a blown plan: how long it lasts, and when the bell is struck.
import { describe, expect, it } from 'vitest';
import { createScramble, SCRAMBLE } from '../src/heist/blown';

describe('the scramble', () => {
  it('ends by itself, once, after its time', () => {
    const scramble = createScramble();
    expect(scramble.left).toBeUndefined();
    expect(scramble.tick(5)).toEqual({ tolls: 0, isOver: false });
    scramble.begin();
    let [ends, seconds] = [0, 0];
    for (let i = 0; i < 60 * 40; i++) if (scramble.tick(1 / 60).isOver) [ends, seconds] = [ends + 1, (i + 1) / 60];
    expect(ends).toBe(1);
    expect(seconds).toBeCloseTo(SCRAMBLE.seconds, 1);
  });

  it('is over in 3 s, the word for 1.8 s of it, so that the guard has them by the collar soon after', () => {
    expect(SCRAMBLE.seconds).toBe(3);
    expect(SCRAMBLE.word).toBeLessThan(SCRAMBLE.seconds);
  });

  it('has the bell with its first moment, and then every 1.6 s while it lasts: twice in its 3 s', () => {
    const scramble = createScramble();
    scramble.begin();
    const at: number[] = [];
    const strokes: number[] = [];
    for (let i = 0; i < 60 * 5; i++) {
      const { tolls } = scramble.tick(1 / 60);
      if (tolls) { at.push(i / 60); strokes.push(tolls); }
    }
    expect(strokes).toEqual([1, 2]);
    expect(at).toHaveLength(2);
    [0, 1.6].forEach((second, i) => expect(at[i]).toBeCloseTo(second, 1));
  });

  it('goes on while somebody is where nobody can stop, bell and all, and is over as soon as they are not', () => {
    const scramble = createScramble();
    scramble.begin();
    let [tolls, ends] = [0, 0];
    // 39 seconds on a shield: 0, 1.6, 3.2 … 38.4 is 25 strokes.
    for (let i = 0; i < 60 * 39; i++) {
      const now = scramble.tick(1 / 60, true);
      if (now.tolls) tolls++;
      if (now.isOver) ends++;
    }
    expect([tolls, ends]).toEqual([25, 0]);
    expect(scramble.left).toBeGreaterThan(0);
    expect(scramble.tick(1 / 60).isOver).toBe(true);
  });

  it('is not begun again by a second blow, and is gone with a new start', () => {
    const scramble = createScramble();
    scramble.begin();
    scramble.tick(1);
    scramble.begin();
    expect(scramble.left).toBeCloseTo(SCRAMBLE.seconds - 1);
    scramble.stop();
    expect(scramble.left).toBeUndefined();
  });
});
