import { describe, expect, it } from 'vitest';
import { createRng } from '../src/rng';
import { CLOUDS, createClouds, DRAINS } from '../src/vr/clouds';

const anywhere = (seed: number) => {
  const rng = createRng(seed);
  return createClouds(rng, () => ({ x: rng() * 30, y: 9, z: rng() * 30 }));
};
const passing = (clouds: ReturnType<typeof createClouds>, seconds: number) => { for (let i = 0; i < seconds * 20; i++) clouds.pass(0.05); };
const isThere = ({ state }: { state: string }) => state !== 'gone';

describe('the clouds in the church', () => {
  it('come one at a time, and never more than there may be', () => {
    const clouds = anywhere(1);
    expect(clouds.clouds.filter(isThere)).toHaveLength(0);
    passing(clouds, 3);
    expect(clouds.clouds.filter(isThere).length).toBeLessThan(3);
    passing(clouds, 22);
    expect(clouds.clouds.filter(isThere)).toHaveLength(CLOUDS);
  });
  it('are pointed at from below, and not from the other way', () => {
    const clouds = anywhere(1);
    passing(clouds, 5);
    const cloud = clouds.clouds.find(isThere)!;
    const from = { ...cloud.at, y: 1 };
    expect(clouds.pointedAt(from, { x: 0, y: 1, z: 0 })).toBe(cloud);
    expect(clouds.pointedAt(from, { x: 0, y: -1, z: 0 })).toBeUndefined();
    expect(clouds.pointedAt(from, { x: 1, y: 0, z: 0 })).toBeUndefined();
  });
  it('are drained over a few seconds, once, and then puff away', () => {
    const clouds = anywhere(1);
    passing(clouds, 4);
    const cloud = clouds.clouds.find(isThere)!;
    clouds.drain(cloud);
    expect(clouds.pointedAt({ ...cloud.at, y: 1 }, { x: 0, y: 1, z: 0 })).not.toBe(cloud);
    passing(clouds, DRAINS - 0.5);
    expect(cloud.state).toBe('draining');
    passing(clouds, 1);
    expect(cloud.state).toBe('puffing');
    passing(clouds, 0.6);
    expect(cloud.puffed).toBeGreaterThanOrEqual(1);
  });
});
