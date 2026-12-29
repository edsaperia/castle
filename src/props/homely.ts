// What a poor, tidy, crowded house has (#213, docs/FURNISHINGS.md, *A house's means*): straw beds, benches, a table laid
// with wooden bowls, a spinning wheel, its one book on a chain, milk churns and crocks; and on its walls brooms and pails,
// onions and herbs, cloaks on pegs, and a child's drawings in charcoal. Few faces and large shapes, in metres, with their
// backs at z = 0, as all the furniture is.
import * as THREE from 'three';
import { hash01 } from '../materials/noise';
import { ball, box, Joinery, lathe, surface, type Order } from './furnitureWork';

/** A mattress of straw on the floor in a low kerb of boards, straw showing at its edge, a patched quilt and one pillow. */
export function strawBed({ width, depth, height }: Order): Joinery {
  const work = new Joinery();
  for (const side of [-1, 1]) work.solid('pine', box(0.04, 0.2, depth, side * (width / 2 - 0.02), 0.1, depth / 2));
  work.solid('pine', box(width - 0.08, height, 0.04, 0, height / 2, 0.02)).solid('pine', box(width - 0.08, 0.24, 0.04, 0, 0.12, depth - 0.02));
  // The straw stands a little over the boards all round.
  work.cloth('straw', surface(16, 1, (u, v) => {
    const along = u * 4;
    const [side, k] = [Math.floor(Math.min(3.999, along)), Math.min(1, along - Math.floor(Math.min(3.999, along)))];
    const [w, d] = [width / 2 - 0.05, depth - 0.09];
    const [x, z] = [[-w + 2 * w * k, 0.045 + d], [w, 0.045 + d * (1 - k)], [w - 2 * w * k, 0.045], [-w, 0.045 + d * k]][side];
    return [x * (v ? 0.9 : 1), v ? 0.31 : 0.2 + 0.03 * hash01(Math.round(u * 16), 5), 0.045 + d / 2 + (z - 0.045 - d / 2) * (v ? 0.94 : 1)];
  }), true, [1, 0.2]);
  work.bedding('blue', width - 0.12, 0.06, depth - 0.07, 0.2, 0.32, 0.06);
  return work.pillow(0, 0.4, 0.27, width * 0.6, 0.32, 'sacking', 0.25);
}

/** A plank on two boards, and on it a folded blanket, or a basket of mending. */
export function bench({ width, depth, height, design }: Order): Joinery {
  const work = new Joinery();
  const seat = 0.45;
  work.solid('pine', box(width, 0.045, depth - 0.04, 0, seat - 0.0225, depth / 2));
  for (const side of [-1, 1]) work.solid('pine', box(0.045, seat - 0.045, depth - 0.1, side * (width / 2 - 0.17), (seat - 0.045) / 2, depth / 2));
  work.solid('pine', box(width - 0.38, 0.07, 0.03, 0, 0.2, depth / 2));
  if (design === 'With a basket') {
    const [x, z] = [width * 0.24, depth / 2];
    work.add('straw', lathe([[0.1, 0], [0.145, 0.12], [0.15, 0.13], [0.135, 0.12], [0, 0.09]], x, seat, z, 9));
    work.add('rope', new THREE.TorusGeometry(0.13, 0.009, 4, 9, Math.PI).translate(x, seat + 0.13, z));
    for (const [dx, dz, up] of [[-0.05, 0.02, 0.14], [0.05, 0.03, 0.135], [0, -0.05, 0.15]]) work.add('wool', ball(0.05, x + dx, seat + up, z + dz, 6));
  } else {
    work.solid('homespun', box(0.36, 0.1, depth - 0.1, -width * 0.24, seat + 0.05, depth / 2)).solid('patched quilt', box(0.34, 0.05, depth - 0.12, -width * 0.235, seat + 0.125, depth / 2));
  }
  // As high as it says: a rail for the back, of one board.
  for (const side of [-1, 1]) work.solid('pine', box(0.04, height - seat, 0.035, side * (width / 2 - 0.17), (height + seat) / 2, 0.02));
  return work.solid('pine', box(width - 0.2, 0.09, 0.025, 0, height - 0.045, 0.0325));
}

