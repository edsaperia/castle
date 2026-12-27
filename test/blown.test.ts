// The scramble out of a blown plan: how long it lasts, and when the bell is struck.
import { describe, expect, it } from 'vitest';
import { createScramble, SCRAMBLE } from '../src/heist/blown';

describe('the scramble', () => {
  it('ends by itself, once, after its time', () => {
    const scramble = createScramble();
    expect(scramble.left).toBeUndefined();
    expect(scramble.tick(5)).toEqual({ tolls: false, isOver: false });
    scramble.begin();
    let [ends, seconds] = [0, 0];
    for (let i = 0; i < 60 * 40; i++) if (scramble.tick(1 / 60).isOver) [ends, seconds] = [ends + 1, (i + 1) / 60];
    expect(ends).toBe(1);
    expect(seconds).toBeCloseTo(SCRAMBLE.seconds, 1);
  });

  it('has the bell with its first moment, and then every 1.6 s', () => {
    const scramble = createScramble();
    scramble.begin();
    const at: number[] = [];
    for (let i = 0; i < 60 * 5; i++) if (scramble.tick(1 / 60).tolls) at.push(i / 60);
    expect(at).toHaveLength(4);
    [0, 1.6, 3.2, 4.8].forEach((second, i) => expect(at[i]).toBeCloseTo(second, 1));
  });

  it('is not begun again by a second blow, and is gone with a new start', () => {
    const scramble = createScramble();
    scramble.begin();
    scramble.tick(10);
    scramble.begin();
    expect(scramble.left).toBeCloseTo(SCRAMBLE.seconds - 10);
    scramble.stop();
    expect(scramble.left).toBeUndefined();
  });
});
