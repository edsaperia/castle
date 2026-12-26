// What a bath room has: washstands and sinks, tubs, and a folding screen. Each has its back at z = 0.
import * as THREE from 'three';
import { box, Joinery, lathe, surface, type Order } from './furnitureWork';

/** A jug with a lip and a handle. */
function ewer(work: Joinery, x: number, y: number, z: number, stuff: 'china' | 'pewter' | 'copper'): void {
  work.add(stuff, lathe([[0.05, 0], [0.055, 0.012], [0.04, 0.02], [0.085, 0.1], [0.08, 0.16], [0.036, 0.23], [0.052, 0.29], [0.04, 0.285], [0, 0.24]], x, y, z, 12));
  work.add(stuff, new THREE.TorusGeometry(0.06, 0.009, 5, 10, Math.PI * 1.1).rotateZ(-Math.PI * 0.55).translate(x + 0.06, y + 0.19, z));
}

export function washstand({ width, depth, height, design, timber }: Order): Joinery {
  const work = new Joinery();
  if (design === 'Stone sink') {
    // A stone bowl on a pillar, before a slab with a lion's spout.
    const middle = depth * 0.54;
    work.solid('stone', box(width * 0.86, height, 0.07, 0, height / 2, 0.035));
    work.add('stone', lathe([[0.15, 0], [0.15, 0.06], [0.09, 0.1], [0.075, 0.42], [0.11, 0.56], [0.2, 0.68]], 0, 0, middle, 10));
    const [wide, deep] = [width / 2, depth * 0.46 - 0.001];
    /** How far out it goes, as a share, and how high. */
    const rings = [[0.5, 0.64], [0.92, 0.74], [1, 0.84], [0.86, 0.84], [0.7, 0.74], [0, 0.72]] as const;
    for (let k = 1; k < rings.length; k++) {
      const [a, b] = [rings[k - 1], rings[k]];
      work.cloth('stone', surface(18, 1, (u, v) => {
        const angle = u * Math.PI * 2;
        const [r, y] = v ? b : a;
        return [Math.sin(angle) * r * wide, y, middle + Math.cos(angle) * r * deep];
      }), false, [1, 0.3]);
    }
    work.level('water', new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2).scale(0.78 * wide, 1, 0.78 * deep).translate(0, 0.79, middle));
    work.add('gilding', new THREE.SphereGeometry(0.06, 9, 6).scale(1, 1.1, 0.6).translate(0, 1.0, 0.075)).add('gilding', new THREE.CylinderGeometry(0.014, 0.018, 0.1, 8).rotateX(Math.PI / 2 - 0.4).translate(0, 0.98, 0.13));
    return work;
  }
  const top = 0.8;
  work.legs(timber, width - 0.02, depth - 0.02, top - 0.04, depth / 2, 0.05, 0);
  work.solid(timber, box(width - 0.05, 0.03, depth - 0.06, 0, 0.22, depth / 2)).solid(timber, box(width, 0.04, depth, 0, top - 0.02, depth / 2)).solid(timber, box(width - 0.04, 0.09, depth - 0.05, 0, top - 0.085, depth / 2));
  work.solid(timber, box(width, 0.16, 0.025, 0, top + 0.08, 0.0125));
  // A towel over a rail, the basin with water in it, and its ewer.
  work.add('china', lathe([[0.07, 0], [0.075, 0.015], [0.15, 0.07], [0.19, 0.1], [0.175, 0.098], [0.13, 0.055], [0, 0.03]], -width * 0.16, top, depth * 0.52, 16));
  work.level('water', new THREE.CircleGeometry(0.155, 14).rotateX(-Math.PI / 2).translate(-width * 0.16, top + 0.078, depth * 0.52));
  ewer(work, width * 0.29, top, depth * 0.42, 'china');
  work.solid('linen', box(0.24, 0.05, 0.2, -0.1, 0.262, depth / 2)).solid('linen', box(0.24, 0.045, 0.2, -0.09, 0.31, depth / 2));
  work.solid('ivory', box(0.07, 0.022, 0.045, width * 0.1, top + 0.011, depth * 0.78), true);
  return work;
}

