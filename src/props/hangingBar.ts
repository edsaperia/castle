// The iron bar that the bats' guards hang from, off duty (docs/GUARDS.md): two arms out from a wall, each with a stay under
// it, and a bar across. It stands at the place on the floor under its middle, with the wall behind it, at +z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { metres } from '../scale';

/** Metres: how high its middle is, as art/guards/moves.py has it (`BAR`), how far from the wall, and half its length. */
export const HANGING_BAR = { high: 2.6, out: 0.45, half: 0.62, thick: 0.022 } as const;

const IRON = 0x4a4a52;
const UP = new THREE.Vector3(0, 1, 0);

/** With `up`, how high the ceiling is in metres, it hangs from that by two chains, and there is no wall behind it (docs/ASLEEP.md). */
export function hangingBar(up?: number): THREE.Mesh {
  const { high, out, half, thick } = HANGING_BAR;
  const rod = (from: readonly [number, number, number], to: readonly [number, number, number], radius: number) => {
    const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    const way = b.clone().sub(a);
    return new THREE.CylinderGeometry(radius, radius, way.length(), 7).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way.normalize())).translate(...a.lerp(b, 0.5).toArray());
  };
  const pieces: THREE.BufferGeometry[] = [rod([-half - 0.05, high, 0], [half + 0.05, high, 0], thick)];
  for (const side of [-half, half]) {
    if (up !== undefined) {
      // Links by turns, seen flat and on edge.
      const link = 0.13;
      for (let k = 0; high + k * link < up; k++) pieces.push(new THREE.TorusGeometry(0.04, 0.009, 4, 8).scale(0.6, 1.8, 1).rotateY(k % 2 ? Math.PI / 2 : 0).translate(side, high + link * (k + 0.5), 0));
      pieces.push(new THREE.SphereGeometry(0.034, 7, 5).translate(side + Math.sign(side) * 0.05, high, 0));
      continue;
    }
    pieces.push(rod([side, high, 0], [side, high, out], 0.018), rod([side, high, out * 0.35], [side, high - 0.3, out], 0.013), new THREE.BoxGeometry(0.07, 0.42, 0.02).translate(side, high - 0.14, out - 0.01), new THREE.SphereGeometry(0.034, 7, 5).translate(side + Math.sign(side) * 0.05, high, 0));
  }
  const geometry = mergeGeometries(pieces).scale(metres(1), metres(1), metres(1));
  // The iron is in the corners, for its material's colour says how lit it is.
  const { r, g, b } = new THREE.Color(IRON);
  geometry.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: geometry.getAttribute('position').count * 3 }, (_, i) => [r, g, b][i % 3]), 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
  for (const piece of pieces) piece.dispose();
  mesh.name = 'Hanging bar';
  return mesh;
}
