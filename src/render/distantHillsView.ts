import * as THREE from 'three';
import type { Terrain } from '../terrain/terrain';
import { distantCover, waterColour } from './terrainColours';

/** The hills beyond the map, for the ground's own material. */
export function distantHillsGeometry(terrain: Terrain): THREE.BufferGeometry {
  const { points, triangles } = terrain.distantHills;
  const positions = new Float32Array(points.length);
  // Plan y runs away from the viewer (three's -z).
  for (let i = 0; i < points.length; i += 3) positions.set([points[i], points[i + 2], -points[i + 1]], i);
  const geometry = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(positions, 3))
    .setIndex(new THREE.BufferAttribute(triangles, 1));
  geometry.computeVertexNormals();
  const { colours, grasses } = distantCover(terrain, geometry.attributes.normal.array);
  return geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3)).setAttribute('grasses', new THREE.BufferAttribute(grasses, 3, true));
}

/** The sea beyond the map: a flat sheet over every triangle of the distant land that is under it. Nothing without a sea. */
export function distantSeaGeometry({ field: { seaLevel = -Infinity }, distantHills: { points, triangles } }: Terrain): THREE.BufferGeometry {
  const count = points.length / 3;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colours = new Float32Array(count * 4);
  const index: number[] = [];
  if (seaLevel > -Infinity) {
    for (let i = 0; i < count; i++) {
      positions.set([points[i * 3], seaLevel, -points[i * 3 + 1]], i * 3);
      normals[i * 3 + 1] = 1;
      waterColour(Math.max(0, seaLevel - points[i * 3 + 2]), colours, i);
    }
    for (let t = 0; t < triangles.length; t += 3) {
      const corners = triangles.subarray(t, t + 3);
      if (corners.some((i) => points[i * 3 + 2] < seaLevel)) index.push(...corners);
    }
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.BufferAttribute(normals, 3))
    .setAttribute('color', new THREE.BufferAttribute(colours, 4))
    .setIndex(index);
}
