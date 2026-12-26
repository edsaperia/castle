import * as THREE from 'three';
import { metres } from '../scale';

/** A carpet's rolled binding, from the floor up its side and over onto its pile: how far in from its edge, and how high over its top. */
const BINDING = { in: metres(0.024), over: metres(0.004) } as const;
/** Tufts of the fringe: how long they are, and how far apart. */
export const FRINGE = { long: metres(0.08), apart: metres(0.026) } as const;

/**
 * The binding round a carpet and, if it has one, the fringe at its two ends, in one shape of one colour. The carpet lies
 * round 0 with its top at `thick`; the fringe goes on past its length.
 */
export function carpetEdge(width: number, length: number, thick: number, hasFringe: boolean): THREE.BufferGeometry {
  const [position, normal, index]: [number[], number[], number[]] = [[], [], []];
  // Its section: how far in, how high, and the way it faces there, as out and up.
  const section = [
    [0, 0, 1, 0], [0, thick * 0.7, 0.95, 0.3], [BINDING.in * 0.25, thick + BINDING.over * 0.8, 0.6, 0.8],
    [BINDING.in * 0.55, thick + BINDING.over, 0, 1], [BINDING.in, thick - metres(0.001), -0.5, 0.87],
  ] as const;
  for (let side = 0; side < 4; side++) {
    const [cos, sin] = [[1, 0], [0, 1], [-1, 0], [0, -1]][side];
    const [half, out] = side % 2 ? [length / 2, width / 2] : [width / 2, length / 2];
    const first = position.length / 3;
    for (const [inward, high, facing, up] of section) {
      for (const end of [-1, 1]) {
        // Mitred at the corners.
        const [right, away] = [end * (half - inward), out - inward];
        position.push(right * cos + away * sin, high, away * cos - right * sin);
        normal.push(facing * sin, up, facing * cos);
      }
    }
    for (let k = 0; k < section.length - 1; k++) {
      const a = first + k * 2;
      index.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  }
  if (hasFringe) {
    const tufts = Math.floor(width / FRINGE.apart);
    for (const end of [-1, 1]) {
      for (let k = 0; k < tufts; k++) {
        const x = (k - (tufts - 1) / 2) * FRINGE.apart;
        // Each leans its own way, and lies on the floor from half way.
        const lean = Math.sin(k * 7.3 + end) * FRINGE.apart * 0.45;
        const [half, z] = [FRINGE.apart * 0.36, (length / 2) * end];
        const first = position.length / 3;
        for (const [along, high, wide, up] of [[0, thick * 0.6, 1, 0.8], [0.5, thick * 0.3, 0.9, 1], [1, metres(0.004), 0.35, 1]] as const) {
          const away = FRINGE.long * along * (1 - 0.12 * (0.5 + 0.5 * Math.sin(k * 4.1)));
          for (const way of [-1, 1]) {
            position.push(x + lean * along + way * half * wide, high, z + end * away);
            normal.push(way * 0.6, up, end * 0.3);
          }
        }
        for (const a of [first, first + 2]) index.push(...(end > 0 ? [a, a + 2, a + 3, a, a + 3, a + 1] : [a, a + 3, a + 2, a, a + 1, a + 3]));
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    // Props are joined by shape, and all others have these.
    .setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2))
    .setIndex(index);
  geometry.normalizeNormals();
  return geometry;
}
