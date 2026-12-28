// What people lose down the cracks of a castle, as a mouse comes upon it inside the walls: a spoon as long as she is, a
// button like a cartwheel. In metres, larger than life by a half, each standing at (0, 0, 0) with its best side to +z.
import * as THREE from 'three';
import { joined, tinted } from './machineParts';

const [SILVER, BRONZE, BONE, WAX, WICK, SILK, CHEESE, HOLE, FLAME, PIP] = [0xd9dde2, 0xc98a3c, 0xeadfc4, 0xf4e6bd, 0x2b211a, 0xe9eef2, 0xf6c445, 0xc98d1f, 0xffb52e, 0x231a16];

const stick = (from: readonly [number, number, number], to: readonly [number, number, number], thick: number, sides = 6) => {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const way = b.clone().sub(a);
  return new THREE.CylinderGeometry(thick, thick, way.length(), sides).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate(...a.add(b).multiplyScalar(0.5).toArray());
};

/** A die, with these pips before it and on top. */
const die = (front: readonly (readonly [number, number])[], top: readonly (readonly [number, number])[]) => [
  tinted(new THREE.BoxGeometry(0.11, 0.11, 0.11).translate(0, 0.055, 0), BONE),
  ...front.map(([x, y]) => tinted(new THREE.CircleGeometry(0.0125, 10).translate(x * 0.03, 0.055 + y * 0.03, 0.0555), PIP)),
  ...top.map(([x, y]) => tinted(new THREE.CircleGeometry(0.0125, 10).rotateX(-Math.PI / 2).translate(x * 0.03, 0.1105, y * 0.03), PIP)),
];

