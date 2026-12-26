// What a store room holds: barrels, sacks, crates, bottles, ropes and firewood.
import * as THREE from 'three';
import { box, Joinery, lathe, type Order } from './furnitureWork';

export function barrels({ width, depth, height, design, timber }: Order): Joinery {
  const work = new Joinery();
  const radius = depth / 2;
  const count = Math.round(width / depth);
  const xOf = (k: number) => ((k + 0.5) / count - 0.5) * width;
  if (design === 'Standing') {
    for (let k = 0; k < count; k++) work.barrel(xOf(k), 0, radius, radius, height, timber);
    return work;
  }
  // Lying on a rack, their ends to the room, each with its tap; and smaller ones over them.
  const lie = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const small = (height - 0.14 - depth) / 2;
  for (const z of [0.12, depth - 0.12]) work.solid(timber, box(width, 0.14, 0.09, 0, 0.07, z));
  for (let k = 0; k < count; k++) {
    work.barrel(xOf(k), 0.14 + radius, 0, radius, depth - 0.05, timber, lie);
    work.solid('oak', box(0.03, 0.03, 0.05, xOf(k), 0.26, depth - 0.045)).solid('oak', box(0.018, 0.07, 0.018, xOf(k), 0.285, depth - 0.03));
    for (const side of [-1, 1]) work.solid(timber, box(0.08, 0.1, depth - 0.1, xOf(k) + side * radius * 0.62, 0.18, depth / 2));
  }
  work.barrel(0, height - small, 0.08, small, depth - 0.2, timber, lie);
  return work;
}

export function sacks({ width, depth, height, design }: Order): Joinery {
  const work = new Joinery();
  const count = width > 1.1 ? 3 : 2;
  const wide = (width / count) * 0.98;
  for (let k = 0; k < count; k++) {
    const x = ((k + 0.5) / count - 0.5) * width;
    work.sack(x, 0, wide * 0.41, wide, k === count - 1 ? height : height * (0.78 + 0.08 * k));
  }
  // One before them, open, with a scoop in what is in it.
  const [x, z] = [-width * 0.12, depth - 0.23];
  work.cloth('sacking', lathe([[0.17, 0], [0.215, 0.06], [0.23, 0.2], [0.215, 0.34], [0.235, 0.38], [0.225, 0.41], [0.2, 0.37]], x, 0, z, 11));
  work.add(design === 'Flour' ? 'linen' : 'straw', new THREE.SphereGeometry(0.205, 11, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1).translate(x, 0.35, z));
  work.solid('oak', box(0.045, 0.02, 0.2).rotateX(0.6).translate(x + 0.04, 0.45, z));
  return work;
}

export function crates({ width, depth, height, design, timber }: Order): Joinery {
  const work = new Joinery();
  const full = design === 'Apples' ? 'apple' : 'cabbage';
  const each = 0.4;
  const z = depth / 2;
  const isWide = width > 1;
  // Two rows of them, the upper ones on the ends of the lower. A narrow stack is one on another.
  const low = isWide ? width / 2 - 0.01 : width;
  if (isWide) for (const side of [-1, 1]) work.crate((side * width) / 4, 0, z, low, each, depth, timber, side < 0 ? undefined : full);
  else work.crate(0, 0, z, low, each, depth, timber);
  if (isWide) work.solid(timber, box(low, 0.02, depth, -width / 4, each + 0.01, z));
  else work.solid(timber, box(low, 0.02, depth, 0, each + 0.01, z));
  const x = isWide ? -width / 4 : 0;
  work.crate(x, each + 0.02, z - 0.03, low - 0.08, each - 0.02, depth - 0.1, timber, full);
  // A jar on the pile, as high as it goes.
  const foot = each * 2;
  work.solid(timber, box(low * 0.5, 0.02, depth - 0.2, x - low * 0.2, foot + 0.005, z - 0.03));
  work.add('china', lathe([[0.07, 0], [0.1, 0.05], [0.1, 0.15], [0.065, 0.2], [0.075, height - foot - 0.015], [0, height - foot - 0.03]], x - low * 0.2, foot + 0.015, z - 0.03, 10));
  return work;
}

