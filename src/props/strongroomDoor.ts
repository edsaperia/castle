// The great door of a strongroom (#407): one thick leaf of iron with bands and rows of studs, and a round boss with eight
// spokes in its middle, that anybody knows for a vault's from across a hall. It is the same on both faces.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DOOR, heightIn, type ArchedWay } from '../doorFitting';
import { metres } from '../scale';

export const STRONG_DOOR = { thick: metres(0.16), colour: 0x5b5f66, brass: 0xb98a3c } as const;
const BAND = { high: metres(0.09), proud: metres(0.02), at: [metres(0.22), metres(0.8), metres(1.95), metres(2.5)] } as const;
const STUD = { size: metres(0.022), apart: metres(0.16) } as const;
export const BOSS = { up: metres(1.32), radius: metres(0.3), rim: metres(0.035), spokes: 8, proud: metres(0.05) } as const;

/** Its iron and its brass, from its hinge at x = 0 to the right if it hangs on the left, and its back at z = 0; or to the left. */
export function strongroomLeaf(way: ArchedWay, hand: 'left' | 'right'): { iron: THREE.BufferGeometry; brass: THREE.BufferGeometry } {
  const side = hand === 'left' ? 1 : -1;
  const width = way.width - 2 * DOOR.gap;
  const topAt = (x: number) => heightIn(way, x + DOOR.gap) - DOOR.gap;
  const across = Array.from({ length: 25 }, (_, i) => (i / 24) * width);
  const shape = new THREE.Shape([new THREE.Vector2(0, DOOR.gap), new THREE.Vector2(width, DOOR.gap), ...[...across].reverse().map((x) => new THREE.Vector2(x, topAt(x)))]);
  const { thick } = STRONG_DOOR;
  const iron: THREE.BufferGeometry[] = [new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false })];
  const brass: THREE.BufferGeometry[] = [];
  const both = (into: THREE.BufferGeometry[], make: (z: number, out: 1 | -1) => THREE.BufferGeometry) => { into.push(make(thick, 1), make(0, -1)); };

  for (const y of BAND.at) {
    // Only as far across as the arch goes at its upper edge.
    const within = across.filter((x) => topAt(x) > y + BAND.high);
    if (within.length < 2) continue;
    const [from, to] = [within[0], within.at(-1)!];
    both(iron, (z, out) => new THREE.BoxGeometry(to - from, BAND.high, BAND.proud).translate((from + to) / 2, y + BAND.high / 2, z + (out * BAND.proud) / 2));
    const count = Math.floor((to - from) / STUD.apart);
    for (let k = 0; k < count; k++) {
      const x = (from + to) / 2 + (k - (count - 1) / 2) * STUD.apart;
      both(brass, (z, out) => new THREE.ConeGeometry(STUD.size, STUD.size * 0.8, 5, 1, true).rotateX((out * Math.PI) / 2).translate(x, y + BAND.high / 2, z + out * (BAND.proud + STUD.size * 0.4)));
    }
  }
  const [cx, cy] = [width / 2, BOSS.up];
  const radius = Math.min(BOSS.radius, width * 0.36);
  both(brass, (z, out) => new THREE.TorusGeometry(radius, BOSS.rim, 7, 28).translate(cx, cy, z + out * BOSS.proud));
  both(brass, (z, out) => new THREE.CylinderGeometry(BOSS.rim * 2.2, BOSS.rim * 2.6, BOSS.proud * 1.6, 12).rotateX(Math.PI / 2).translate(cx, cy, z + out * BOSS.proud * 0.8));
  for (let k = 0; k < BOSS.spokes / 2; k++) both(brass, (z, out) => new THREE.BoxGeometry(radius * 2, BOSS.rim, BOSS.rim).rotateZ((k * Math.PI * 2) / BOSS.spokes).translate(cx, cy, z + out * BOSS.proud));

  const joined = (parts: THREE.BufferGeometry[]) => {
    const one = mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)))!;
    if (side < 0) mirror(one);
    for (const part of parts) part.dispose();
    return one;
  };
  return { iron: joined(iron), brass: joined(brass) };
}

/** Turned about left to right, for a leaf that hangs on the right: its triangles the other way round, too. */
function mirror(geometry: THREE.BufferGeometry): void {
  for (const [name, { array, itemSize }] of Object.entries(geometry.attributes) as [string, THREE.BufferAttribute][]) for (let i = 0; i < array.length; i += itemSize * 3) {
    for (let k = 0; k < itemSize; k++) [array[i + itemSize + k], array[i + itemSize * 2 + k]] = [array[i + itemSize * 2 + k], array[i + itemSize + k]];
    if (name !== 'uv') for (let corner = 0; corner < 3; corner++) array[i + corner * itemSize] *= -1;
  }
}
