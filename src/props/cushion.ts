// A round cushion by a fire, for somebody to sleep on, with a cord round it and four buttons. It stands round 0.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import { ball, Parts, turned } from './parts';

const VELVET = new THREE.MeshStandardMaterial({ name: 'Cushion', color: 0x2f4a6d, roughness: 1 });

export function cushion(library: MaterialLibrary, wide: number, high: number): THREE.Group {
  const parts = new Parts(library);
  const r = wide / 2;
  // Pressed in at the middle by whoever lies there.
  parts.addWith(VELVET, turned([[0, 0], [0.86, 0], [0.97, 0.22], [1, 0.5], [0.95, 0.82], [0.8, 1], [0.5, 0.88], [0, 0.78]].map(([a, h]) => [a * r, h * high] as const), 0, 0, 0, 24));
  parts.add('Gilding', new THREE.TorusGeometry(r * 0.985, high * 0.06, 6, 28).rotateX(Math.PI / 2).translate(0, high * 0.5, 0));
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) parts.add('Gilding', ball(high * 0.13, x * r * 0.6, high * 0.93, z * r * 0.6));
  return parts.build('Cushion');
}
