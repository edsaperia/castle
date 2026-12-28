// A napkin as it is tied on to eat (docs/GUARDS.md): a red and white check bib under the chin, a band round the neck, and a
// knot at the nape whose two ends stand up like ears, so that it is seen from behind too. In metres, about the neck of whoever
// has it on, who faces -z: its sizes are a mouse guard's.
import * as THREE from 'three';
import { joined, tinted } from './machineParts';

const [RED, PINK, WHITE] = [0xc22c2c, 0xe08a84, 0xf6f0e4] as const;
/** Checks across and down, half its width, how far it hangs, and how far before and behind him it goes round. */
const [ACROSS, DOWN, HALF, HANGS, FRONT, BACK, SIDE] = [6, 5, 0.2, 0.27, -0.235, 0.2, 0.24] as const;

/** One check of the bib, by where its corners are across (-1 to 1) and down (0 to 1). */
function check(u0: number, u1: number, v0: number, v1: number): THREE.BufferGeometry {
  // It comes to a point below, and goes round his front.
  const at = (u: number, v: number) => {
    const wide = HALF * (1 - 0.55 * v * v);
    return [u * wide, -v * HANGS * (1 - 0.35 * u * u), FRONT + 0.1 * u * u - 0.02 * Math.sin(v * Math.PI)];
  };
  const corners = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v0), at(u1, v1), at(u0, v1)].flat();
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(corners, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2));
  geometry.computeVertexNormals();
  return geometry;
}

export function napkin(): THREE.BufferGeometry {
  const bib = Array.from({ length: ACROSS * DOWN }, (_, k) => {
    const [i, j] = [k % ACROSS, Math.floor(k / ACROSS)];
    const reds = (i % 2) + (j % 2);
    return tinted(check((i / ACROSS) * 2 - 1, ((i + 1) / ACROSS) * 2 - 1, j / DOWN, (j + 1) / DOWN), reds === 2 ? RED : reds === 1 ? PINK : WHITE);
  });
  const middle = (FRONT + BACK) / 2;
  return joined([
    ...bib,
    tinted(new THREE.TorusGeometry(1, 0.1, 5, 20).rotateX(Math.PI / 2).scale(SIDE, 0.3, (BACK - FRONT) / 2).translate(0, 0, middle), RED),
    tinted(new THREE.SphereGeometry(0.04, 8, 6).translate(0, 0.01, BACK + 0.02), RED),
    ...[-1, 1].flatMap((side) => [[0.17, 0.055, WHITE], [0.13, 0.03, RED]].map(([long, wide, colour], k) =>
      tinted(new THREE.ConeGeometry(wide, long, 7).scale(1, 1, 0.35).rotateX(Math.PI).translate(0, 0.105, k * 0.014).rotateZ(-side * 0.75).translate(side * 0.015, 0.01, BACK + 0.03), colour))),
  ]);
}
