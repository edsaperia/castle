// A nightcap, striped, with its long end fallen to one side and a bobble on it (docs/ASLEEP.md). In metres, about the head bone
// of whoever has it on, who faces -z: its sizes are a mouse guard's.
import * as THREE from 'three';
import { joined, tinted } from './machineParts';

const [BLUE, WHITE] = [0x3f6f9a, 0xf2ecdf] as const;
/** The middle of each ring of it, from the brim to the tip, and how wide it is there. */
const RINGS: readonly (readonly [x: number, y: number, z: number, wide: number])[] = [
  [0, 0.2, 0.02, 0.16], [0, 0.27, 0.03, 0.145], [0.02, 0.33, 0.05, 0.12], [0.07, 0.37, 0.08, 0.095], [0.14, 0.375, 0.11, 0.07], [0.21, 0.34, 0.14, 0.05], [0.265, 0.27, 0.16, 0.032], [0.29, 0.19, 0.17, 0.016],
];

export function nightcap(): THREE.BufferGeometry {
  const at = RINGS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const around = 12;
  /** A ring's corners, square to the way that the cap goes there. */
  const ring = (k: number) => {
    const way = at[Math.min(k + 1, at.length - 1)].clone().sub(at[Math.max(0, k - 1)]).normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way);
    return Array.from({ length: around }, (_, i) => new THREE.Vector3(Math.cos((i / around) * 2 * Math.PI), 0, Math.sin((i / around) * 2 * Math.PI)).multiplyScalar(RINGS[k][3]).applyQuaternion(turn).add(at[k]));
  };
  const bands = RINGS.slice(1).map((_, k) => {
    const [low, high] = [ring(k), ring(k + 1)];
    const corners = low.flatMap((a, i) => { const j = (i + 1) % around; return [a, high[i], low[j], low[j], high[i], high[j]].flatMap((one) => one.toArray()); });
    const band = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(corners, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((corners.length / 3) * 2), 2));
    band.computeVertexNormals();
    return tinted(band, k % 2 ? WHITE : BLUE);
  });
  const [bx, by, bz, wide] = RINGS[0];
  return joined([
    ...bands,
    tinted(new THREE.TorusGeometry(wide, 0.028, 6, 18).rotateX(Math.PI / 2).translate(bx, by, bz), WHITE),
    tinted(new THREE.SphereGeometry(0.04, 8, 6).translate(...(RINGS.at(-1)!.slice(0, 3) as [number, number, number])), WHITE),
  ]);
}