/** A round-seated stool on three legs. */
function stool(work: Joinery, x: number, z: number, high = 0.42): void {
  work.add('pine', lathe([[0, high - 0.05], [0.16, high - 0.05], [0.17, high], [0, high]], x, 0, z, 9));
  for (let k = 0; k < 3; k++) work.solid('pine', box(0.035, high - 0.04, 0.035).rotateX(0.16).translate(0, (high - 0.04) / 2, -0.11).rotateY((k / 3) * Math.PI * 2 + 0.4).translate(x, 0, z));
}
const BOWL = [[0.035, 0], [0.04, 0.012], [0.085, 0.05], [0.09, 0.062], [0.08, 0.06], [0, 0.022]] as const;
const CUP = [[0.032, 0], [0.036, 0.05], [0.032, 0.08], [0.026, 0.078], [0, 0.06]] as const;

/** A small table with a stool at either end: two bowls, two spoons and two cups on it, or lines scratched for a game, with beans and pebbles for men; and a tallow candle. */
export function plainTable({ width, depth, design }: Order): Joinery {
  const work = new Joinery();
  const [top, z, long] = [0.72, depth / 2, width - 0.78];
  for (const share of [1 / 6, 0.5, 5 / 6]) work.solid('pine', box(long, 0.04, depth / 3 - 0.006, 0, top - 0.02, depth * share));
  for (const side of [-1, 1]) {
    // Two boards on a foot, and a peg through them.
    work.solid('pine', box(0.05, top - 0.04, 0.3, side * (long / 2 - 0.13), (top - 0.04) / 2, z)).solid('pine', box(0.07, 0.05, depth - 0.16, side * (long / 2 - 0.13), 0.025, z));
    stool(work, side * (width / 2 - 0.17), z);
  }
  work.solid('pine', box(long - 0.2, 0.07, 0.03, 0, 0.3, z));
  if (design === 'Scratched for a game') {
    for (const half of [0.09, 0.17, 0.25]) for (const side of [-1, 1]) {
      work.solid('soot', box(half * 2, 0.003, 0.008, 0, top + 0.001, z + side * half)).solid('soot', box(0.008, 0.003, half * 2, side * half, top + 0.001, z));
    }
    for (let k = 0; k < 9; k++) {
      const [ring, at] = [0.09 + 0.08 * (k % 3), Math.floor(hash01(k, 8) * 8)];
      const [x, d] = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]][at].map((one) => one * ring);
      work.add(k % 2 ? 'stone' : 'bark', new THREE.SphereGeometry(0.02, 6, 4).scale(1, 0.6, 1).translate(x, top + 0.012, z + d), true);
    }
  } else {
    for (const side of [-1, 1]) {
      const x = side * (long / 2 - 0.17);
      work.add('turned wood', lathe(BOWL, x, top, z + side * 0.03, 9));
      work.solid('ivory', box(0.02, 0.008, 0.15, x + side * 0.02, top + 0.006, z - 0.16)).add('ivory', new THREE.SphereGeometry(0.024, 6, 4).scale(0.8, 0.4, 1.2).translate(x + side * 0.02, top + 0.012, z - 0.25), true);
      work.add('clay', lathe(CUP, x - side * 0.17, top, z - 0.12, 8));
    }
    work.add('bread', new THREE.SphereGeometry(0.5, 8, 5).scale(0.15, 0.1, 0.12).translate(0.02, top + 0.04, z - 0.2));
  }
  // Tallow, in a clay dish.
  work.add('clay', lathe([[0.03, 0], [0.055, 0.02], [0.05, 0.022], [0, 0.012]], 0, top, z + 0.2, 8));
  work.add('wax', lathe([[0.017, 0], [0.015, 0.11], [0, 0.112]], 0, top + 0.012, z + 0.2, 6));
  work.flames.push({ at: new THREE.Vector3(0, top + 0.13, z + 0.2), high: 0.05 });
  return work;
}

