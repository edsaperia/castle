// What a mousehole is to a heist, for what Mouse says at one (src/heist/holeWords.ts).
import { describe, expect, it } from 'vitest';
import type { HoleSpot } from '../src/castle/holeEyes';
import { holeFor } from '../src/heist/holeWords';
import type { Plan } from '../src/heist/plan';

describe('what a mousehole is to a heist', () => {
  const spot = (x: number): HoleSpot => ({ room: 'study', x, y: 0, z: 0, out: [0, 1], isHome: false });
  const walls = (x: number) => ({ game: { name: 'walls', laid: { begins: { x, y: 0, z: 0.4, yaw: 0 } } } });
  const plan = { beats: [{}, walls(0), {}, walls(5)] } as unknown as Plan;
  it('is her way at the beat that goes in by it, still to come before that, and none after it or anywhere else', () => {
    expect([0, 1, 2].map((beat) => holeFor(plan, beat, spot(0)))).toEqual(['later', 'now', 'none']);
    expect([holeFor(plan, 2, spot(5)), holeFor(plan, 0, spot(9))]).toEqual(['later', 'none']);
  });
});
