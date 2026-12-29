// Slippers left by the door, a pair for each who has gone out to swim, from the largest to the smallest: felt ones, as wide
// before as a goose's foot is. Their backs are to the wall at z = 0 and their toes to +z, and the row is round x = 0.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import { metres } from '../scale';
import { pairWidth, rowOfSlippers, SLIPPERS, slipperLength } from '../slippersFitting';
import { Parts } from './parts';

const FELT = [0x8f2730, 0x3d4f6b, 0x6b5a33].map((color) => new THREE.MeshStandardMaterial({ name: 'Felt', color, roughness: 1 }));
const LINING = new THREE.MeshStandardMaterial({ name: 'Lining', color: 0xe6dcc6, roughness: 1 });

/** One slipper `long`, its heel at the back: a sole like a goose's foot, and a felt toe to put it in at. */
function addSlipper(parts: Parts, felt: THREE.Material, long: number, x: number, turn: number): void {
  const wide = long * SLIPPERS.wide;
  const put = (shape: THREE.BufferGeometry) => shape.rotateY(turn).translate(x, 0, SLIPPERS.wall + (turn ? long * 0.06 : 0)).scale(metres(1), metres(1), metres(1));
  const sole = new THREE.Shape();
  sole.moveTo(-wide * 0.2, 0);
  sole.quadraticCurveTo(-wide * 0.24, long * 0.4, -wide * 0.48, long * 0.84);
  sole.quadraticCurveTo(-wide * 0.28, long * 1.02, 0, long);
  sole.quadraticCurveTo(wide * 0.28, long * 1.02, wide * 0.48, long * 0.84);
  sole.quadraticCurveTo(wide * 0.24, long * 0.4, wide * 0.2, 0);
  sole.closePath();
  const flat = (thick: number, up: number) => new THREE.ExtrudeGeometry(sole, { depth: thick, bevelEnabled: false, curveSegments: 5 }).rotateX(Math.PI / 2).translate(0, up + thick, 0);
  parts.addWith(felt, put(flat(long * 0.07, 0)));
  parts.addWith(LINING, put(flat(long * 0.015, long * 0.07).scale(0.86, 1, 0.95)));
  // The toe, open behind, and a bobble on it.
  const toe = new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(wide * 0.98, long * 0.46, long * 0.62).translate(0, long * 0.07, long * 0.7);
  parts.addWith(felt, put(toe));
  parts.addWith(LINING, put(new THREE.SphereGeometry(long * 0.075, 8, 6).translate(0, long * 0.31, long * 0.7)));
}

export function slippers(library: MaterialLibrary, count: number): THREE.Group {
  const parts = new Parts(library);
  let at = -rowOfSlippers(count) / metres(1) / 2;
  for (let k = 0; k < count; k++) {
    const long = slipperLength(k, count);
    const wide = pairWidth(long);
    const middle = at + (SLIPPERS.apart + wide) / 2;
    // They were kicked off by somebody small, at the end of the row, and set straight by the rest.
    const askew = k === count - 1 ? 0.6 : 0;
    for (const side of [-1, 1]) addSlipper(parts, FELT[k % FELT.length], long, middle + (side * wide) / 4, askew * (side > 0 ? 1 : -0.35));
    at += SLIPPERS.apart + wide;
  }
  return parts.build('Slippers');
}
