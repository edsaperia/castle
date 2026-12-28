// The shapes of the shot's marks (docs/MINIGAMES.md): the iron bracket they hang on, a lantern, a bell, and a sack on a
// rope. Each hangs from the origin, down; the wall is behind it, at -z. Colours are in the corners.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { metres } from '../scale';
import { box, post, turned } from './parts';

const IRON = 0x3a3a40;
const BRONZE = 0xe0aa48;
const SACK = 0xa98c5e;
const CORD = 0xe0c68c;

function tinted(geometry: THREE.BufferGeometry, colour: number): THREE.BufferGeometry {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(loose.attributes)) if (name !== 'position') loose.deleteAttribute(name);
  loose.computeVertexNormals();
  const { r, g, b } = new THREE.Color(colour);
  const { count } = loose.getAttribute('position');
  // Each face a stroke of its own.
  loose.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: count * 3 }, (_, i) => [r, g, b][i % 3] * (0.9 + 0.2 * ((Math.floor(i / 9) * 37) % 11) / 10)), 3));
  return loose;
}
const joined = (parts: THREE.BufferGeometry[]) => {
  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geometry;
};

/** An arm out from the wall, `out` long, with a stay under it and a hook at its end. */
export const bracket = (out: number): THREE.BufferGeometry => joined([
  tinted(box(metres(0.035), metres(0.035), out, 0, 0, -out / 2), IRON),
  tinted(box(metres(0.025), metres(0.025), out * 0.95).rotateX(0.7).translate(0, -out * 0.33, -out * 0.62), IRON),
  tinted(box(metres(0.12), metres(0.3), metres(0.025), 0, -metres(0.08), -out + metres(0.0125)), IRON),
]);

/** A chain of one length, down from the origin, to be stretched. */
export const chain = (): THREE.BufferGeometry => tinted(new THREE.CylinderGeometry(metres(0.012), metres(0.012), 1, 5, 6).translate(0, -0.5, 0), IRON);
export const cord = (): THREE.BufferGeometry => tinted(new THREE.CylinderGeometry(metres(0.035), metres(0.035), 1, 6, 4).translate(0, -0.5, 0), CORD);

/** A rope `long` long, down from the origin: three strands laid round one another, each a shade of its own. */
export function laidRope(long: number, radius = metres(0.03)): THREE.BufferGeometry {
  const turns = long / (radius * 9);
  const steps = Math.ceil(turns * 10);
  return joined([0, 1, 2].map((strand) => {
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      const turn = ((i / steps) * turns + strand / 3) * 2 * Math.PI;
      return new THREE.Vector3(Math.cos(turn) * radius * 0.5, (-i / steps) * long, Math.sin(turn) * radius * 0.5);
    });
    return tinted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, radius * 0.56, 5), [0xe6cf98, 0xc8a869, 0xa9874c][strand]);
  }));
}

/** The iron of a lantern, its middle at the origin, `radius` to its sides. Its glass is by itself. */
export function lanternFrame(radius: number): THREE.BufferGeometry {
  const [wide, high] = [radius * 1.1, radius * 1.7];
  const bars = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => tinted(box(radius * 0.13, high, radius * 0.13, (x * wide) / 2, 0, (z * wide) / 2), IRON));
  return joined([
    ...bars,
    tinted(box(wide * 1.25, radius * 0.16, wide * 1.25, 0, -high / 2, 0), IRON),
    tinted(new THREE.ConeGeometry(wide * 0.95, radius * 0.7, 4).rotateY(Math.PI / 4).translate(0, high / 2 + radius * 0.3, 0), IRON),
    tinted(new THREE.TorusGeometry(radius * 0.18, radius * 0.05, 5, 8).translate(0, high / 2 + radius * 0.75, 0), IRON),
  ]);
}
export const lanternGlass = (radius: number): THREE.BufferGeometry => box(radius * 0.98, radius * 1.6, radius * 0.98);

export function bell(radius: number): THREE.BufferGeometry {
  return joined([
    tinted(turned([[0, radius * 0.95], [radius * 0.3, radius * 0.9], [radius * 0.52, radius * 0.6], [radius * 0.6, 0], [radius * 0.75, -radius * 0.6], [radius * 1, -radius * 0.9], [radius * 0.92, -radius * 0.9], [radius * 0.6, -radius * 0.3], [0, radius * 0.6]], 0, 0, 0, 14), BRONZE),
    tinted(new THREE.SphereGeometry(radius * 0.17, 7, 5).translate(0, -radius * 0.95, 0), IRON),
  ]);
}

/** A heavy sack, its neck at the origin. */
export const sack = (): THREE.BufferGeometry => joined([
  tinted(new THREE.SphereGeometry(metres(0.24), 9, 7).scale(1, 1.2, 0.9).translate(0, -metres(0.34), 0), SACK),
  tinted(post(metres(0.09), metres(0.13), 0, -metres(0.12), 0, metres(0.06)), SACK),
  tinted(new THREE.TorusGeometry(metres(0.07), metres(0.02), 5, 9).rotateX(Math.PI / 2).translate(0, -metres(0.09), 0), CORD),
]);
