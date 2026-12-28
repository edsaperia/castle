import { describe, expect, it } from 'vitest';
import { BRUSH, createGlobes, GLOBE, globesOf, type GlobeSpot } from '../src/clatter/globes';
import type { DressedCastle } from '../src/castle/dressCastle';

const SPOT: GlobeSpot = { room: 'study', x: 0, y: 0, z: 0, turned: 0 };
/** Walks past it along z, `x` to its side, and says how it turns. */
function walkPast(x: number, pace: number, more: Partial<GlobeSpot> = {}) {
  const globes = createGlobes([{ ...SPOT, ...more }]);
  const heard = [];
  for (let z = -2; z < 2; z += pace / 60) heard.push(...globes.advance(1 / 60, { x, y: 0, z, vx: 0, vz: pace }));
  return { globes, heard, now: globes.turned[0] };
}

describe('a globe', () => {
  it('spins when it is brushed past, the way of whoever goes by, and is heard once', () => {
    const { now, heard } = walkPast(0.4, 1.5);
    expect(heard).toHaveLength(1);
    // On its right hand, going towards +z: its near side goes that way too, which is a turn to the right from above.
    expect(now.pace).toBeLessThan(-1);
    expect(walkPast(-0.4, 1.5).now.pace).toBeCloseTo(-now.pace, 6);
  });

  it('is left alone from further off, by one who creeps, and from another storey', () => {
    expect(walkPast(BRUSH.near + 0.05, 1.5).now).toBeUndefined();
    expect(walkPast(0.4, BRUSH.least * 0.8).now).toBeUndefined();
    expect(walkPast(0.4, 1.5, { y: 2 }).now).toBeUndefined();
  });

  it('never turns faster than its most, and comes to rest', () => {
    const { globes, now } = walkPast(0.35, 40);
    expect(Math.abs(now.pace)).toBeLessThanOrEqual(BRUSH.most);
    for (let t = 0; t < 20; t += 1 / 60) globes.advance(1 / 60, { x: 9, y: 0, z: 9, vx: 0, vz: 0 });
    expect(globes.turned[0].pace).toBe(0);
  });

  it('is where its stand has it, before the back of the stand', () => {
    const [spot] = globesOf({ furnishings: { models: [{ kind: 'Globe' }, { kind: 'Desk' }], pieces: [{ model: 0, room: 'study', at: [3, 5, 2], facing: Math.PI / 2 }, { model: 1, room: 'study', at: [0, 0, 0], facing: 0 }] } } as unknown as Pick<DressedCastle, 'furnishings'>);
    expect(spot).toMatchObject({ room: 'study', y: 2 });
    expect([spot.x, spot.z]).toEqual([expect.closeTo(3, 9), expect.closeTo(-5 - GLOBE.out, 9)]);
  });
});