/** The wheel on its slanting bench, the wool on its stick, a stool, and a basket of yarn. */
export function spinningWheel({ width, depth, height }: Order): Joinery {
  const work = new Joinery();
  const [z, r] = [0.105, 0.31];
  const hub = height - r - 0.02;
  const x = -width / 2 + r + 0.02;
  work.add('pine', new THREE.TorusGeometry(r, 0.022, 5, 18).translate(x, hub, z));
  for (let k = 0; k < 4; k++) work.solid('pine', box(0.018, r * 2 - 0.03, 0.018).rotateZ((k * Math.PI) / 4).translate(x, hub, z));
  work.add('pine', new THREE.CylinderGeometry(0.035, 0.035, 0.14, 8).rotateX(Math.PI / 2).translate(x, hub, z));
  for (const side of [-1, 1]) work.solid('pine', box(0.035, hub - 0.42, 0.035, x, (hub + 0.42) / 2, z + side * 0.085));
  // The bench under it, on three splayed legs.
  work.solid('pine', box(0.8, 0.05, 0.17).rotateZ(-0.12).translate(x + 0.24, 0.42, z));
  for (const [dx, dz] of [[-0.06, -0.07], [-0.06, 0.07], [0.55, 0]]) work.solid('pine', box(0.035, 0.42, 0.035, x + dx, 0.21, z + dz));
  // Its wool, on a stick at the low end, and the thread to the wheel.
  work.solid('pine', box(0.02, 0.55, 0.02, x + 0.56, 0.64, z)).add('wool', lathe([[0.02, 0], [0.075, 0.08], [0.06, 0.2], [0, 0.28]], x + 0.56, 0.72, z, 8));
  work.solid('wool', box(0.5, 0.006, 0.006, x + 0.3, 0.8, z));
  stool(work, width / 2 - 0.17, depth - 0.175, 0.38);
  work.add('straw', lathe([[0.09, 0], [0.13, 0.12], [0.12, 0.12], [0, 0.08]], x + 0.44, 0, depth - 0.14, 8));
  for (const [dx, dz] of [[-0.04, 0.02], [0.05, 0], [0, -0.05]]) work.add('wool', ball(0.05, x + 0.44 + dx, 0.13, depth - 0.14 + dz, 6));
  return work;
}

/** The one book of a poor house, open on a slope against the wall, and the chain that it is on; with a candle to read it by. */
export function chainedBook({ width, depth, height }: Order): Joinery {
  const work = new Joinery();
  const lean = 0.5;
  const at = (up: number, out: number) => new THREE.Matrix4().makeRotationX(lean).setPosition(0, 0.92 + up, depth / 2 + out);
  work.solid('pine', box(width - 0.3, 0.9, 0.05, 0, 0.45, depth / 2)).solid('pine', box(width - 0.2, 0.06, depth, 0, 0.03, depth / 2));
  work.solid('pine', box(width - 0.08, 0.035, depth - 0.12).applyMatrix4(at(0.04, 0)));
  work.solid('pine', box(width - 0.08, 0.05, 0.025, 0, 0.03, depth / 2 - 0.08).applyMatrix4(at(0.04, 0)));
  const own = new Joinery();
  for (const side of [-1, 1]) {
    own.solid('leather', box(0.2, 0.012, 0.29, side * 0.1, 0.03, -0.01));
    own.solid('ivory', box(0.185, 0.03, 0.27, side * 0.096, 0.05, -0.01));
    own.level('page', new THREE.PlaneGeometry(0.18, 0.26).rotateX(-Math.PI / 2).translate(side * 0.096, 0.067, -0.01));
  }
  work.take(own, at(0.04, 0));
  // From its cover, over the edge and up to a ring in the wall.
  const links = [[-0.2, 0.93, depth / 2 + 0.05], [-width / 2 + 0.05, 0.72, depth / 2], [-width / 2 + 0.035, 0.78, 0.16], [-width / 2 + 0.035, 1.12, 0.03]] as const;
  for (let k = 1; k < links.length; k++) {
    const [a, b] = [new THREE.Vector3(...links[k - 1]), new THREE.Vector3(...links[k])];
    const count = Math.max(2, Math.round(a.distanceTo(b) / 0.055));
    const lie = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    for (let n = 0; n < count; n++) {
      const middle = a.clone().lerp(b, (n + 0.5) / count);
      work.add('iron', new THREE.TorusGeometry(0.02, 0.005, 3, 6).scale(0.7, 1.3, 1).rotateY(n % 2 ? Math.PI / 2 : 0).applyQuaternion(lie).translate(middle.x, middle.y, middle.z));
    }
  }
  work.solid('iron', box(0.06, 0.06, 0.02, -width / 2 + 0.035, 1.13, 0.01));
  // A shelf on the wall over it, for its light.
  work.solid('pine', box(0.26, 0.025, 0.13, width / 2 - 0.14, height - 0.13, 0.065));
  work.add('wax', lathe([[0.018, 0], [0.016, 0.11], [0, 0.112]], width / 2 - 0.14, height - 0.1175, 0.07, 6));
  work.flames.push({ at: new THREE.Vector3(width / 2 - 0.14, height, 0.07), high: 0.05 });
  return work;
}

