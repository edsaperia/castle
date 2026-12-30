import { describe, expect, it } from 'vitest';
import { createRng } from '../src/rng';
import { CLOUDS, createClouds } from '../src/vr/clouds';

const PLACE = { across: 5, long: 9, low: 4.5, high: 5.5 };
const passing = (clouds: ReturnType<typeof createClouds>, seconds: number) => { for (let i = 0; i < seconds * 20; i++) clouds.pass(0.05); };
const isThere = ({ state }: { state: string }) => state !== 'gone';

describe('the clouds in the chapel', () => {
  it('come one at a time, and never more than there may be', () => {
    const clouds = createClouds(createRng(1), PLACE);
    expect(clouds.clouds.filter(isThere)).toHaveLength(0);
    passing(clouds, 3);
    expect(clouds.clouds.filter(isThere)).toHaveLength(1);
    passing(clouds, 30);
    expect(clouds.clouds.filter(isThere)).toHaveLength(CLOUDS);
  });
  it('are pointed at from below, and not from the other way', () => {
    const clouds = createClouds(createRng(1), PLACE);
    passing(clouds, 5);
    const cloud = clouds.clouds.find(isThere)!;
    const from = { ...cloud.at, y: 1 };
    expect(clouds.pointedAt(from, { x: 0, y: 1, z: 0 })).toBe(cloud);
    expect(clouds.pointedAt(from, { x: 0, y: -1, z: 0 })).toBeUndefined();
    expect(clouds.pointedAt(from, { x: 1, y: 0, z: 0 })).toBeUndefined();
  });
  it('puff away once struck, and cannot strike twice', () => {
    const clouds = createClouds(createRng(1), PLACE);
    passing(clouds, 4);
    const cloud = clouds.clouds.find(isThere)!;
    clouds.strike(cloud);
    expect(clouds.pointedAt({ ...cloud.at, y: 1 }, { x: 0, y: 1, z: 0 })).toBeUndefined();
    passing(clouds, 1);
    expect(cloud.state).toBe('gone');
  });
});
