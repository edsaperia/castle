import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { archedWay, openLeaf, type ArchedWay } from '../src/doorFitting';
import { createMaterialLibrary } from '../src/materials/library';
import { DOOR_KINDS, doorIn, doorLeaf, ironGateLeaf, portcullis } from '../src/props/doors';
import { propBounds } from '../src/props/parts';

// In grid units of 2 m. The ways are the castle's gate and its narrow doorway.
const library = createMaterialLibrary(5);
const GATE: ArchedWay = { width: 1.24, springing: 0.82, top: 1.72 };
const DOORWAY: ArchedWay = { width: 0.56, springing: 0.82, top: 1.304974 };

/** How many things a straight line goes into on its way from one place to another. */
function crossed(piece: THREE.Object3D, from: THREE.Vector3Tuple, to: THREE.Vector3Tuple): number {
  piece.updateMatrixWorld(true);
  const [start, end] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const along = end.clone().sub(start);
  // Only the faces turned towards it count, so each thing counts once.
  const hits = new THREE.Raycaster(start, along.clone().normalize(), 0, along.length()).intersectObject(piece, true).map(({ distance }) => distance).sort((a, b) => a - b);
  return hits.filter((distance, i) => i === 0 || distance - hits[i - 1] > 1e-4).length;
}

const corners = (piece: THREE.Object3D): THREE.Vector3[] => {
  const all: THREE.Vector3[] = [];
  piece.updateMatrixWorld(true);
  piece.traverse((one) => {
    if (!(one instanceof THREE.Mesh)) return;
    const position = one.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) all.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(one.matrixWorld));
  });
  return all;
};

describe('a door leaf', () => {
  it('is as wide and high as its half of the way, less 1 cm of room, and 3 cm over the floor', () => {
    // 1.225 m wide with its hinges' pins 2 cm out, and 3.43 m high.
    const { min, max } = propBounds(doorLeaf(library, GATE, { isGrand: true })!);
    expect(max.x).toBeCloseTo(0.6125, 2);
    expect(min.x).toBeGreaterThan(-0.015);
    expect([min.y, max.y]).toEqual([expect.closeTo(0.015, 5), expect.closeTo(1.715, 2)]);
  });

  it('is no deeper than its place allows, 6 cm in front of its hinges’ line and 2.5 cm behind it, ironwork and all', () => {
    for (const leaf of [doorLeaf(library, GATE, { isGrand: true, hasWicket: true }), doorLeaf(library, DOORWAY), ironGateLeaf(library, GATE)]) {
      const { min, max } = propBounds(leaf!);
      expect(max.z).toBeLessThanOrEqual(0.06 + 1e-6);
      expect(min.z).toBeGreaterThanOrEqual(-0.025 - 1e-6);
    }
  });

  it('is turned about for the other hand, still facing out', () => {
    const [left, right] = (['left', 'right'] as const).map((hand) => doorLeaf(library, GATE, { hand, isGrand: true })!);
    const [a, b] = [propBounds(left), propBounds(right)];
    expect([b.min.x, b.max.x]).toEqual([expect.closeTo(-a.max.x, 5), expect.closeTo(-a.min.x, 5)]);
    // Seen from in front, the first thing met faces the front, on both.
    for (const [leaf, x] of [[left, 0.3], [right, -0.3]] as const) {
      const [hit] = new THREE.Raycaster(new THREE.Vector3(x, 0.4, 1), new THREE.Vector3(0, 0, -1)).intersectObject(leaf, true);
      expect(hit.distance).toBeLessThan(0.97);
      expect(hit.face!.normal.z).toBeGreaterThan(0.5);
    }
  });

  it('has no gap to see through, wicket and all', () => {
    const leaf = doorLeaf(library, GATE, { isGrand: true, hasWicket: true })!;
    for (let x = 0.01; x < 0.61; x += 0.0071) {
      for (const y of [0.045, 0.3, 0.77]) expect(crossed(leaf, [x, y, 1], [x, y, -1]), `${x}, ${y}`).toBeGreaterThan(0);
    }
  });
});

