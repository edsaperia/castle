// Where a cell's side runs in line with its middle, its share of a pitched roof stands upright, as the end of a step in
// the roof; there it must not lie in the plane of a wall's face, or the two flicker (the fault hunter's z-fighting, PR #70).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildStone, DEMO_RECIPE } from '../src/castle/createCastle';
import type { MeshData } from '../src/castle/meshData';

interface Flat { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; normal: THREE.Vector3 }

function trianglesOf(meshes: readonly MeshData[]): Flat[] {
  return meshes.flatMap(({ positions, index }) => Array.from({ length: index.length / 3 }, (_, t) => {
    const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromArray(positions, index[t * 3 + k] * 3));
    return { a, b, c, normal: b.clone().sub(a).cross(c.clone().sub(a)).normalize() };
  }));
}

/** Places spread over a triangle, kept in from its edges. */
const placesIn = ({ a, b, c }: Flat) => [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [2, 2, 1], [2, 1, 2], [1, 2, 2]]
  .map(([p, q, r]) => a.clone().multiplyScalar(p).add(b.clone().multiplyScalar(q)).add(c.clone().multiplyScalar(r)).divideScalar(p + q + r));

/** Whether a place on a triangle's plane is inside it. */
function isIn(place: THREE.Vector3, { a, b, c, normal }: Flat): boolean {
  return [[a, b], [b, c], [c, a]].every(([p, q]) => q.clone().sub(p).cross(place.clone().sub(p)).dot(normal) > 0);
}

describe.each([1, 8, 427942])('the demo’s castle of seed %i', (seed) => {
  it('has no upright end of a roof in the plane of a wall’s face', () => {
    const { dressed } = buildStone(DEMO_RECIPE, seed);
    const outside = dressed.outside.flat();
    const ends = trianglesOf(outside.filter(({ material }) => material === 'Roof slates')).filter(({ normal }) => Math.abs(normal.y) < 0.01);
    const walls = trianglesOf(outside.filter(({ material }) => material === 'Ashlar wall')).filter(({ normal }) => Math.abs(normal.y) < 0.01);
    expect(ends.length).toBeGreaterThan(0);
    const flickering: string[] = [];
    for (const end of ends) {
      const plane = end.normal.dot(end.a);
      const near = walls.filter(({ normal, a }) => normal.dot(end.normal) > 0.9995 && Math.abs(normal.dot(a) - plane) < 5e-4);
      const shared = placesIn(end).filter((place) => near.some((wall) => isIn(place, wall)));
      if (shared.length) flickering.push(`${end.a.x.toFixed(2)}, ${(-end.a.z).toFixed(2)}, ${end.a.y.toFixed(2)}`);
    }
    expect(flickering).toEqual([]);
  }, 60_000);
});
