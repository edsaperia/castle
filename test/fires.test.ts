import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createMaterialLibrary } from '../src/materials/library';
import { createFlicker } from '../src/props/candles';
import { brazier, fireplace, firePit, longHearth } from '../src/props/fires';
import { propBounds } from '../src/props/parts';
import { wallTapestry } from '../src/props/wallTapestry';

const library = createMaterialLibrary(5);
const boundsOf = (piece: THREE.Object3D | undefined) => propBounds(piece!);
const all = <T extends THREE.Object3D>(piece: THREE.Object3D | undefined, is: (object: THREE.Object3D) => object is T): T[] => {
  const found: T[] = [];
  piece!.traverse((object) => { if (is(object)) found.push(object); });
  return found;
};
const lamps = (piece: THREE.Object3D | undefined) => all(piece, (object): object is THREE.PointLight => object instanceof THREE.PointLight);
const fires = (piece: THREE.Object3D | undefined) => all(piece, (object): object is THREE.Mesh => object.name === 'Fire');

type Make = (isLit: boolean) => THREE.Object3D | undefined;
/** What is asked of each, and its size: x across, y up, z out from the wall or along the floor, from fittingFires.test.ts. */
const CASES: [string, Make, { x: number; y?: number; z?: number }][] = [
  ['Fireplace', (isLit) => fireplace(library, { width: 1, height: 1.9 }, { isLit }), { x: 0.84, y: 1.9 }],
  ['Fireplace', (isLit) => fireplace(library, { width: 3.414, height: 3.9 }, { isLit }), { x: 2.04, y: 3.9 }],
  ['Fireplace', (isLit) => fireplace(library, { width: 7, height: 3.9 }, { isLit }), { x: 2.84, y: 3.9 }],
  ['Fire-pit', (isLit) => firePit(library, { width: 2.174, length: 2.174 }, { isLit }), { x: 0.947606, z: 0.947606 }],
  ['Fire-pit', (isLit) => firePit(library, { width: 9, length: 9 }, { isLit }), { x: 1.393240, z: 1.393240 }],
  ['Long hearth', (isLit) => longHearth(library, { width: 2.174, length: 6.588 }, { isLit }), { x: 0.6, z: 3.6 }],
  ['Brazier', (isLit) => brazier(library, { width: 1.1, length: 3 }, { isLit }), { x: 0.3, z: 0.3 }],
  ['Brazier', (isLit) => brazier(library, { width: 9, length: 9 }, { isLit }), { x: 0.45, z: 0.45 }],
];

describe('fires', () => {
  it.each(CASES)('%s has its name and the size its fit says', (name, make, size) => {
    const piece = make(false);
    expect(piece!.name).toBe(name);
    const { min, max } = boundsOf(piece);
    const measured = max.clone().sub(min);
    // A round of straight-sided stones may fall a little short of its circle, but never passes it.
    for (const axis of ['x', 'y', 'z'] as const) {
      if (size[axis] === undefined) continue;
      expect(measured[axis], axis).toBeLessThanOrEqual(size[axis] + 1e-3);
      expect(measured[axis], axis).toBeGreaterThan(size[axis] * 0.98);
    }
    expect(min.y).toBeCloseTo(0, 2);
  });

  it.each(CASES)('%s has one fire and one lamp when lit, and neither when not', (_, make) => {
    expect([fires(make(true)).length, lamps(make(true)).length]).toEqual([1, 1]);
    expect([fires(make(false)).length, lamps(make(false)).length]).toEqual([0, 0]);
  });

  it.each(CASES)('%s keeps its flames within its stone or iron', (_, make) => {
    const piece = make(true);
    const [whole, fire] = [boundsOf(make(false)), boundsOf(fires(piece)[0])];
    for (const axis of ['x', 'z'] as const) {
      expect(fire.min[axis]).toBeGreaterThan(whole.min[axis]);
      expect(fire.max[axis]).toBeLessThan(whole.max[axis]);
    }
  });

  it('in a fireplace burn under its arch, and its lamp stands in the room', () => {
    for (const [width, openingHeight] of [[1, 0.43], [3.414, 0.97], [7, 1.05]]) {
      const piece = fireplace(library, { width, height: 3.9 });
      expect(boundsOf(piece).min.z).toBeGreaterThanOrEqual(-1e-6);
      expect(boundsOf(fires(piece)[0]).max.y).toBeLessThan(openingHeight);
      // The front of the opening is 0.2 out, and 0.1 more for each unit of its width.
      expect(lamps(piece)[0].position.z).toBeGreaterThan(0.24);
      expect(lamps(piece)[0].position.y).toBeLessThan(openingHeight);
    }
  });

  it('move and flicker with the candles', () => {
    const piece = brazier(library, { width: 2, length: 2 });
    const flicker = createFlicker(piece!);
    const { uniforms } = fires(piece)[0].material as THREE.ShaderMaterial;
    const strengths = Array.from({ length: 100 }, (_, k) => {
      flicker(k / 20);
      expect(uniforms.seconds.value).toBeCloseTo(k / 20);
      return lamps(piece)[0].intensity;
    });
    expect(Math.max(...strengths)).toBeGreaterThan(Math.min(...strengths) * 1.1);
    expect(Math.min(...strengths)).toBeGreaterThan(0);
  });

  it('are nothing where there is no room', () => {
    expect(fireplace(library, { width: 0.8, height: 2 })).toBeUndefined();
    for (const make of [firePit, longHearth, brazier]) expect(make(library, { width: 0.9, length: 0.9 })).toBeUndefined();
  });
});

