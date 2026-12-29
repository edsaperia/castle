// The rack by the door of a house that is out hunting: its boots are gone, and the leads from the pegs over it, and there is
// only the mud that they left. But for a lead, and what somebody dropped or did not take (`LEFT`). Its back is to
// the wall at z = 0, and it is round x = 0.
import * as THREE from 'three';
import { PAIRS, RACK, rackOf } from '../bootsFitting';
import type { MaterialLibrary } from '../materials/library';
import { createRng } from '../rng';
import { metres } from '../scale';
import { ball, box, Parts, turned } from './parts';

const plain = (name: string, color: number, roughness: number) => new THREE.MeshStandardMaterial({ name, color, roughness });
const [LEATHER, SOLE, MUD, TAN, LEAD, IRON, ASH, STEEL] = [plain('Boot leather', 0x5a3420, 0.6), plain('Boot sole', 0x231a14, 0.9), plain('Dried mud', 0x6d5638, 1), plain('Glove leather', 0xd9b25a, 0.8), plain('Lead', 0x8f2a22, 0.8), plain('Peg', 0x3a3a40, 0.5), plain('Ash', 0xb08a58, 0.8), plain('Boar spear', 0xb9bec4, 0.35)];

/** A tall boot standing at 0 with its toe to +z. */
function boot(put: (material: THREE.Material, shape: THREE.BufferGeometry) => void): void {
  put(LEATHER, turned([[0.052, 0.03], [0.05, 0.1], [0.062, 0.24], [0.068, 0.4], [0.06, 0.4], [0.05, 0.12]], 0, 0, 0, 12));
  put(TAN, turned([[0.07, 0.35], [0.073, 0.41], [0.06, 0.41]], 0, 0, 0, 12));
  put(LEATHER, new THREE.SphereGeometry(1, 12, 8).scale(0.052, 0.055, 0.13).translate(0, 0.055, 0.075));
  put(SOLE, box(0.1, 0.022, 0.26, 0, 0.011, 0.07));
  put(SOLE, box(0.09, 0.03, 0.07, 0, 0.015, -0.04));
}

/** A gauntlet flat on its back at 0, its fingers to +z. */
function glove(put: (material: THREE.Material, shape: THREE.BufferGeometry) => void): void {
  put(TAN, new THREE.SphereGeometry(1, 10, 6).scale(0.055, 0.02, 0.06).translate(0, 0.02, 0));
  for (let k = 0; k < 4; k++) put(TAN, new THREE.CapsuleGeometry(0.012, 0.05, 3, 6).rotateX(Math.PI / 2 - 0.15).rotateY((k - 1.5) * 0.16).translate((k - 1.5) * 0.026, 0.022, 0.08));
  put(TAN, new THREE.CapsuleGeometry(0.013, 0.035, 3, 6).rotateX(Math.PI / 2).rotateY(-0.9).translate(-0.064, 0.02, 0.02));
  // Its wide cuff, fallen flat.
  put(LEATHER, turned([[0.05, 0], [0.08, 0.13], [0.076, 0.13], [0.046, 0]], 0, 0, 0, 10).scale(1, 1, 0.24).rotateX(-Math.PI / 2).translate(0, 0.022, -0.05));
}