/** A tall wooden churn with iron hoops, its lid and the staff that goes up and down in it. */
function churn(work: Joinery, x: number, z: number, high: number, wide: number, staff: number): void {
  work.cloth('pine', lathe([[wide, 0], [wide * 0.74, high]], x, 0, z, 10), false, [1, 0.6]);
  for (const share of [0.08, 0.5, 0.92]) { const r = wide * (1 - 0.26 * share) + 0.006; work.cloth('iron', lathe([[r, high * share - 0.016], [r - 0.004, high * share + 0.016]], x, 0, z, 10)); }
  work.add('pine', lathe([[wide * 0.8, high], [wide * 0.78, high + 0.03], [0, high + 0.03]], x, 0, z, 10));
  if (staff > 0) work.add('pine', new THREE.CylinderGeometry(0.014, 0.014, staff, 5).translate(x, high + 0.03 + staff / 2, z));
}
/** A stoneware crock with a cloth tied over it. */
function crock(work: Joinery, x: number, z: number, high: number, wide: number): void {
  work.add('clay', lathe([[wide * 0.72, 0], [wide, high * 0.35], [wide, high * 0.72], [wide * 0.72, high * 0.94], [wide * 0.8, high]], x, 0, z, 10));
  work.add('homespun', lathe([[wide * 0.92, high * 0.86], [wide * 0.8, high + 0.012], [0, high + 0.03]], x, 0, z, 9));
}
/** Milk churns in a row with a pail before them, or crocks of what is put up for the winter with one churn. */
export function churns({ width, depth, height, design }: Order): Joinery {
  const work = new Joinery();
  const count = width > 1 ? 3 : 2;
  for (let k = 0; k < count; k++) {
    const x = (k / (count - 1) - 0.5) * (width - 0.36);
    const isChurn = design === 'Milk' ? k !== 1 || count === 2 : k === 0;
    if (isChurn) churn(work, x, k ? depth - 0.19 : 0.18, 0.62 + 0.06 * (k % 2), 0.17, k === 0 ? height - 0.65 : 0);
    else if (design === 'Milk') {
      work.cloth('pine', lathe([[0.12, 0], [0.16, 0.26]], x, 0, 0.35, 10), true, [1, 0.3]);
      work.cloth('iron', lathe([[0.152, 0.17], [0.157, 0.2]], x, 0, 0.35, 10)).level('linen', new THREE.CircleGeometry(0.145, 10).rotateX(-Math.PI / 2).translate(x, 0.2, 0.35));
      work.add('iron', new THREE.TorusGeometry(0.155, 0.006, 3, 10, Math.PI).rotateX(-0.9).translate(x, 0.26, 0.35));
    } else {
      crock(work, x, 0.19, 0.46 - 0.06 * (k % 2), 0.17);
      crock(work, x - 0.02, depth - 0.095, 0.2, 0.09);
    }
  }
  return work;
}

/** A bar on the wall with pegs in it, its middle so high. */
function pegBar(work: Joinery, width: number, y: number, pegs: number): number[] {
  work.solid('pine', box(width, 0.08, 0.025, 0, y, 0.0125));
  return Array.from({ length: pegs }, (_, k) => {
    const x = ((k + 0.5) / pegs - 0.5) * width;
    work.solid('pine', box(0.022, 0.022, 0.09, x, y + 0.005, 0.065));
    return x;
  });
}

