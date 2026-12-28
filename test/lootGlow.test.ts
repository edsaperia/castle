// The golden glow round what there is to take (#408).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createLootGlow, reachOf } from '../src/castle/lootGlow';
import { LOOT } from '../src/heist/loot';
import { writeAsk } from '../src/heist/writeAsk';
import { THING_SIZES, type ThingKind } from '../src/play/carry';

const KINDS = Object.keys(LOOT) as ThingKind[];
const thing = (kind: ThingKind, x: number, isTaken = false) => ({ kind, at: { x, y: 0.4, z: 0 }, isTaken });

describe('the glow of what there is to take', () => {
  it('reaches well past each thing, and the crown’s the furthest', () => {
    for (const kind of KINDS) expect(reachOf(kind), kind).toBeGreaterThan(Math.max(THING_SIZES[kind].height / 2, THING_SIZES[kind].radius) + 0.09);
    expect(KINDS.reduce((a, b) => (reachOf(b) > reachOf(a) ? b : a))).toBe('Crown');
  });

  it('is one draw, round what is there and in sight, and goes in a moment as a thing is taken', () => {
    const glow = createLootGlow();
    const mesh = glow.object as THREE.Mesh<THREE.InstancedBufferGeometry>;
    const things = [thing('Silver ewer', 0), thing('Crown', 5), thing('Salt cellar', 9, true)];
    const count = (seconds: number, isSeen: (at: { x: number }) => boolean = () => true) => { glow.show(things, isSeen, seconds); return mesh.visible ? mesh.geometry.instanceCount : 0; };
    // What was taken before it was ever seen has none.
    expect(count(1)).toBe(2);
    expect(count(1.1, ({ x }) => x > 1)).toBe(1);
    things[0].isTaken = true;
    expect([count(2), count(2.4), count(3)]).toEqual([2, 2, 1]);
    // Another go: it is there again.
    things[0].isTaken = false;
    expect(count(4)).toBe(2);
    expect(count(5, () => false)).toBe(0);
    glow.dispose();
  });
});

it('the best bedchamber has a casket in some heists and a bracelet in others, and never both', () => {
  const asked = Array.from({ length: 200 }, (_, seed) => writeAsk(seed).stops.flatMap(({ thing: own }) => (own === 'Jewel casket' || own === 'Jewelled bracelet' ? [own] : [])));
  for (const own of asked) expect(own.length).toBeLessThan(2);
  for (const kind of ['Jewel casket', 'Jewelled bracelet']) expect(asked.filter(([own]) => own === kind).length, kind).toBeGreaterThan(20);
});
