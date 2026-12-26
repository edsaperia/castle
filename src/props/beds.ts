// Beds, each with its head at z = 0 against a wall, and its foot towards +z. The day bed lies along the wall.
import * as THREE from 'three';
import { ball, box, dyeOf, Joinery, lathe, surface, type Dye, type Order, type Timber } from './furnitureWork';

/** A carved board across a bed's head or foot, under a rail. */
function board(work: Joinery, timber: Timber, width: number, from: number, to: number, z: number, thick = 0.045): void {
  const panels = Math.max(1, Math.round(width / 0.55));
  work.solid(timber, box(width, to - from, thick * 0.7, 0, (from + to) / 2, z));
  for (let k = 0; k < panels; k++) work.picture('carved', box(width / panels - 0.05, to - from - 0.08, 0.02, ((k + 0.5) / panels - 0.5) * width, (from + to) / 2, z + thick * 0.45));
  work.solid(timber, box(width + 0.03, 0.05, thick * 1.5, 0, to, z));
}

function sides(work: Joinery, timber: Timber, width: number, from: number, to: number, up: number, high: number): void {
  for (const side of [-1, 1]) work.solid(timber, box(0.04, high, to - from, side * (width / 2 - 0.02), up, (from + to) / 2));
}

/** A cloth edge hanging all along something, in scallops. */
function valance(work: Joinery, dye: Dye, length: number, top: number, drop: number, x: number, z: number, isSide = false): void {
  const count = Math.max(3, Math.round(length / 0.24));
  const shape = surface(count * 4, 1, (u, v) => {
    const along = (u - 0.5) * length;
    const y = top - (1 - v) * drop * (0.72 + 0.28 * Math.abs(Math.sin(u * count * Math.PI)));
    return isSide ? [x, y, z - along] : [x + along, y, z];
  });
  work.cloth(`${dye} velvet`, shape, true, [Math.min(1, length / 1.6), 0.24]);
  const thin = 0.016;
  work.add('gilding', isSide ? box(thin, 0.03, length, x, top, z) : box(length, 0.03, thin, x, top, z));
}

export function fourPoster({ width, depth, height, design, timber }: Order): Joinery {
  const work = new Joinery();
  const dye = dyeOf(design);
  const [post, top] = [0.09, height - 0.1];
  const [halfWay, front, back] = [width / 2 - post / 2, depth - post / 2, post / 2];
  for (const x of [-halfWay, halfWay]) {
    for (const z of [back, front]) {
      work.solid(timber, box(post, 0.62, post, x, 0.31, z));
      work.add(timber, lathe([[0.042, 0.62], [0.045, 0.68], [0.026, 0.74], [0.038, 0.95], [0.044, 1.15], [0.024, 1.3], [0.036, 1.36], [0.024, 1.42], [0.03, top - 0.08], [0.044, top]], x, 0, z, 8));
      if (z === front) work.add('gilding', ball(0.045, x, height - 0.045, z, 8));
    }
  }
  sides(work, timber, width - 0.02, post, depth - post, 0.4, 0.2);
  board(work, timber, width - post * 2, 0.3, 1.25, 0.06);
  board(work, timber, width - post * 2, 0.25, 0.68, depth - 0.045);
  // The tester: a frame of timber round a cloth, with a valance.
  work.solid(timber, box(width - 0.02, 0.09, post, 0, top + 0.01, front)).solid(timber, box(width - 0.02, 0.09, post, 0, top + 0.01, back));
  for (const side of [-1, 1]) work.solid(timber, box(0.06, 0.09, depth - post * 2, side * (width / 2 - 0.04), top + 0.01, depth / 2));
  const roof = surface(1, 1, (u, v) => [(u - 0.5) * (width - 0.1), top + 0.03, depth - 0.06 - v * (depth - 0.12)]);
  work.cloth(`${dye} velvet`, roof, true, [0.8, 1]);
  valance(work, dye, width, top - 0.02, 0.26, 0, depth - 0.008);
  for (const side of [-1, 1]) valance(work, dye, depth - 0.02, top - 0.02, 0.26, side * (width / 2 - 0.008), depth / 2, true);
  work.bedding(dye, width - post * 2 - 0.03, 0.1, depth - 0.12, 0.4, 0.66, 0.22);
  const pillows = width > 1.7 ? [-0.42, 0.42] : [-0.32, 0.32];
  for (const x of pillows) work.pillow(x, 0.78, 0.34, 0.62, 0.42, 'linen', 0.35);
  // Curtains at its four posts, tied back; those at the head hang straight.
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.041);
    work.curtain(`${dye} velvet`, { width: 0.42, foot: 0.1, top: top - 0.03, x, z: 0.32, isSide: true, folds: 4, deep: 0.03 });
    work.curtain(`${dye} velvet`, { width: 0.36, foot: 0.1, top: top - 0.03, x, z: depth - 0.27, isSide: true, folds: 3, deep: 0.03, tie: { up: 0.42, narrow: 0.35, to: -0.6 } });
  }
  return work;
}

