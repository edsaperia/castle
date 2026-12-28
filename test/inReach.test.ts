// A thing is taken from any side of what it stands on, and not through a wall (#408).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { isInReach } from '../src/heist/inReach';
import { HEIST } from '../src/heist/measures';
import { createMeshLevel } from '../src/player/meshLevel';
import { BODY_RADIUS } from '../src/player/measures';
import { metres } from '../src/scale';

/** The deepest work table, as the player meets it with what stands on it, and the ewer to the back of it. */
const [wide, deep, high] = [metres(2.6), metres(0.85), metres(1.14)];
const jug = { x: 0.08, y: 0.42, z: -deep / 2 + 0.12 };
const table = new THREE.BoxGeometry(wide, high, deep).translate(0, high / 2, 0);

describe('what is in reach', () => {
  const level = createMeshLevel([table]);
  it('is what is on a table, from the front, the back and past its edge, and from a step off', () => {
    const [edge, off] = [deep / 2 + BODY_RADIUS, 0.1];
    for (const z of [edge, edge + off, -edge, -edge - off]) for (const x of [-0.35, 0, 0.4]) expect(isInReach({ x, y: 0, z }, jug, level), `${x} ${z}`).toBe(true);
  });
  it('is not what is across the room, or on another floor', () => {
    expect(isInReach({ x: 0, y: 0, z: jug.z + HEIST.reachOver + 0.01 }, jug, level)).toBe(false);
    expect(isInReach({ x: 0, y: 2, z: 0.5 }, jug, level)).toBe(false);
  });
  it('is not what is past a wall', () => {
    const walled = createMeshLevel([table, new THREE.BoxGeometry(4, 2, 0.1).translate(0, 1, -0.6)]);
    expect(isInReach({ x: 0.08, y: 0, z: jug.z - 0.9 }, jug, level)).toBe(true);
    expect(isInReach({ x: 0.08, y: 0, z: jug.z - 0.9 }, jug, walled)).toBe(false);
  });
});