export function bootRack(library: MaterialLibrary, version: number = PAIRS[0]): THREE.Group {
  const { pairs, left: what } = rackOf(version);
  const parts = new Parts(library);
  const rng = createRng(version * 53 + 11);
  const big = (shape: THREE.BufferGeometry) => shape.scale(metres(1), metres(1), metres(1));
  const wide = pairs * RACK.place + 2 * RACK.end;
  const { wall, deep, high } = RACK;
  const put = (material: THREE.Material, shape: THREE.BufferGeometry) => parts.addWith(material, big(shape));
  const timber = (w: number, h: number, d: number, x: number, y: number, z: number) => parts.add('Rough timber', big(box(w, h, d, x, y, z)));
  // Two ends, a shelf of slats to let the wet through, a rail for the toes, and a board along the back with a peg for each.
  for (const side of [-1, 1]) {
    timber(0.045, 0.3, deep, side * (wide / 2 - 0.0225), 0.15, wall + deep / 2);
    timber(0.045, high, 0.045, side * (wide / 2 - 0.0225), high / 2, wall + 0.0225);
  }
  for (let k = 0; k < 4; k++) timber(wide - 0.09, 0.022, 0.06, 0, 0.13, wall + 0.05 + k * 0.08);
  timber(wide - 0.09, 0.05, 0.022, 0, 0.27, wall + deep - 0.011);
  timber(wide, 0.13, 0.024, 0, high - 0.065, wall + 0.012);
  const left = 1 + Math.floor(rng() * (pairs - 2));
  for (let k = 0; k < pairs; k++) {
    const x = -wide / 2 + RACK.end + (k + 0.5) * RACK.place;
    put(IRON, new THREE.CylinderGeometry(0.009, 0.011, 0.07, 6).rotateX(Math.PI / 2 - 0.3).translate(x, high - 0.06, wall + 0.055));
    // Where each pair stood, two soles in dried mud, and what fell off them.
    for (const side of [-1, 1]) {
      const at = x + side * 0.055;
      put(MUD, new THREE.CylinderGeometry(0.046, 0.05, 0.006, 10).scale(1, 1, 1.5).translate(at, 0.144, wall + 0.2));
      put(MUD, new THREE.CylinderGeometry(0.036, 0.04, 0.006, 8).translate(at, 0.144, wall + 0.09));
    }
    for (let c = 0; c < 3; c++) put(MUD, ball(0.008 + rng() * 0.012, x + (rng() - 0.5) * 0.2, 0.006, wall + deep + (rng() - 0.3) * 0.12));
  }
  // The lead that nobody took, over its peg, and the boot, tipped out before it.
  const peg = -wide / 2 + RACK.end + (left + 0.5) * RACK.place;
  const lead = (x: number) => {
    put(LEAD, new THREE.TorusGeometry(0.075, 0.008, 5, 16).scale(0.62, 1.7, 1).translate(x, high - 0.18, wall + 0.075));
    put(IRON, new THREE.TorusGeometry(0.014, 0.004, 4, 8).translate(x, high - 0.32, wall + 0.075));
  };
  lead(peg);
  if (what === 'boot') boot((material, shape) => put(material, shape.rotateZ(Math.PI / 2 - 0.06).rotateY(0.7).translate(peg + 0.18, 0.07, wall + deep + 0.14)));
  if (what !== 'spear') glove((material, shape) => put(material, shape.scale(1.5, 1.5, 1.5).rotateY(2.3).translate(what === 'boot' ? peg - 0.5 : peg + 0.1, 0, wall + deep + 0.26)));
  if (what === 'glove') lead(peg + (left > pairs / 2 ? -2 : 1) * RACK.place);
  if (what === 'spear') {
    // A boar spear, leaning in the corner of it: a broad blade, and the bar across that a boar does not come past.
    const lean = (shape: THREE.BufferGeometry) => shape.rotateX(-0.13).rotateZ(0.05).translate(wide / 2 - 0.13, 0, wall + 0.3);
    put(ASH, lean(new THREE.CylinderGeometry(0.016, 0.018, 1.55, 8).translate(0, 0.775, 0)));
    put(STEEL, lean(new THREE.ConeGeometry(0.055, 0.32, 4).scale(1, 1, 0.28).translate(0, 1.75, 0)));
    put(STEEL, lean(new THREE.CylinderGeometry(0.022, 0.02, 0.12, 8).translate(0, 1.55, 0)));
    put(STEEL, lean(new THREE.CylinderGeometry(0.009, 0.009, 0.2, 6).rotateZ(Math.PI / 2).translate(0, 1.55, 0)));
  }
  return parts.build('Boot rack');
}