/** A bed under a canopy that stands out from the wall over its head. */
export function canopyBed({ width, depth, height, design, timber }: Order): Joinery {
  const work = new Joinery();
  const dye = dyeOf(design);
  const out = 0.72;
  const bed = width - 0.16;
  for (const side of [-1, 1]) for (const z of [0.05, depth - 0.04]) work.solid(timber, box(0.08, z < 1 ? 0.5 : 0.62, 0.08, side * (bed / 2 - 0.04), (z < 1 ? 0.5 : 0.62) / 2, z));
  sides(work, timber, bed, 0.08, depth - 0.08, 0.34, 0.2);
  board(work, timber, bed, 0.3, 1.2, 0.05);
  board(work, timber, bed - 0.14, 0.2, 0.56, depth - 0.04);
  work.bedding(dye, bed - 0.1, 0.1, depth - 0.1, 0.34, 0.58, 0.2);
  for (const x of [-1, 1]) work.pillow(x * bed * 0.23, 0.7, 0.33, bed * 0.42, 0.4, 'linen', 0.35);
  // A cloth behind the head, a carved cornice and its valance, and a curtain each side drawn back to the wall.
  const top = height - 0.12;
  work.cloth(`${dye} velvet`, surface(12, 1, (u, v) => [(u - 0.5) * (width - 0.12), 1.1 + v * (top - 1.1), 0.03 + 0.018 * Math.sin(u * Math.PI * 10)]), false, [1, 0.6]);
  work.solid(timber, box(width, 0.12, 0.06, 0, height - 0.06, out - 0.03));
  for (const side of [-1, 1]) work.solid(timber, box(0.05, 0.12, out - 0.06, side * (width / 2 - 0.025), height - 0.06, (out - 0.06) / 2));
  work.solid(timber, box(width - 0.1, 0.02, out - 0.06, 0, height - 0.02, (out - 0.06) / 2));
  work.add('gilding', box(width + 0.0, 0.025, 0.066, 0, height - 0.012, out - 0.033));
  valance(work, dye, width - 0.01, height - 0.13, 0.24, 0, out - 0.012);
  for (const side of [-1, 1]) {
    valance(work, dye, out - 0.02, height - 0.13, 0.24, side * (width / 2 - 0.01), out / 2, true);
    work.curtain(`${dye} velvet`, { width: 0.6, foot: 0.06, top: height - 0.15, x: side * (width / 2 - 0.035), z: 0.36, isSide: true, folds: 5, deep: 0.03, tie: { up: 0.5, narrow: 0.4, to: 0.55 } });
  }
  return work;
}

export function singleBed({ width, depth, height, design, timber }: Order): Joinery {
  const work = new Joinery();
  for (const side of [-1, 1]) {
    for (const [z, high] of [[0.035, height - 0.09], [depth - 0.035, 0.66]] as const) {
      work.solid(timber, box(0.07, high, 0.07, side * (width / 2 - 0.035), high / 2, z));
      work.add(timber, ball(0.045, side * (width / 2 - 0.045), high + 0.045, z < 1 ? 0.045 : depth - 0.045, 8));
    }
  }
  sides(work, timber, width, 0.07, depth - 0.07, 0.34, 0.16);
  board(work, timber, width - 0.14, 0.3, height - 0.2, 0.04, 0.035);
  board(work, timber, width - 0.14, 0.26, 0.56, depth - 0.035, 0.035);
  work.bedding(dyeOf(design), width - 0.1, 0.08, depth - 0.08, 0.32, 0.5, 0.12);
  work.pillow(0, 0.6, 0.32, 0.66, 0.4, 'linen', 0.3);
  return work;
}

