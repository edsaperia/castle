// Pots of honey, put up for the winter: brown clay with a waxed cloth tied over each. Or one that has been seen to, with its
// cloth off, a spoon in it and honey down its side. Two rows, one on the other. Clay, so that none is a double of the gold there is to take
// (docs/FURNITURE.md, *No doubles*). A row has its back to the wall at z = 0; one by itself stands round 0.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import { POT } from '../potsFitting';
import { createRng } from '../rng';
import { metres } from '../scale';
import { Parts, turned } from './parts';

const plain = (name: string, color: number, roughness: number) => new THREE.MeshStandardMaterial({ name, color, roughness });
const [CLAY, CLOTH, STRING, HONEY, WOOD] = [plain('Honey clay', 0x8a5a34, 0.75), plain('Waxed cloth', 0xd9cfb4, 1), plain('String', 0x6b5637, 1), plain('Honey', 0xd98a14, 0.25), plain('Spoon', 0xa9793f, 0.9)];
const [R, H] = [POT.wide / 2, POT.high];

function addPot(parts: Parts, x: number, z: number, size: number, isEmpty: boolean, y = 0): void {
  const put = (material: THREE.Material, shape: THREE.BufferGeometry) => parts.addWith(material, shape.scale(size, size, size).translate(x, y, z).scale(metres(1), metres(1), metres(1)));
  put(CLAY, turned([[0, 0], [R * 0.68, 0], [R * 0.92, H * 0.2], [R, H * 0.45], [R * 0.9, H * 0.72], [R * 0.7, H * 0.84], [R * 0.76, H * 0.9], [R * 0.66, H * 0.9], [R * 0.6, H * 0.8], [0, H * 0.3]], 0, 0, 0, 14));
  if (!isEmpty) {
    put(CLOTH, turned([[R * 0.98, H * 0.74], [R * 0.8, H * 0.84], [R * 0.82, H * 0.92], [R * 0.6, H * 1.0], [0, H * 1.02]], 0, 0, 0, 14));
    put(STRING, new THREE.TorusGeometry(R * 0.8, R * 0.05, 5, 16).rotateX(Math.PI / 2).translate(0, H * 0.85, 0));
    return;
  }
  put(HONEY, new THREE.SphereGeometry(R * 0.16, 8, 6).scale(1, 2.6, 0.5).translate(0, H * 0.62, R * 0.93));
  put(HONEY, new THREE.CylinderGeometry(R * 0.9, R * 1.05, 0.008, 14).scale(1, 1, 0.8).translate(R * 0.5, 0.004, R * 0.9));
  put(WOOD, new THREE.CylinderGeometry(0.009, 0.011, H * 1.3, 6).translate(0, H * 0.65, 0).rotateZ(-0.42).translate(-R * 0.1, H * 0.2, 0));
}

export function honeyPots(library: MaterialLibrary, count: number, isEmpty = false): THREE.Group {
  const parts = new Parts(library);
  const rng = createRng(count * 31 + 7);
  for (let k = 0; k < count; k++) addPot(parts, isEmpty ? 0 : (k + 0.5 - count / 2) * (POT.wide + POT.apart), isEmpty ? 0 : POT.wall + R, 0.9 + rng() * 0.1, isEmpty);
  // The next stand on the cloths of the first, each between two. They were put up by somebody who likes to see it.
  if (!isEmpty) for (let k = 0; k < count - 1; k++) addPot(parts, (k + 1 - count / 2) * (POT.wide + POT.apart), POT.wall + R, 0.9 + rng() * 0.1, false, H * 0.95);
  return parts.build('Honey pots');
}
