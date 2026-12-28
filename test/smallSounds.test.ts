import { describe, expect, it } from 'vitest';
import type { HeardAt } from '../src/sounds/ears';
import { APART, createSmallSounds, HARD, type SmallMoment } from '../src/sounds/smallSounds';

const one = (name: HeardAt['name'], at?: HeardAt['at']): HeardAt => ({ name, loud: 1, pitch: 1, ...(at && { at }) });
const still = { seconds: 0.1, animal: 'dachshund', at: { x: 0, y: 0, z: 0 }, vy: 0, standing: true, heard: [] } satisfies SmallMoment;
const of = (more: Partial<SmallMoment>, first: Partial<SmallMoment> = {}) => { const small = createSmallSounds(); small({ ...still, ...first }); return small({ ...still, ...more }).map(({ name }) => name); };

describe('the crew’s small sounds', () => {
  it('are a grunt at a crate and a hard landing, and a gasp at a slip and a guard who asks near by', () => {
    expect(of({ heard: [one('paws scrabble'), one('sack lands')] })).toEqual(['strains']);
    expect(of({ heard: [one('paws scrabble')] })).toEqual(['catches a breath']);
    expect(of({}, { standing: false, vy: -HARD - 1 })).toEqual(['strains']);
    expect(of({}, { standing: false, vy: 1 - HARD })).toEqual([]);
    expect(of({ heard: [one('who is there', { x: 3, y: 0, z: 0 })] })).toEqual(['catches a breath']);
    expect(of({ heard: [one('who is there', { x: 30, y: 0, z: 0 })] })).toEqual([]);
    expect(of({ heard: [one('step on stone')] })).toEqual([]);
  });
  it('come no more than once in half a minute', () => {
    const small = createSmallSounds();
    let count = 0;
    for (let t = 0; t < 2 * APART + 5; t += 0.5) count += small({ ...still, seconds: 0.5, heard: [one('paws scrabble')] }).length;
    expect(count).toBe(3);
  });
  it('are higher for the small ones', () => {
    const pitch = (animal: string) => createSmallSounds()({ ...still, animal, heard: [one('paws scrabble')] })[0].pitch;
    expect(pitch('mouse')).toBeGreaterThan(pitch('bat'));
    expect(pitch('dachshund')).toBeGreaterThan(pitch('fox'));
  });
});