/** A low bed on wheels, that can be pushed under a high one. */
export function truckleBed({ width, depth, height, design, timber }: Order): Joinery {
  const work = new Joinery();
  for (const side of [-1, 1]) {
    for (const z of [0.12, depth - 0.12]) work.add('iron', new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10).rotateZ(Math.PI / 2).translate(side * (width / 2 - 0.05), 0.05, z));
    work.solid(timber, box(0.06, 0.24, 0.06, side * (width / 2 - 0.03), 0.2, 0.03)).solid(timber, box(0.06, 0.24, 0.06, side * (width / 2 - 0.03), 0.2, depth - 0.03));
  }
  sides(work, timber, width, 0.06, depth - 0.06, 0.18, 0.14);
  work.solid(timber, box(width - 0.12, height - 0.12, 0.04, 0, (height + 0.12) / 2, 0.03)).solid(timber, box(width - 0.12, 0.16, 0.04, 0, 0.19, depth - 0.03));
  work.bedding(dyeOf(design), width - 0.1, 0.06, depth - 0.06, 0.16, 0.31, 0.08);
  work.pillow(0, 0.4, 0.27, 0.56, 0.34, 'linen', 0.2);
  return work;
}

/** A couch to lie on by day, its long side to the wall, with an end that curls over at each side. */
export function dayBed({ width, depth, height, design, timber }: Order): Joinery {
  const work = new Joinery();
  const dye = dyeOf(design);
  for (const side of [-1, 1]) {
    for (const z of [0.06, depth - 0.06]) work.add(timber, lathe([[0.026, 0], [0.036, 0.06], [0.022, 0.12], [0.036, 0.24]], side * (width / 2 - 0.14), 0, z, 8));
    // The end: a curved board covered in velvet, rolled at its top.
    const line = [[0, 0.3], [0.02, 0.5], [0.05, 0.68], [0.1, height - 0.09]] as const;
    const end = surface(1, 3, (u, v) => {
      const [out, y] = line[Math.round(v * 3)];
      return [side * (width / 2 - 0.16 + out * 0.6), y, (side > 0 ? u : 1 - u) * depth * 0.98 + depth * 0.01];
    });
    work.cloth(`${dye} velvet`, end, true, [0.6, 0.4]);
    work.add(`${dye} velvet`, new THREE.CylinderGeometry(0.06, 0.06, depth - 0.02, 10).rotateX(Math.PI / 2).translate(side * (width / 2 - 0.06), height - 0.06, depth / 2));
    for (const z of [0.011, depth - 0.011]) work.add('gilding', new THREE.CylinderGeometry(0.038, 0.038, 0.02, 10).rotateX(Math.PI / 2).translate(side * (width / 2 - 0.06), height - 0.06, z), true);
  }
  work.solid(timber, box(width - 0.26, 0.09, depth - 0.04, 0, 0.28, depth / 2));
  work.solid(`${dye} velvet`, box(width - 0.3, 0.14, depth - 0.05, 0, 0.39, depth / 2));
  work.add(`${dye} velvet`, new THREE.CylinderGeometry(0.095, 0.095, depth - 0.16, 10).rotateX(Math.PI / 2).translate(-(width / 2 - 0.29), 0.55, depth / 2));
  work.pillow(width / 2 - 0.36, 0.55, depth / 2 - 0.05, 0.34, 0.44, 'linen', 0);
  work.solid(timber, box(width - 0.3, 0.1, 0.03, 0, 0.62, 0.02));
  work.solid(`${dye} velvet`, box(width - 0.3, 0.2, 0.05, 0, 0.5, 0.045));
  return work;
}