describe('a wall tapestry', () => {
  it.each([
    ['Millefleur', 1, 1.9, 0.7, 1.88], ['Heraldic', 6.8, 3.9, 6.7, 3.88], ['Hunting scenes', 6.8, 3.9, 6.7, 3.48], ['Castle scenes', 1.2, 1.9, 1.1, 1.88],
  ] as const)('of %s on a wall %f by %f is %f by %f', (design, width, height, across, up) => {
    const piece = wallTapestry(library, { width, height }, { design });
    expect(piece!.name).toBe('Tapestry');
    const { min, max } = boundsOf(piece);
    expect(max.x - min.x).toBeCloseTo(across, 2);
    // Its knobs come within a finger's breadth of the top.
    expect(max.y).toBeLessThanOrEqual(up + 1e-3);
    expect(max.y).toBeGreaterThan(up - 0.02);
    expect(min.y).toBeCloseTo(0, 3);
    // Clear of the wall, folds and all.
    expect(min.z).toBeGreaterThanOrEqual(-1e-6);
    expect(max.z).toBeLessThan(0.08);
  });

  it('hangs in one piece: every edge of field, border and corner meets another or is the edge of the cloth', () => {
    const piece = wallTapestry(library, { width: 2, height: 2 }, { design: 'Heraldic' })!;
    // 1.9 wide with its rod, so 1.8 of cloth; four units up, 1.6, and two borders.
    const [wide, high] = [1.8, 1.8];
    const uses = new Map<string, number>();
    for (const mesh of all(piece, (object): object is THREE.Mesh => object instanceof THREE.Mesh && /^Tapestry (field|border|corner)$/.test(object.material.name))) {
      const position = mesh.geometry.getAttribute('position');
      const key = (i: number) => [position.getX(i), position.getY(i), position.getZ(i)].map((n) => (Math.round(n * 1e4) / 1e4 + 0).toFixed(4)).join(' ');
      for (let i = 0; i < position.count; i++) uses.set(key(i), (uses.get(key(i)) ?? 0) + 1);
    }
    for (const [place, count] of uses) {
      const [x, y] = place.split(' ').map(Number);
      const isEdge = Math.min(wide / 2 - Math.abs(x), y, high - y) < 1e-3;
      if (!isEdge) expect(count, place).toBeGreaterThanOrEqual(2);
    }
    expect(uses.size).toBeGreaterThan(100);
  });

  it('chooses a design that fits, if none is asked for', () => {
    for (let seed = 1; seed <= 6; seed++) expect(wallTapestry(library, { width: 0.75, height: 1 }, { seed })).toBeDefined();
    expect(wallTapestry(library, { width: 0.6, height: 1 })).toBeUndefined();
  });
});