export function bottleRack({ width, depth, height, timber }: Order): Joinery {
  const work = new Joinery();
  for (const side of [-1, 1]) work.solid(timber, box(0.05, height, depth, side * (width / 2 - 0.025), height / 2, depth / 2));
  work.solid('walnut', box(width - 0.08, height - 0.1, 0.02, 0, height / 2, 0.01)).solid(timber, box(width, 0.045, depth, 0, height - 0.0225, depth / 2));
  const rows = 6;
  const step = (height - 0.2) / rows;
  const count = Math.floor((width - 0.14) / 0.125);
  for (let r = 0; r < rows; r++) {
    const y = 0.13 + r * step;
    for (const z of [0.1, depth - 0.1]) work.solid(timber, box(width - 0.1, 0.025, 0.035, 0, y - 0.0125, z));
    for (let k = 0; k < count; k++) {
      // Here and there one has been drunk.
      if ((k * 5 + r * 3) % 11 === 0) continue;
      const x = ((k + 0.5) / count - 0.5) * (width - 0.14);
      // Lying with their necks out, stopped with wax.
      work.add('glass', new THREE.CylinderGeometry(0.043, 0.043, 0.2, 5, 1, true).rotateX(Math.PI / 2).translate(x, y + 0.045, 0.14));
      work.add('glass', new THREE.CylinderGeometry(0.014, 0.043, 0.06, 5, 1, true).rotateX(Math.PI / 2).translate(x, y + 0.045, 0.27));
      work.add('meat', new THREE.CylinderGeometry(0.016, 0.016, 0.05, 4).rotateX(Math.PI / 2).translate(x, y + 0.045, 0.325));
    }
  }
  return work;
}

export function ropes({ width, depth, height, timber }: Order): Joinery {
  const work = new Joinery();
  const rail = height - 0.06;
  work.solid(timber, box(width, 0.12, 0.035, 0, rail, 0.0175));
  for (const share of [-0.32, 0, 0.32]) {
    work.solid(timber, box(0.03, 0.03, 0.14, share * width, rail, 0.09));
    // Loops over a peg, hanging long.
    const long = share ? 0.62 : 0.48;
    for (const [k, grow] of [0, 0.028, 0.05].entries()) {
      work.add('rope', new THREE.TorusGeometry(0.5, 0.036, 4, 12).scale(0.24 + grow, long + grow, 0.5).translate(share * width, rail + 0.01 - (long + grow) / 2, 0.075 + k * 0.03));
    }
    work.solid('rope', box(0.3, 0.05, 0.12, share * width, rail - long * 0.4, 0.1));
  }
  // A great coil on the floor.
  const z = depth - 0.3;
  for (let k = 0; k < 4; k++) work.add('rope', new THREE.TorusGeometry(0.25 - (k % 2) * 0.02, 0.045, 5, 16).rotateX(Math.PI / 2).translate(-width * 0.14, 0.045 + k * 0.075, z));
  work.add('iron', lathe([[0.11, 0], [0.15, 0.24], [0.14, 0.24], [0.1, 0.02], [0, 0.02]], width / 2 - 0.16, 0, z + 0.04, 10)).add('iron', new THREE.TorusGeometry(0.14, 0.007, 4, 10, Math.PI).translate(width / 2 - 0.16, 0.24, z + 0.04));
  return work;
}

export function firewood({ width, depth, height, timber }: Order): Joinery {
  const work = new Joinery();
  for (const side of [-1, 1]) for (const z of [0.05, depth - 0.05]) work.solid(timber, box(0.06, height, 0.06, side * (width / 2 - 0.03), height / 2, z));
  for (const z of [0.05, depth - 0.05]) work.solid(timber, box(width - 0.12, 0.05, 0.05, 0, 0.05, z));
  const each = 0.148;
  const rows = Math.floor((height - 0.2) / (each * 0.88));
  const count = Math.floor((width - 0.14) / each);
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < count - (r % 2); k++) {
      const radius = each * (0.44 + 0.05 * Math.sin(k * 5 + r * 3));
      const [x, y] = [(k + 0.5 + (r % 2) / 2 - count / 2) * each, 0.08 + radius + r * each * 0.88];
      const long = depth - 0.025 * ((k + r) % 3);
      work.add('bark', new THREE.CylinderGeometry(radius, radius, long, 7, 1, true).rotateX(Math.PI / 2).translate(x, y, long / 2));
      work.picture('cut wood', new THREE.CircleGeometry(radius, 7).translate(x, y, long));
    }
  }
  // An axe left on top.
  work.solid('oak', box(0.5, 0.03, 0.03).rotateZ(0.02).translate(0, 0.1 + rows * each * 0.88, depth * 0.6)).solid('iron', box(0.05, 0.03, 0.16, 0.24, 0.105 + rows * each * 0.88, depth * 0.6 + 0.05));
  return work;
}
