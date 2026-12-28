// A treadwheel, for somebody to walk in (docs/MACHINES.md): two rims with a floor of boards inside, spokes on one side alone,
// so that one sees in and gets in from the other, and an axle to that side on two trestles, with a drum loose on it. It turns about x.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import { TREADWHEEL_FLOOR, TREADWHEEL_LIP } from '../machines/wheels';
import { metres } from '../scale';
import { box, Parts } from './parts';

/** Metres. `floor` is from its middle to the boards one treads on, `lip` how high those are over the ground at the lowest, and the drum's middle so far along the axle. */
export const TREADWHEEL = { rim: 1.52, floor: TREADWHEEL_FLOOR, wide: 1, lip: TREADWHEEL_LIP, axle: 0.09, drum: { at: 1.15, half: 0.36, radius: 0.27 }, trestles: [0.68, 1.64], boards: 26 } as const;
/** So much chain goes over the pulleys as the bridge comes down, in grid units. */
export const CHAIN_DRAWN = metres(2.6);
/** Its middle over the ground it stands on. */
export const TREADWHEEL_HIGH = metres(TREADWHEEL.floor + TREADWHEEL.lip);

const { rim, floor, wide, axle, drum, trestles, boards } = TREADWHEEL;
const M = metres(1);
const about = (angle: number) => new THREE.Matrix4().makeRotationX(angle);
/** Along x, from one place on it to another. */
const roller = (radius: number, from: number, to: number, sides = 12) => new THREE.CylinderGeometry(radius, radius, to - from, sides).rotateZ(Math.PI / 2).translate((from + to) / 2, 0, 0);
const small = (geometry: THREE.BufferGeometry) => geometry.scale(M, M, M);

export interface Treadwheel { readonly object: THREE.Group; /** How far round it has gone, in radians. */ turn(angle: number): void }

export function treadwheel(library: MaterialLibrary): Treadwheel {
  const [turns, stands] = [new Parts(library), new Parts(library)];
  const wood = (geometry: THREE.BufferGeometry, move?: THREE.Matrix4) => turns.add('Rough timber', small(geometry), move);
  const iron = (geometry: THREE.BufferGeometry, move?: THREE.Matrix4) => turns.add('Wrought iron', small(geometry), move);
  // Each rim is of eight pieces, with an iron strap over every joint.
  for (const x of [-wide / 2, wide / 2]) for (let i = 0; i < 16; i++) {
    const long = 2 * rim * Math.tan(Math.PI / 16);
    wood(box(0.09, 0.17, long, x, rim - 0.06, 0), about((i * Math.PI) / 8));
    if (i % 2) iron(box(0.105, 0.185, 0.07, x, rim - 0.06, 0), about(((i + 0.5) * Math.PI) / 8));
  }
  // The floor inside, with a cleat on every second board for the feet.
  for (let i = 0; i < boards; i++) {
    const turn = about((i * 2 * Math.PI) / boards);
    wood(box(wide - 0.06, 0.035, (2 * Math.PI * floor) / boards - 0.018, 0, floor + 0.018, 0), turn);
    if (i % 2) wood(box(wide - 0.12, 0.03, 0.045, 0, floor - 0.015, 0), turn);
  }
  // Four beams right across, clasped about the axle, on the side of the drum alone.
  const spokes = wide / 2 + 0.02;
  for (let i = 0; i < 4; i++) wood(box(0.085, 2 * rim - 0.2, 0.13, spokes + (i % 2 ? 0.03 : -0.03), 0, 0), about((i * Math.PI) / 4));
  iron(roller(0.2, spokes - 0.11, spokes + 0.12, 16));
  iron(new THREE.SphereGeometry(0.11, 12, 6).scale(0.6, 1, 1).translate(spokes - 0.12, 0, 0));
  wood(roller(axle, spokes, trestles[1] + 0.16));
  for (const x of trestles) iron(roller(axle + 0.012, x - 0.07, x + 0.07));
  // A ratchet beside it, for the catch.
  for (let i = 0; i < 12; i++) iron(box(0.05, 0.09, 0.07, trestles[1] - 0.16, 0.2, 0), about((i * Math.PI) / 6));
  iron(roller(0.19, trestles[1] - 0.185, trestles[1] - 0.135, 16));

  const foot = -(floor + TREADWHEEL.lip);
  for (const x of trestles) {
    for (const side of [-1, 1]) {
      const [top, low] = [new THREE.Vector3(x, 0.06, side * 0.1), new THREE.Vector3(x, foot, side * 0.62)];
      const way = top.clone().sub(low);
      const lean = about(Math.atan2(way.z, way.y));
      const middle = top.clone().add(low).multiplyScalar(0.5 * M);
      stands.add('Rough timber', small(box(0.12, way.length(), 0.13)), lean.premultiply(new THREE.Matrix4().makeTranslation(middle.x, middle.y, middle.z)));
    }
    stands.add('Rough timber', small(box(0.1, 0.11, 0.86, x, foot * 0.55, 0)));
    stands.add('Rough timber', small(box(0.17, 0.13, 0.34, x, -axle - 0.075, 0)));
    stands.add('Wrought iron', small(box(0.1, 0.03, 0.3, x, axle + 0.03, 0)));
    stands.add('Rough timber', small(box(0.18, 0.1, 1.6, x, foot + 0.05, 0)));
  }
  // The two sills are tied, and the wheel's open side runs on two rollers.
  for (const z of [-0.74, 0.74]) stands.add('Rough timber', small(box(trestles[1] + wide / 2 + 0.2, 0.1, 0.12, (trestles[1] - wide / 2) / 2, foot + 0.05, z)));
  for (const z of [-0.74, 0.74]) {
    const under = Math.sqrt(rim ** 2 - z ** 2);
    stands.add('Rough timber', small(box(0.12, -under - 0.12 - foot, 0.14, -wide / 2, (foot - under - 0.12) / 2, z * 1.12)));
    stands.add('Wrought iron', small(roller(0.09, -wide / 2 - 0.09, -wide / 2 + 0.09).translate(0, -under - 0.13, z * 1.08)));
  }

  const object = new THREE.Group();
  object.name = 'Treadwheel';
  const wheel = turns.build('Wheel');
  object.add(wheel, stands.build('Trestles'));
  return { object, turn: (angle) => { wheel.rotation.x = angle; } };
}