/** Brooms hung up by their heads out of the damp, a mop, and a pail. */
export function broomRail({ width, height }: Order): Joinery {
  const work = new Joinery();
  const y = height - 0.04;
  const pegs = pegBar(work, width, y, width > 1 ? 4 : 2);
  for (const [k, x] of pegs.entries()) {
    if (k === pegs.length - 1) {
      const top = y - 0.24;
      work.cloth('pine', lathe([[0.09, top - 0.24], [0.12, top]], x, 0, 0.115, 9), true, [1, 0.3]);
      for (const up of [0.2, 0.75]) { const r = 0.09 + 0.03 * up; work.cloth('iron', lathe([[r + 0.004, top - 0.24 + 0.24 * up - 0.012], [r + 0.006, top - 0.24 + 0.24 * up + 0.012]], x, 0, 0.115, 9)); }
      work.add('iron', new THREE.TorusGeometry(0.118, 0.006, 3, 9, Math.PI).scale(1, 1.9, 1).translate(x, top, 0.1));
      continue;
    }
    const [stick, z] = [1.2 - 0.14 * (k % 2), 0.085];
    const lean = 0.03 * (k % 2 ? 1 : -1);
    const own = new Joinery();
    own.add('pine', new THREE.CylinderGeometry(0.013, 0.015, stick, 5).translate(0, -stick / 2, 0));
    // A besom of twigs, or a mop of old wool.
    const foot = -stick + 0.02;
    if (k === 1) own.add('wool', lathe([[0.02, 0], [0.07, -0.08], [0.085, -0.24], [0, -0.26]], 0, foot, 0, 8));
    else own.cloth('straw', lathe([[0.1, -0.3], [0.075, -0.12], [0.028, 0.04], [0, 0.05]], 0, foot, 0, 8), false, [1, 0.5]).cloth('rope', lathe([[0.062, -0.085], [0.052, -0.05]], 0, foot, 0, 8));
    work.take(own, new THREE.Matrix4().makeScale(1, 1, 0.8).premultiply(new THREE.Matrix4().makeRotationZ(lean)).setPosition(x, y + 0.02, z));
  }
  return work;
}

/** Strings of onions and bunches of herbs drying on a pole. */
export function herbRail({ width, height }: Order): Joinery {
  const work = new Joinery();
  const y = height - 0.026;
  work.add('pine', new THREE.CylinderGeometry(0.016, 0.016, width, 6).rotateZ(Math.PI / 2).translate(0, y, 0.11));
  for (const side of [-1, 1]) work.solid('pine', box(0.03, 0.05, 0.12, side * (width / 2 - 0.06), y, 0.06));
  const count = Math.round(width / 0.2);
  for (let k = 0; k < count; k++) {
    const x = ((k + 0.5) / count - 0.5) * (width - 0.12);
    if (k % 3 === 1) {
      // A rope of onions, two and two, the largest below.
      const rows = 5;
      work.solid('rope', box(0.012, rows * 0.115, 0.012, x, y - rows * 0.0575, 0.11));
      for (let r = 0; r < rows; r++) for (const side of [-1, 1]) work.add('onion', new THREE.SphereGeometry(0.036 + 0.004 * r, 6, 4).translate(x + side * 0.034, y - 0.13 - r * 0.115 + side * 0.02, 0.115 + side * 0.01));
      continue;
    }
    const long = 0.3 + 0.16 * hash01(k, 4);
    work.add(k % 3 ? 'straw' : 'herbs', lathe([[0, -long], [0.075, -long * 0.8], [0.06, -long * 0.45], [0.014, -0.06], [0.02, 0.02]], x, y, 0.11, 7).scale(1, 1, 1));
  }
  return work;
}

/** Undyed cloaks and shawls on their pegs, a straw hat, and a bag. */
export function cloakPegs({ width, height }: Order): Joinery {
  const work = new Joinery();
  const y = height - 0.15;
  const pegs = pegBar(work, width, y, width > 1 ? 4 : 3).map((x) => x * (1 - 0.1 / width));
  for (const [k, x] of pegs.entries()) {
    if (k === 1) {
      work.add('straw', lathe([[0.17, 0], [0.165, 0.012], [0.08, 0.02], [0.07, 0.09], [0, 0.1]], 0, 0, 0, 10).rotateX(Math.PI / 2 - 0.12).translate(x, y - 0.02, 0.05));
      continue;
    }
    const isBag = k === 2;
    const [long, wide] = isBag ? [0.46, 0.13] : [1.02 - 0.14 * (k % 2), 0.17];
    // From a point at the peg out to its shoulders, and down in three folds.
    work.cloth(isBag ? 'sacking' : k % 2 ? 'patched quilt' : 'homespun', surface(6, 3, (u, v) => {
      const down = 1 - v;
      const half = wide * Math.min(1, 0.22 + down * (isBag ? 3 : 2.3)) * (1 + 0.1 * down);
      const out = Math.sin(u * Math.PI);
      return [x + (u - 0.5) * 2 * half, y - 0.02 - down * long - 0.02 * Math.cos(u * 9) * down, 0.012 + out * (0.1 + 0.03 * Math.cos(u * Math.PI * 6) * down)];
    }), false, [0.8, 0.8]);
  }
  return work;
}

