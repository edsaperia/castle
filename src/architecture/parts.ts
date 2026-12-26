// The solids every feature is made of. Geometry is in plan coordinates: x and y as in src/grid, z upwards.
import * as THREE from 'three';
import type { Point } from '../grid/grid';
import { direction, distance, edgesOf, leftOf, mitreAt } from './plan';

/** What a part is made of, which is all the drawing needs to colour it. */
export type Tone = 'wall' | 'dressing' | 'web' | 'floor' | 'roof' | 'figure';

export interface Part {
  readonly tone: Tone;
  readonly geometry: THREE.BufferGeometry;
  /** True for what can be taken off to see inside: roofs, vault webs, near walls. */
  readonly cover?: boolean;
}

/** A point on an upright plane: s along it, z up. */
export type UprightPoint = readonly [s: number, z: number];

export const covering = (parts: readonly Part[]): Part[] => parts.map((part) => ({ ...part, cover: true }));

const toVectors = (points: readonly UprightPoint[]) => points.map(([x, y]) => new THREE.Vector2(x, y));

function shapeOf(outline: readonly UprightPoint[], holes: readonly (readonly UprightPoint[])[] = []): THREE.Shape {
  const shape = new THREE.Shape(toVectors(outline));
  shape.holes = holes.map((hole) => new THREE.Path(toVectors(hole)));
  return shape;
}

/** A flat-sided solid from its faces, each a loop of corners anticlockwise from outside. Faces must be convex. */
export function solid(faces: readonly (readonly (readonly [number, number, number])[])[]): THREE.BufferGeometry {
  const positions = faces.flatMap((face) =>
    face.slice(2).flatMap((corner, i) => [...face[0], ...face[i + 1], ...corner]));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** An outline in plan raised from one height to another. */
export function prism(outline: readonly Point[], from: number, to: number, holes: readonly (readonly Point[])[] = []) {
  return new THREE.ExtrudeGeometry(shapeOf(outline, holes), { depth: to - from, bevelEnabled: false }).translate(0, 0, from);
}

/** An outline in plan raised from a flat base to a sloping top, whose height must be one plane over the outline. */
export function slopedPrism(outline: readonly Point[], base: number, topAt: (p: Point) => number): THREE.BufferGeometry {
  const geometry = prism(outline, 0, 1);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    position.setZ(i, position.getZ(i) < 0.5 ? base : topAt([position.getX(i), position.getY(i)]));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A pyramid from an outline up to a point. */
export function pyramid(outline: readonly Point[], base: number, apex: readonly [number, number, number]) {
  return solid([
    ...edgesOf(outline).map(({ from, to }) => [[...from, base], [...to, base], apex] as const),
    outline.map((p) => [...p, base] as const).reverse(),
  ]);
}

export interface Slab {
  /** Where on the line a → b, and how far to its left (into the cell, for an outline's edge), the slab starts and ends. */
  readonly near: number;
  readonly far: number;
  /** How much shorter the slab gets at each end per unit to the left, so that walls meet at a corner. */
  readonly mitres?: readonly [number, number];
}

/** A shape drawn on the upright plane through a and b, given thickness from `near` to `far` to the left of a → b. */
export function upright(
  a: Point, b: Point, outline: readonly UprightPoint[], { near, far, mitres = [0, 0] }: Slab,
  holes: readonly (readonly UprightPoint[])[] = [],
): THREE.BufferGeometry {
  const geometry = new THREE.ExtrudeGeometry(shapeOf(outline, holes), { depth: far - near, bevelEnabled: false });
  const [d, length] = [direction(a, b), distance(a, b)];
  const left = leftOf(d);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    // The extrusion runs right to left of a → b, which keeps the faces turned outwards.
    const t = far - position.getZ(i);
    let s = position.getX(i);
    if (s < 1e-9) s += t * mitres[0];
    else if (s > length - 1e-9) s -= t * mitres[1];
    position.setXYZ(i, a[0] + d[0] * s + left[0] * t, a[1] + d[1] * s + left[1] * t, position.getY(i));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** For each edge that carries a wall, how its ends are mitred: only where the next edge carries one too. */
export function mitresOf(outline: readonly Point[], walled: readonly boolean[], i: number): [number, number] {
  const n = outline.length;
  return [
    walled[(i + n - 1) % n] ? mitreAt(outline, i) : 0,
    walled[(i + 1) % n] ? mitreAt(outline, i + 1) : 0,
  ];
}

/** A person, for scale. */
export function figure([x, y]: Point, base: number, height: number): Part[] {
  const upright = (geometry: THREE.BufferGeometry, z: number) => geometry.rotateX(Math.PI / 2).translate(x, y, base + z);
  return [
    { tone: 'figure', geometry: upright(new THREE.CylinderGeometry(0.09, 0.13, height * 0.8, 10), height * 0.4) },
    { tone: 'figure', geometry: upright(new THREE.SphereGeometry(height * 0.1, 10, 8), height * 0.9) },
  ];
}