export function bath({ width, depth, height, design }: Order): Joinery {
  const work = new Joinery();
  const isCopper = design === 'Copper bath';
  const [z, a, b] = [depth / 2, width / 2, depth / 2];
  const rim = height - 0.03;
  /** Its height at an end: a copper bath rises to be leant against. */
  const lip = (x: number) => (isCopper ? rim - 0.14 * (1 - Math.abs(x) ** 2.5) : rim);
  /** A band round the tub: how far out and how high at its foot and at its top. */
  const band = (from: readonly [number, (x: number) => number], to: readonly [number, (x: number) => number]) => surface(28, 1, (u, v) => {
    const angle = u * Math.PI * 2;
    const [r, high] = v ? to : from;
    return [Math.sin(angle) * r * a, high(Math.sin(angle)), z + Math.cos(angle) * r * b];
  });
  const flat = (y: number) => () => y;
  const wall = isCopper ? 'copper' : 'oak';
  const foot = isCopper ? 0.1 : 0;
  work.cloth(wall, band([isCopper ? 0.8 : 0.9, flat(foot)], [isCopper ? 0.94 : 0.97, lip]), false, [1, 1]);
  work.cloth(wall, band([isCopper ? 0.94 : 0.97, lip], [isCopper ? 1 : 0.97, (x) => lip(x) + (isCopper ? 0.03 : 0)]), false, [1, 0.1]);
  work.cloth(wall, band([isCopper ? 1 : 0.97, (x) => lip(x) + (isCopper ? 0.03 : 0)], [0.9, lip]), false, [1, 0.1]);
  work.cloth(wall, band([0.9, lip], [0.86, flat(0.4)]), false, [1, 0.4]);
  work.level('water', new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2).scale(0.89 * a, 1, 0.89 * b).translate(0, 0.48, z));
  if (isCopper) {
    work.cloth('iron', band([0.7, flat(0)], [0.8, flat(foot + 0.005)]));
    for (const side of [-1, 1]) work.add('gilding', new THREE.TorusGeometry(0.06, 0.009, 5, 12, Math.PI).rotateY(Math.PI / 2).rotateX(Math.PI).translate(side * a * 0.95, 0.5, z));
  } else {
    for (const y of [0.13, 0.56]) work.cloth('iron', band([0.905 + 0.07 * (y / rim) + 0.012, flat(y)], [0.905 + 0.07 * ((y + 0.05) / rim) + 0.012, flat(y + 0.05)]));
    // The staves, by dark lines between them.
    for (let k = 0; k < 28; k++) {
      const angle = ((k + 0.5) / 28) * Math.PI * 2;
      work.cloth('walnut', surface(1, 1, (u, v) => {
        const [r, turn] = [0.904 + 0.068 * v, angle + (u - 0.5) * 0.018];
        return [Math.sin(turn) * r * a, foot + (rim - foot) * v, z + Math.cos(turn) * r * b];
      }), false, [0.1, 1]);
    }
    for (const side of [-1, 1]) work.solid('oak', box(0.05, 0.12, 0.3, side * (a - 0.025), rim - 0.02, z));
  }
  // A linen cloth over the side, to lie on.
  const over = [[1.03, 0.34], [1.03, rim - 0.04], [0.97, rim + 0.018], [0.86, rim - 0.06], [0.84, 0.47]] as const;
  work.cloth('linen', surface(8, 4, (u, v) => {
    const angle = 0.25 + u * 1.0;
    const [r, y] = over[Math.round(v * 4)];
    const drop = lip(Math.sin(angle)) - rim;
    return [Math.sin(angle) * r * a, y + (y > 0.5 ? drop : 0) + (v === 0 ? 0.03 * Math.sin(u * 9) : 0), z + Math.cos(angle) * r * b * 0.985];
  }), true);
  return work;
}

/** Three panels of painted cloth, hinged, standing in a zigzag. */
export function foldingScreen({ width, depth, height, timber }: Order): Joinery {
  const work = new Joinery();
  const wide = (width - 0.0175) / 3;
  const angle = Math.atan2(depth - 0.04, wide);
  const long = Math.hypot(depth - 0.04, wide);
  for (let k = 0; k < 3; k++) {
    const own = new Joinery();
    for (const side of [-1, 1]) own.solid(timber, box(0.035, height, 0.03, side * (long / 2 - 0.02), height / 2, 0));
    for (const y of [0.13, height - 0.03]) own.solid(timber, box(long - 0.05, 0.05, 0.026, 0, y, 0));
    own.picture('screen', new THREE.PlaneGeometry(long - 0.06, height - 0.2).translate(0, height / 2 + 0.05, 0.006)).picture('screen', new THREE.PlaneGeometry(long - 0.06, height - 0.2).rotateY(Math.PI).translate(0, height / 2 + 0.05, -0.006));
    work.take(own, new THREE.Matrix4().makeRotationY(k % 2 ? -angle : angle).setPosition((k - 1) * wide, 0, depth / 2));
  }
  return work;
}