/** A child's drawings in charcoal on scraps of board, not quite straight, with a nail in each. */
export function drawings({ width, height, design }: Order): Joinery {
  const work = new Joinery();
  const first = design === 'The house' ? 0 : 1;
  const all = width > 0.7 ? [[-width / 2 + 0.275, height - 0.276, 0.52, 0.03], [width / 2 - 0.24, height - 0.36, 0.44, -0.05]] : [[0, height - 0.276, 0.52, 0.03]];
  for (const [k, [x, y, size, turn]] of all.entries()) {
    const stuff = (k + first) % 2 ? 'drawing of the family' : 'drawing of the house';
    const own = new Joinery();
    own.solid('pine', box(size, size, 0.014, 0, 0, 0.008)).picture(stuff, new THREE.PlaneGeometry(size - 0.01, size - 0.01).translate(0, 0, 0.0165));
    own.solid('iron', box(0.016, 0.016, 0.02, 0, size / 2 - 0.03, 0.02));
    work.take(own, new THREE.Matrix4().makeRotationZ(turn).setPosition(x, y, 0));
  }
  return work;
}

/** What our mouse has over her bed: a shelf of locks that she has opened, with their keys never needed, her picks on two nails under it, and a candle. */
export function lockShelf({ width, depth, height }: Order): Joinery {
  const work = new Joinery();
  const top = height - 0.165;
  work.solid('pine', box(width, 0.03, depth, 0, top - 0.015, depth / 2));
  for (const side of [-1, 1]) work.solid('pine', box(0.03, 0.16, depth - 0.05, side * (width / 2 - 0.09), top - 0.11, (depth - 0.05) / 2));
  const locks = width > 0.7 ? 3 : 2;
  for (let k = 0; k < locks; k++) {
    const [size, x, z] = [0.12 - 0.022 * k, -width / 2 + 0.13 + k * 0.17, depth * (k % 2 ? 0.62 : 0.5)];
    // A padlock with its bow swung open.
    work.solid(k === 1 ? 'gilding' : 'iron', box(size, size * 0.9, 0.05, x, top + size * 0.45, z)).solid('soot', box(size * 0.16, size * 0.34, 0.004, x, top + size * 0.4, z + 0.026));
    work.add('iron', new THREE.TorusGeometry(size * 0.33, size * 0.085, 4, 9, Math.PI).rotateY(0.9).translate(x - size * 0.12, top + size * 0.98, z));
  }
  const x = width / 2 - 0.1;
  work.add('clay', lathe([[0.03, 0], [0.055, 0.02], [0.05, 0.022], [0, 0.012]], x, top, depth / 2, 8));
  work.add('wax', lathe([[0.017, 0], [0.015, 0.13], [0, 0.132]], x, top + 0.012, depth / 2, 6));
  work.flames.push({ at: new THREE.Vector3(x, top + 0.15, depth / 2), high: 0.05 });
  // Picks of bent wire, each a little other than the next.
  work.solid('pine', box(width * 0.5, 0.05, 0.02, -0.04, top - 0.12, 0.01));
  for (let k = 0; k < 4; k++) {
    const [at, long] = [-0.04 + (k - 1.5) * width * 0.11, 0.13 + 0.03 * (k % 3)];
    work.solid('iron', box(0.01, long, 0.01, at, top - 0.13 - long / 2, 0.03)).solid('iron', box(0.035, 0.01, 0.01, at + 0.012 * (k % 2 ? 1 : -1), top - 0.13 - long, 0.03));
  }
  return work;
}
