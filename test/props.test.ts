import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createMaterialLibrary, type MaterialLibrary } from '../src/materials/library';
import { chandelier, createFlicker, floorCandelabrum, lantern, tableCandelabrum, wallTorch } from '../src/props/candles';
import { banner, lectern, painting, woodenDoor } from '../src/props/furnishings';
import { projectUVs, propBounds } from '../src/props/parts';
import { pointedWindow, roseWindow, traceriedWindow } from '../src/props/windows';

const library = createMaterialLibrary(5);

type Size = { x?: number; y?: number; z?: number };
/** What is asked of each prop, and the size it must then measure: x across, y up, z out from the wall. */
const CASES: readonly [string, (library: MaterialLibrary) => THREE.Object3D, Size][] = [
  ['Chandelier', (l) => chandelier(l, { diameter: 1, height: 1.2 }), { x: 1, y: 1.2, z: 1 }],
  ['Chandelier', (l) => chandelier(l, { diameter: 0.6, height: 0.9, candles: 5 }), { x: 0.6, y: 0.9, z: 0.6 }],
  ['Floor candelabrum', (l) => floorCandelabrum(l, { height: 1, width: 0.4 }), { x: 0.4, y: 1 }],
  ['Floor candelabrum', (l) => floorCandelabrum(l, { height: 0.7, width: 0.3, candles: 7 }), { x: 0.3, y: 0.7 }],
  ['Table candelabrum', (l) => tableCandelabrum(l, { height: 0.3, width: 0.2 }), { x: 0.2, y: 0.3 }],
  ['Wall torch', (l) => wallTorch(l, { height: 0.5, projection: 0.2 }), { y: 0.5, z: 0.2 }],
  ['Lantern', (l) => lantern(l, { height: 0.36, projection: 0.3, flame: 0.13 }), {}],
  ['Landscape painting', (l) => painting(l, { width: 0.9, height: 0.6, depth: 0.05 }), { x: 0.9, y: 0.6, z: 0.05 }],
  ['Portrait painting', (l) => painting(l, { subject: 'portrait', width: 0.5, height: 0.7, depth: 0.04 }), { x: 0.5, y: 0.7, z: 0.04 }],
  ['Banner', (l) => banner(l, { width: 0.6, height: 1.4 }), { x: 0.6, y: 1.4 }],
  ['Wooden door', (l) => woodenDoor(l, { width: 0.9, height: 1.5, depth: 0.2 }), { x: 0.9, y: 1.5, z: 0.2 }],
  ['Lectern', (l) => lectern(l, { height: 0.7, width: 0.35, depth: 0.3 }), { x: 0.35, y: 0.7, z: 0.3 }],
  ['Pointed window', (l) => pointedWindow(l, { width: 0.7, height: 1.6, depth: 0.1 }), { x: 0.7, y: 1.6, z: 0.1 }],
  ['Traceried window', (l) => traceriedWindow(l, { width: 1.4, height: 2.5, depth: 0.2 }), { x: 1.4, y: 2.5, z: 0.2 }],
  ['Rose window', (l) => roseWindow(l, { diameter: 1.2, depth: 0.15 }), { x: 1.2, y: 1.2, z: 0.15 }],
];

describe('props', () => {
  it.each(CASES)('%s has its name and the size asked for', (name, make, size) => {
    const prop = make(library);
    expect(prop.name).toBe(name);
    const measured = propBounds(prop).getSize(new THREE.Vector3());
    // Within a thousandth of a unit: 2 mm at 2 m to the unit.
    for (const axis of ['x', 'y', 'z'] as const) if (size[axis] !== undefined) expect(measured[axis]).toBeCloseTo(size[axis], 3);
  });

  it('fit a storey of 2 units and an octagon wall of 1 unit, at the sizes they come in', () => {
    // Between the floor and the underside of the next, which is 0.1 thick, there is 1.9.
    for (const make of [floorCandelabrum, tableCandelabrum, wallTorch, lantern, painting, banner, woodenDoor, lectern, pointedWindow, traceriedWindow, roseWindow]) {
      const prop = make(library);
      const size = propBounds(prop).getSize(new THREE.Vector3());
      expect(size.y, `${prop.name}, height`).toBeLessThanOrEqual(1.9);
      expect(size.x, `${prop.name}, width`).toBeLessThanOrEqual(1);
    }
    // Hung from the ceiling, the chandelier leaves room for someone 0.85 tall (1.7 m) with a hand's breadth over.
    expect(1.9 + propBounds(chandelier(library)).min.y).toBeGreaterThan(1);
  });

  it('stand on height 0, except the chandelier, which hangs from it', () => {
    for (const [name, make] of CASES) {
      const { min, max } = propBounds(make(library));
      expect(name === 'Chandelier' ? max.y : min.y, name).toBeCloseTo(0, 3);
    }
  });

  it('that go on a wall have nothing behind it', () => {
    for (const make of [wallTorch, lantern, painting, banner, woodenDoor]) expect(propBounds(make(library)).min.z).toBeGreaterThanOrEqual(-1e-6);
  });

  it('have as many flames as candles asked for', () => {
    const flames = (prop: THREE.Object3D) => prop.children.filter(({ name }) => name === 'Flame').length;
    expect(flames(chandelier(library, { candles: 12 }))).toBe(12);
    expect(flames(floorCandelabrum(library, { candles: 7 }))).toBe(7);
    expect(flames(tableCandelabrum(library, { candles: 1 }))).toBe(1);
    expect(flames(wallTorch(library))).toBe(1);
    expect(flames(lantern(library))).toBe(1);
  });

  it('flicker without growing past their size', () => {
    const prop = tableCandelabrum(library, { height: 0.3 });
    const flicker = createFlicker(prop);
    const flame = prop.children.find(({ name }) => name === 'Flame')!;
    const heights = Array.from({ length: 200 }, (_, k) => {
      flicker(k / 20);
      return flame.scale.y;
    });
    expect(Math.max(...heights)).toBeLessThanOrEqual(1);
    expect(Math.min(...heights)).toBeGreaterThan(0.75);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.05);
  });

  it('are all built in under 3 seconds, once their materials are made [timed]', () => {
    const start = performance.now();
    for (const [, make] of CASES) make(library);
    const taken = performance.now() - start;
    console.info(`${CASES.length} props built in ${Math.round(taken)} ms`);
    expect(taken).toBeLessThan(3000);
  });
});

describe('a material laid on a shape', () => {
  it('keeps its true scale on every face', () => {
    // A box 2 by 3 by 4 with a material that repeats every half unit: 4, 6 and 8 repeats along its edges.
    const uv = projectUVs(new THREE.BoxGeometry(2, 3, 4), 0.5).getAttribute('uv');
    const facesOf = (first: number) => {
      const [us, vs] = [0, 1].map((axis) => Array.from({ length: 6 }, (_, k) => uv.getComponent(first + k, axis)));
      return [Math.max(...us) - Math.min(...us), Math.max(...vs) - Math.min(...vs)];
    };
    // Three.js lists a box's faces as right, left, top, bottom, front, back, six corners each.
    expect([0, 6, 12, 18, 24, 30].map(facesOf)).toEqual([[8, 6], [8, 6], [4, 8], [4, 8], [4, 6], [4, 6]]);
  });
});