/** The drum that is loose on its axle, about its own middle, with the chain's turns round it between two flanges. It turns about x. */
export function chainDrum(library: MaterialLibrary): Treadwheel {
  const turns = new Parts(library);
  const { half, radius } = drum;
  turns.add('Rough timber', small(roller(radius, -half, half, 18)));
  for (const side of [-1, 1]) turns.add('Rough timber', small(roller(radius + 0.11, side * half - 0.03, side * half + 0.03, 18)));
  for (let i = 0; i < 7; i++) turns.add('Wrought iron', small(new THREE.TorusGeometry(radius + 0.03, 0.03, 4, 18).rotateY(Math.PI / 2).translate((i - 3) * 0.075, 0, 0)));
  // A cross on its face, by which one sees it turn.
  for (const turn of [0, Math.PI / 2]) turns.add('Wrought iron', small(box(0.02, radius * 2, 0.05, -half - 0.035, 0, 0)), about(turn));
  const object = new THREE.Group();
  const own = turns.build('Drum');
  object.add(own);
  return { object, turn: (angle) => { own.rotation.x = angle; } };
}

/** An iron pulley in a bracket on a wall behind it, at -z: it turns about x. */
export function pulley(library: MaterialLibrary, radius: number): Treadwheel {
  const [turns, stands] = [new Parts(library), new Parts(library)];
  const r = radius / M;
  for (const side of [-1, 1]) turns.add('Wrought iron', small(roller(r, side * 0.05 - 0.012, side * 0.05 + 0.012, 16)));
  turns.add('Rough timber', small(roller(r * 0.8, -0.045, 0.045, 14)));
  for (let i = 0; i < 4; i++) for (const side of [-1, 1]) turns.add('Wrought iron', small(box(0.014, r * 1.7, 0.03, side * 0.066, 0, 0)), about((i * Math.PI) / 4));
  for (const side of [-1, 1]) stands.add('Wrought iron', small(box(0.025, 0.06, r + 0.2, side * 0.1, 0, -(r + 0.2) / 2 + 0.05)));
  stands.add('Wrought iron', small(roller(0.022, -0.13, 0.13, 8))).add('Wrought iron', small(box(0.3, 0.34, 0.03, 0, 0, -r - 0.15)));
  const object = new THREE.Group();
  object.name = 'Pulley';
  const wheel = turns.build('Sheave');
  object.add(wheel, stands.build('Bracket'));
  return { object, turn: (angle) => { wheel.rotation.x = angle; } };
}