describe('ironwork', () => {
  it('of a gate has its 8 bars and the 2 sides of its frame', () => {
    expect(crossed(ironGateLeaf(library, GATE)!, [-0.1, 0.2, 0.0175], [0.7, 0.2, 0.0175])).toBe(10);
  });

  it('of a lowered portcullis has 7 uprights and 9 crossbars, and stands on the ground', () => {
    const lowered = portcullis(library, GATE)!;
    expect(crossed(lowered, [-0.7, 0.2, 0.0075], [0.7, 0.2, 0.0075])).toBe(7);
    expect(crossed(lowered, [0.08, -0.1, -0.0075], [0.08, 1.8, -0.0075])).toBe(9);
    expect(propBounds(lowered).min.y).toBeCloseTo(0, 5);
  });

  it('of a raised portcullis hangs down to 2.06 m, with two rows of its squares showing', () => {
    const raised = portcullis(library, GATE, { isRaised: true })!;
    expect(propBounds(raised).min.y).toBeCloseTo(1.032, 5);
    // Crossbars at 1.145, 1.322, 1.499 and 1.676, below the point of the arch at 1.72.
    expect(crossed(raised, [0.08, 0.5, -0.0075], [0.08, 1.8, -0.0075])).toBe(4);
  });
});

describe('a whole door in its way', () => {
  // On the page: ways of 1.12 × 2.6 m, and of 2.5 × 3.5 m.
  const spaces = { small: { width: 0.56, height: 1.3 }, large: { width: 1.25, height: 1.75 } };

  it.each(DOOR_KINDS.filter((kind) => kind !== 'Portcullis'))('leaves all of its way free when it is open, and fills it when it is closed: %s', (kind) => {
    const { width } = kind === 'Door' || kind === 'Iron gate' ? spaces.small : spaces.large;
    const space = width < 1 ? spaces.small : spaces.large;
    for (const lean of [0, 0.35, 1, Math.PI / 2]) {
      const places = corners(doorIn(library, space, { kind, isOpen: true, lean })!);
      expect(places.length).toBeGreaterThan(100);
      // Beside the way, and in front of the wall's face with its moulding of 6 cm. Pins reach back a little towards it.
      expect(Math.min(...places.map(({ x }) => Math.abs(x)))).toBeGreaterThan(width / 2);
      expect(Math.min(...places.map(({ z }) => z))).toBeGreaterThan(0.02);
    }
    const { min, max } = propBounds(doorIn(library, space, { kind })!);
    expect([min.x, max.x]).toEqual([expect.closeTo(-width / 2, 1), expect.closeTo(width / 2, 1)]);
    // Within the thickness of the wall.
    expect(max.z).toBeLessThan(0);
    expect(min.z).toBeGreaterThan(-0.2);
  });

  it('is nothing where it does not fit', () => {
    for (const kind of DOOR_KINDS) expect(doorIn(library, { width: 0.25, height: 0.5 }, { kind })).toBeUndefined();
    // A wicket needs a big door: this way is 1 m by 2 m.
    expect(doorIn(library, { width: 0.5, height: 1 }, { kind: 'Great doors with a wicket' })).toBeUndefined();
  });

  it('is the same each time', () => {
    const numbers = () => corners(doorIn(library, spaces.large, { kind: 'Great doors with a wicket', isOpen: true })!).flatMap((p) => p.toArray());
    expect(numbers()).toEqual(numbers());
  });
});

describe('an open leaf', () => {
  it('stands straight in beside its way, or flat against the wall', () => {
    // Straight: 1 cm of room and 12 cm of leaf and ironwork beside the way, and its pins 2.2 cm off the wall besides the room.
    const straight = openLeaf(0.15, 0);
    expect(straight.hinge).toEqual({ away: expect.closeTo(0.065, 5), into: expect.closeTo(0.166, 5) });
    expect(straight.run).toEqual({ away: 0, into: 1 });
    const flat = openLeaf(0.15, Math.PI / 2);
    expect(flat.hinge).toEqual({ away: expect.closeTo(0.016, 5), into: expect.closeTo(0.18, 5) });
    expect(flat.run).toEqual({ away: 1, into: expect.closeTo(0, 5) });
  });
  it('has the way of its arch', () => { expect(archedWay({ width: 0.56, height: 1.304974 }).springing).toBeCloseTo(DOORWAY.springing, 5); });
});