const MAKES = {
  // Leaning on the wall, bowl upwards.
  spoon: () => [
    tinted(new THREE.SphereGeometry(0.055, 14, 10).scale(1, 1.45, 0.32).translate(0, 0.27, -0.055), SILVER),
    tinted(new THREE.SphereGeometry(0.042, 12, 8).scale(1, 1.4, 0.2).translate(0, 0.272, -0.04), 0x8b9198),
    tinted(stick([0, 0, 0.03], [0, 0.2, -0.045], 0.011), SILVER),
    tinted(new THREE.SphereGeometry(0.02, 8, 6).translate(0, 0.012, 0.03), SILVER),
  ],
  // On its edge, with its four holes.
  button: () => [
    tinted(new THREE.CylinderGeometry(0.105, 0.105, 0.028, 22).rotateX(Math.PI / 2).translate(0, 0.105, 0), 0x3f7fb0),
    tinted(new THREE.TorusGeometry(0.095, 0.014, 6, 22).translate(0, 0.105, 0.012), 0x5fa3d4),
    ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, y]) => tinted(new THREE.CircleGeometry(0.014, 10).translate(x * 0.028, 0.105 + y * 0.028, 0.0155), 0x10202c)),
  ],
  // Lit, or it might be a bucket.
  candle: () => [
    tinted(new THREE.CylinderGeometry(0.034, 0.038, 0.19, 12).translate(0, 0.105, 0), WAX),
    tinted(new THREE.CylinderGeometry(0.075, 0.085, 0.014, 16).translate(0, 0.007, 0), BRONZE),
    tinted(stick([0.02, 0.19, 0.03], [0.03, 0.09, 0.036], 0.009), WAX),
    tinted(stick([0, 0.2, 0], [0.004, 0.222, 0], 0.004), WICK),
    tinted(new THREE.SphereGeometry(0.017, 10, 8).scale(1, 1.9, 1).translate(0.003, 0.25, 0), FLAME),
    tinted(new THREE.SphereGeometry(0.009, 8, 6).scale(1, 1.7, 1).translate(0.003, 0.242, 0.011), 0xfff6c8),
  ],
  // Across a corner, from the floor to over her head.
  web: () => {
    const middle = [0, 0.2, -0.02] as const;
    const spokes = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return [Math.cos(a) * 0.17, 0.2 + Math.sin(a) * 0.19, -0.02] as const; });
    const at = (i: number, share: number) => middle.map((from, k) => from + (spokes[i % 9][k] - from) * share) as unknown as readonly [number, number, number];
    return [
      ...spokes.map((end) => tinted(stick(middle, end, 0.0022, 3), SILK)),
      ...[0.28, 0.5, 0.72, 0.92].flatMap((share) => spokes.map((_, i) => tinted(stick(at(i, share), at(i + 1, share * 0.98), 0.0018, 3), SILK))),
      tinted(new THREE.SphereGeometry(0.014, 8, 6).translate(0.05, 0.25, -0.01), PIP),
    ];
  },
  cheese: () => {
    const wedge = new THREE.Shape([new THREE.Vector2(-0.12, 0), new THREE.Vector2(0.11, 0), new THREE.Vector2(0.11, 0.13)]);
    return [
      tinted(new THREE.ExtrudeGeometry(wedge, { depth: 0.1, bevelEnabled: false }).translate(0, 0, -0.05), CHEESE),
      ...[[0.06, 0.05, 0.02], [0, 0.028, 0.013], [0.085, 0.095, 0.011]].map(([x, y, r]) => tinted(new THREE.CircleGeometry(r, 12).translate(x, y, 0.0505), HOLE)),
    ];
  },
  // Its bow up, leaning.
  key: () => [
    tinted(new THREE.TorusGeometry(0.05, 0.013, 7, 18).translate(0, 0.27, -0.05), BRONZE),
    tinted(stick([0, 0, 0.03], [0, 0.22, -0.04], 0.012), BRONZE),
    ...[0.03, 0.07].map((y) => tinted(new THREE.BoxGeometry(0.05, 0.018, 0.014).translate(0.03, y, 0.03 - y * 0.32), BRONZE)),
  ],
  dice: () => [
    ...die([[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]], [[-1, 1], [0, 0], [1, -1]]).map((one) => one.translate(-0.05, 0, 0)),
    ...die([[-1, 1], [1, -1]], [[0, 0]]).map((one) => one.rotateY(-0.5).translate(0.085, 0, -0.03)),
  ],
} as const;
export type LostThing = keyof typeof MAKES;

/** Dog's muzzle, in at a crack towards +z, in metres, as large as a mouse would tell it: mostly nose. */
export const dogsNose = (): THREE.BufferGeometry => joined([
  tinted(new THREE.CylinderGeometry(0.085, 0.11, 0.2, 12).rotateX(Math.PI / 2).translate(0, 0, -0.02), 0x5a3219),
  tinted(new THREE.SphereGeometry(0.095, 14, 10).scale(1, 0.85, 0.95).translate(0, -0.012, 0.085), 0xd9a06a),
  // The nose itself, with a light on it and two nostrils.
  tinted(new THREE.SphereGeometry(0.066, 14, 10).scale(1.15, 0.9, 0.95).translate(0, 0.045, 0.145), 0x15110f),
  ...[-1, 1].map((side) => tinted(new THREE.SphereGeometry(0.014, 8, 6).scale(1, 0.8, 0.5).translate(side * 0.03, 0.035, 0.203), 0x4a3030)),
  tinted(new THREE.SphereGeometry(0.014, 8, 6).translate(-0.028, 0.092, 0.168), 0xffffff),
  // Whiskers.
  ...[-1, 1].flatMap((side) => [-0.03, 0, 0.03].map((up) => tinted(stick([side * 0.07, -0.02 + up * 0.5, 0.1], [side * 0.17, -0.02 + up * 1.8, 0.13], 0.0022, 3), 0xe8dccb))),
]);

/** Its shape, its colours in its corners. */
export function lostThing(kind: LostThing): THREE.BufferGeometry {
  return joined([...MAKES[kind]()]);
}
