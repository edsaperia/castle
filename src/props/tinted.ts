// Shapes with their colours in their corners, so that a thing of many parts is drawn at once. In metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, turned } from './parts';

export type Shape = THREE.BufferGeometry;
export type Spot = readonly [x: number, y: number, z: number];

/** One part, in one colour. Only positions and normals are kept. */
export function tinted(geometry: Shape, colour: number): Shape {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(loose.attributes)) if (name !== 'position' && name !== 'normal') loose.deleteAttribute(name);
  const { r, g, b } = new THREE.Color(colour);
  const count = loose.getAttribute('position').count;
  loose.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: count * 3 }, (_, i) => [r, g, b][i % 3]), 3));
  return loose;
}

export const joined = (parts: Shape[]): Shape => {
  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geometry;
};

/** Turned on a lathe about the upright, from (radius, height) places. */
export const lathe = (profile: readonly (readonly [number, number])[], colour: number, sides = 12): Shape =>
  tinted(turned(profile.map(([r, h]) => [r, h] as const), 0, 0, 0, sides), colour);

/** A cut stone. */
export const jewel = (x: number, y: number, z: number, colour: number, radius = 0.01): Shape => tinted(new THREE.OctahedronGeometry(radius).translate(x, y, z), colour);
/** So many of them round a stem. */
export const jewels = (radius: number, y: number, count: number, colour: number, size = 0.008): Shape[] =>
  Array.from({ length: count }, (_, i) => jewel(Math.cos((i / count) * Math.PI * 2) * radius, y, Math.sin((i / count) * Math.PI * 2) * radius, colour, size));

/** A ball, as wide, high and deep as it is told. */
export const orb = ([x, y, z]: Spot, radius: number | Spot, colour: number, [across, up] = [8, 6]): Shape => {
  const [rx, ry, rz] = typeof radius === 'number' ? [radius, radius, radius] : radius;
  return tinted(new THREE.SphereGeometry(1, across, up).scale(rx, ry, rz).translate(x, y, z), colour);
};
export const block = (size: Spot, [x, y, z]: Spot, colour: number, turn: Spot = [0, 0, 0]): Shape =>
  tinted(box(size[0], size[1], size[2]).rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(x, y, z), colour);
/** A ring about the z axis, or an arc of one from +x, then turned. */
export const ring = ([x, y, z]: Spot, radius: number, thick: number, colour: number, turn: Spot = [0, 0, 0], arc = Math.PI * 2, [round, along] = [4, 16]): Shape =>
  tinted(new THREE.TorusGeometry(radius, thick, round, along, arc).rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(x, y, z), colour);
/** A round bar along places, whose thickness may change along it. */
export function rod(way: readonly Spot[], thick: number | readonly number[], colour: number, sides = 5): Shape {
  const points = way.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = points.length > 2 ? new THREE.CatmullRomCurve3(points) : new THREE.LineCurve3(points[0], points[1]);
  const many = points.length > 2 ? points.length * 2 : 1;
  const tube = new THREE.TubeGeometry(curve, many, 1, sides, false);
  // Each ring of it about its own middle.
  const at = tube.getAttribute('position');
  const middle = new THREE.Vector3();
  for (let i = 0; i <= many; i++) {
    curve.getPointAt(i / many, middle);
    const own = typeof thick === 'number' ? thick : (() => { const k = (i / many) * (thick.length - 1); const j = Math.min(Math.floor(k), thick.length - 2); return thick[j] + (thick[j + 1] - thick[j]) * (k - j); })();
    for (let k = 0; k <= sides; k++) {
      const n = i * (sides + 1) + k;
      at.setXYZ(n, middle.x + (at.getX(n) - middle.x) * own, middle.y + (at.getY(n) - middle.y) * own, middle.z + (at.getZ(n) - middle.z) * own);
    }
  }
  tube.computeVertexNormals();
  return tinted(tube, colour);
}
/** A flat plate cut to an outline that is convex enough to fan, a little thick, facing +z. */
export const plate = (outline: readonly (readonly [number, number])[], thick: number, [x, y, z]: Spot, colour: number, turn: Spot = [0, 0, 0]): Shape =>
  tinted(new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([a, b]) => new THREE.Vector2(a, b))), { depth: thick, bevelEnabled: false })
    .rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(x, y, z), colour);
