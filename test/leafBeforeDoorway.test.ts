import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { leavesBefore } from '../src/castle/seeThrough';
import type { Level, OpenLeaf, Pieces } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const floor = new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2);

describe('a door leaf that stands open by its doorway', () => {
  // A wall along x with its room at +z, and a doorway from x = 0 to 0.55. The leaf is hinged at its left side.
  const stone = [floor, box(-3, 0, -0.2, 0, 2, 0), box(0.55, 0, -0.2, 3, 2, 0)];
  const leafAt = (run: readonly [number, number]): OpenLeaf => ({ hinge: [0, 0.02], run, length: 0.55, wall: [-1, 0], shuts: [1, 0], base: 0 });
  const levelWith = (leaf: OpenLeaf, solids = stone): Level => ({ ...createMeshLevel(solids), pieces: { hopsNear: () => [], leavesNear: () => [leaf] } as Pieces });
  const at = (x: number, z: number, y = 0.95) => ({ x, y, z });
  const [ajar, straightIn] = [leafAt([0.6, 0.8]), leafAt([0, 1])];
  const OURS = { x: 0.275, y: 0, z: 0 };

  it('goes where it stands before the doorway, at any door, and not where the doorway is in plain sight', () => {
    // From behind the leaf, whose far edge covers the way in; and from straight before the doorway.
    expect(leavesBefore(levelWith(ajar), at(-0.7, 1), at(-0.3, 0.8))).toEqual([ajar]);
    expect(leavesBefore(levelWith(straightIn), at(0.3, 2.5), at(0.3, 1.5), OURS)).toEqual([]);
  });

  it('goes where it is broadside beside a slit of the doorway, at the heist’s own next one only', () => {
    const [camera, player] = [at(2.2, 0.45), at(1.5, 0.35)];
    expect(leavesBefore(levelWith(straightIn), camera, player, OURS)).toEqual([straightIn]);
    expect(leavesBefore(levelWith(straightIn), camera, player)).toEqual([]);
    expect(leavesBefore(levelWith(straightIn), camera, player, { ...OURS, y: 2 })).toEqual([]);
  });

  it('stays where nothing of the doorway is to be seen, for it is all that says a door is there', () => {
    const pier = box(0.6, 0, 0, 0.9, 2, 0.33);
    expect(leavesBefore(levelWith(straightIn, [...stone, pier]), at(2.2, 0.35), at(1.5, 0.35), OURS)).toEqual([]);
  });

  it('stays from further off than 4 m, and comes back a little later than it goes', () => {
    const far = (x: number, isGone = false) => leavesBefore(levelWith(straightIn), at(x + 0.7, 0.3), at(x, 0.3), OURS, () => isGone).length;
    expect([far(1.8), far(2.5), far(2.5, true), far(3.2, true)]).toEqual([1, 0, 1, 0]);
  });
});

describe('the leaves of a castle', () => {
  let castle: HeistCastle;
  heistInHooks(102, (made) => { castle = made; });
  let leaves: OpenLeaf[];
  beforeAll(() => { leaves = [...new Set(castle.graph.x.flatMap((x, i) => castle.level.pieces!.leavesNear(x, -castle.graph.y[i])))]; });

  it('each know the doorway they shut: a way through the wall there, on their own floor', () => {
    expect(leaves.length).toBeGreaterThan(20);
    for (const { hinge: [x, z], shuts, length, base } of leaves) {
      expect(Math.hypot(...shuts)).toBeCloseTo(1, 6);
      const [mx, mz] = [x + (shuts[0] * length) / 2, z + (shuts[1] * length) / 2];
      const isOpen = castle.dressed.storeys.plan.openings.some(({ floor: on, edge: [[ax, ay], [bx, by]] }) => (on - 1) * 2 === base && Math.hypot((ax + bx) / 2 - mx, -(ay + by) / 2 - mz) < length);
      expect(isOpen, `${mx}, ${mz}, ${base}`).toBe(true);
    }
  });
});
