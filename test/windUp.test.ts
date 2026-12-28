// Wind up and let go, shared by Dog's barge, topple and tray (#267, item 6).
import { describe, expect, it } from 'vitest';
import { createWind, forceAfter, woundUpSound } from '../src/minigames/windUp';

describe('the force', () => {
  it('is 1 until 0.42 s, 2 until 0.78 s, 3 until 1.14 s, and 4 from then on', () => {
    expect([undefined, 0, 0.41, 0.42, 0.77, 0.78, 1.13, 1.14, 5].map(forceAfter)).toEqual([1, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe('winding up', () => {
  it('says each time it gives a greater force, and nothing is wound once let go', () => {
    const wind = createWind();
    expect([wind.wound, wind.force]).toEqual([undefined, 1]);
    wind.begin();
    expect([wind.wound, wind.force]).toEqual([0, 1]);
    // In steps of a quarter of a second: 0.25, 0.5, 0.75, 1, 1.25.
    const rose = [0, 1, 2, 3, 4].map(() => wind.hold(0.25));
    expect(rose).toEqual([false, true, false, true, true]);
    expect([wind.wound, wind.force]).toEqual([1.25, 4]);
    wind.stop();
    expect([wind.wound, wind.force]).toEqual([undefined, 1]);
  });
});

describe('the sound', () => {
  it('is a spring, higher for each force', () => {
    const heard: unknown[][] = [];
    for (const force of [1, 4] as const) woundUpSound((...sound) => { heard.push(sound); }, force);
    expect(heard).toEqual([['clean spring', 0.8, 1.1], ['clean spring', 0.8, 1.7000000000000002]]);
  });
});
