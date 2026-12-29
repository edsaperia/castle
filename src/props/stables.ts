// What a stable has: stalls with their mangers, tack on its pegs, hay, a trough, a cart, and straw on the floor.
import * as THREE from 'three';
import { MANGER, PARTITION, stallsIn } from '../furnitureFitting';
import { hash01 } from '../materials/noise';
import { ball, box, Joinery, lathe, rod, surface, type Order } from './furnitureWork';

/** Loose straw lying in a flat heap, ragged at its edge. */
function litter(work: Joinery, x: number, z: number, wide: number, deep: number, seed: number, high = 0.02): void {
  const sides = 40;
  const reach = (k: number) => k % 10 === 0 ? 1.25 : (k % 2 ? 0.7 : 0.86) + 0.14 * hash01(k % sides, seed);
  work.level('straw', surface(sides, 1, (u, v) => {
    const k = Math.round(u * sides);
    const angle = (k / sides) * Math.PI * 2;
    // Squarer than round, to fill its floor.
    const square = 1 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))) ** 0.7;
    const out = (1 - v) * reach(k) * Math.min(square, 1.25) / 1.25;
    return [x + Math.sin(angle) * out * wide / 2, v ? high : 0.004, z + Math.cos(angle) * out * deep / 2];
  }));
}

/** Single straws lying about, each a sliver, within a rectangle. */
function straws(work: Joinery, x: number, z: number, wide: number, deep: number, count: number, seed: number, y = 0.012, broad = 1): void {
  for (let k = 0; k < count; k++) {
    const [a, b, turn] = [0, 1, 2].map((n) => hash01(k, seed + n));
    work.level('straw', new THREE.PlaneGeometry(0.012 * broad, (0.2 + 0.12 * a) * (0.6 + 0.4 * broad)).rotateX(-Math.PI / 2).rotateY(turn * Math.PI).translate(x + (a - 0.5) * (wide - 0.34), y + 0.004 * b, z + (b - 0.5) * (deep - 0.34)));
  }
}

/** Hay heaped or hanging: a rough rounded lump. */
function hay(work: Joinery, x: number, y: number, z: number, wide: number, high: number, deep: number, seed: number, isHalf = true): void {
  const shape = new THREE.SphereGeometry(1, 12, 7, 0, Math.PI * 2, 0, isHalf ? Math.PI / 2 : Math.PI);
  const position = shape.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const [px, py, pz] = [position.getX(i), position.getY(i), position.getZ(i)];
    const key = Math.round(px * 50) * 131 + Math.round(py * 50) * 17 + Math.round(pz * 50);
    const rough = py > 0.98 || Math.max(Math.abs(px), Math.abs(pz)) > 0.99 ? 1 : 0.86 + 0.14 * hash01(key, seed);
    position.setXYZ(i, x + (px * rough * wide) / 2, y + py * rough * high, z + (pz * rough * deep) / 2);
  }
  shape.computeVertexNormals();
  work.solid('straw', shape);
}

export function stalls({ width, depth, height, timber }: Order): Joinery {
  const work = new Joinery();
  const count = stallsIn(width);
  const wide = (width - PARTITION) / count;
  for (let k = 0; k <= count; k++) {
    const x = -width / 2 + PARTITION / 2 + k * wide;
    // Boards between posts, high by the wall and lower towards the front.
    work.solid(timber, box(PARTITION, height - 0.15, PARTITION, x, (height - 0.15) / 2, PARTITION / 2)).solid(timber, box(PARTITION, 1.35, PARTITION, x, 0.675, depth - PARTITION / 2));
    work.add(timber, ball(0.04, x, 1.38, depth - 0.041, 8));
    for (let r = 0; r < 4; r++) {
      const [y, drop] = [0.24 + r * 0.29, r * 0.02];
      work.solid(timber, box(0.035, 0.25, depth - PARTITION * 2, x, y, depth / 2).rotateX(0)).solid('iron', box(0.045, 0.03, 0.03, x, y, depth - 0.16 - drop), true);
    }
    work.solid(timber, box(0.06, 0.05, depth - PARTITION, x, 1.255, depth / 2));
  }
  for (let k = 0; k < count; k++) {
    const x = -width / 2 + PARTITION / 2 + (k + 0.5) * wide;
    const clear = wide - PARTITION - 0.01;
    // The manger, with feed in it.
    const { depth: deep, height: rim } = MANGER;
    work.solid(timber, box(clear, 0.32, 0.035, x, rim - 0.16, deep - 0.0175)).solid(timber, box(clear, 0.03, deep - 0.03, x, rim - 0.3, deep / 2)).solid(timber, box(clear, 0.06, 0.05, x, rim - 0.03, deep - 0.01));
    for (const side of [-1, 1]) work.solid(timber, box(0.06, rim - 0.3, 0.06, x + side * (clear / 2 - 0.05), (rim - 0.3) / 2, deep - 0.06));
    hay(work, x, rim - 0.29, deep / 2, clear * 0.96, 0.2, deep * 0.85, k + 3);
    // The rack over it: bars leaning out from the wall, hay behind them.
    const [foot, top] = [1.15, height - 0.03];
    hay(work, x, (foot + top) / 2 - 0.02, 0.17, clear * 0.92, (top - foot) * 0.5, 0.3, k + 8, false);
    for (const [y, z] of [[foot, 0.06], [top, 0.36]] as const) work.solid(timber, box(clear, 0.05, 0.05, x, y, z));
    const bars = Math.round(clear / 0.14);
    for (let n = 0; n <= bars; n++) work.solid(timber, box(0.022, Math.hypot(top - foot, 0.3), 0.022).rotateX(Math.atan2(0.3, top - foot)).translate(x + (n / bars - 0.5) * (clear - 0.04), (foot + top) / 2, 0.21));
    work.add('iron', new THREE.TorusGeometry(0.05, 0.009, 4, 10).translate(x + clear * 0.3, rim - 0.1, deep + 0.03));
    // Straw to stand on.
    litter(work, x, (deep + depth) / 2 - 0.05, clear, depth - deep - 0.12, k + 1);
    straws(work, x, (deep + depth) / 2 - 0.05, clear, depth - deep - 0.12, 14, k * 5);
  }
  // As high as it says: the end of the rail along the wall.
  return work.solid(timber, box(width, 0.06, 0.05, 0, height - 0.03, 0.025)) as Joinery;
}

export function tackRail({ width, depth, height, timber }: Order): Joinery {
  const work = new Joinery();
  const rail = height - 0.07;
  work.solid(timber, box(width, 0.14, 0.035, 0, rail, 0.0175)).solid(timber, box(width - 0.1, 0.1, 0.03, 0, 0.98, 0.015));
  const places = Math.round(width / 0.55);
  for (let k = 0; k < places; k++) {
    const x = ((k + 0.5) / places - 0.5) * width;
    // A saddle over an arm that stands out from the wall.
    work.solid(timber, box(0.09, 0.07, depth - 0.02, x, 0.92, (depth - 0.02) / 2));
    const over = (u: number) => { const angle = (u - 0.5) * 2.7; return [Math.sin(angle), Math.cos(angle)] as const; };
    work.cloth('leather', surface(10, 6, (u, v) => {
      const [s, c] = over(u);
      const along = 0.05 + v * (depth - 0.06);
      // It rises at the back and the front.
      const rise = 0.1 * (2 * v - 1) ** 2;
      const flap = 0.21 - 0.05 * (2 * v - 1) ** 2;
      return [x + s * flap, 0.955 + (c > 0 ? c * (0.05 + rise) : c * 0.3), along];
    }), true);
    work.cloth(k % 2 ? 'blue velvet' : 'red velvet', surface(8, 1, (u, v) => {
      const [s, c] = over(u);
      return [x + s * 0.225, 0.945 + (c > 0 ? c * 0.03 : c * 0.42), 0.07 + v * (depth - 0.12)];
    }), true, [0.8, 0.4]);
    for (const side of [-1, 1]) work.solid('leather', box(0.008, 0.2, 0.03, x + side * 0.235, 0.8, depth * 0.5)).add('iron', new THREE.TorusGeometry(0.045, 0.008, 4, 10).rotateY(Math.PI / 2).translate(x + side * 0.235, 0.66, depth * 0.5));
    // A bridle, a halter or a collar on the peg over it.
    work.solid(timber, box(0.03, 0.03, 0.12, x, rail, 0.09));
    if (k % 2) work.add('leather', new THREE.TorusGeometry(0.5, 0.1, 6, 16).scale(0.3, 0.42, 0.55).translate(x, rail - 0.2, 0.1));
    else for (const [w, h, z] of [[0.15, 0.4, 0.07], [0.2, 0.52, 0.1]] as const) work.add('leather', new THREE.TorusGeometry(0.5, 0.028, 4, 14).scale(w, h, 0.6).translate(x, rail + 0.005 - h / 2, z));
  }
  // On the floor: a box of brushes, and a pail.
  work.solid(timber, box(0.42, 0.2, 0.26, -width * 0.2, 0.1, 0.2)).solid('sacking', box(0.36, 0.05, 0.2, -width * 0.2, 0.2, 0.2));
  work.add('oak', lathe([[0.1, 0], [0.13, 0.24], [0.12, 0.24], [0.1, 0.03], [0, 0.03]], width * 0.24, 0, 0.2, 10)).add('iron', new THREE.TorusGeometry(0.125, 0.007, 4, 10, Math.PI).translate(width * 0.24, 0.24, 0.2));
  return work;
}

export function hayHeap({ width, depth, height, timber }: Order): Joinery {
  const work = new Joinery();
  hay(work, 0, 0, depth / 2, width, height - 0.55, depth, 2);
  hay(work, -width * 0.12, 0.3, depth * 0.45, width * 0.6, height - 0.72, depth * 0.62, 5);
  straws(work, 0, depth / 2, width, depth, 12, 4, 0.006);
  // A fork stuck in it.
  const fork = new Joinery();
  fork.add(timber, rod(0.016, 0.0, 1.12, { sides: 6 }));
  for (const side of [-1, 0, 1]) fork.solid('iron', box(0.014, 0.24, 0.014, side * 0.07, -0.13));
  fork.solid('iron', box(0.16, 0.016, 0.016, 0, -0.01));
  return work.take(fork, new THREE.Matrix4().makeRotationZ(-0.16).setPosition(width * 0.14, height - 1.11, depth * 0.55)) as Joinery;
}

export function waterTrough({ width, depth, height }: Order): Joinery {
  const work = new Joinery();
  const thick = 0.09;
  for (const side of [-1, 1]) {
    work.solid('stone', box(thick, height, depth, side * (width - thick) / 2, height / 2, depth / 2));
    work.solid('stone', box(width - thick * 2, height, thick, 0, height / 2, depth / 2 + side * (depth - thick) / 2));
  }
  work.level('water', new THREE.PlaneGeometry(width - thick * 2, depth - thick * 2).rotateX(-Math.PI / 2).translate(0, height - 0.09, depth / 2));
  // A lion's spout has no place here: only an iron ring to tie up at.
  work.add('iron', new THREE.TorusGeometry(0.055, 0.01, 4, 12).rotateX(-0.1).translate(width * 0.3, height - 0.2, depth - 0.004 - 0.012));
  return work;
}

export function cart({ width, depth, height, design, timber }: Order): Joinery {
  const work = new Joinery();
  const [bed, wheel, long] = [0.72, 0.52, 1.7];
  // The bed at the back, and its shafts before it, down to the ground.
  const body = width - 0.3;
  work.solid(timber, box(body, 0.06, long, 0, bed, long / 2));
  for (const side of [-1, 1]) {
    for (const [y, h] of [[bed + 0.14, 0.16], [bed + 0.33, 0.14]] as const) work.solid(timber, box(0.03, h, long, side * (body / 2 - 0.015), y, long / 2));
    for (const z of [0.06, 0.6, 1.14, long - 0.03]) work.solid(timber, box(0.05, 0.48, 0.05, side * (body / 2 + 0.02), bed + 0.17, z));
    const shaft = new Joinery();
    shaft.solid('walnut', box(0.06, 0.07, depth - long + 0.52, 0, 0, (depth - long + 0.52) / 2));
    work.take(shaft, new THREE.Matrix4().makeRotationX(Math.atan2(bed - 0.12, depth - long + 0.4)).setPosition(side * (body / 2 - 0.12), bed - 0.06, long - 0.41));
    // Wheels with spokes, their hubs out to its full width.
    const x = side * (width / 2 - 0.08);
    const spin = (one: THREE.BufferGeometry) => one.rotateY(Math.PI / 2).translate(x, wheel, 0.75);
    work.solid(timber, spin(new THREE.TorusGeometry(wheel - 0.045, 0.045, 5, 20)));
    work.cloth('iron', lathe([[wheel, -0.03], [wheel, 0.03]], 0, 0, 0, 20).rotateZ(Math.PI / 2).translate(x, wheel, 0.75));
    for (let k = 0; k < 5; k++) work.solid(timber, spin(new THREE.BoxGeometry(0.035, (wheel - 0.05) * 2, 0.035).rotateZ((k * Math.PI) / 5)));
    work.solid('walnut', new THREE.CylinderGeometry(0.075, 0.09, 0.16, 9).rotateZ(-side * Math.PI / 2).translate(x, wheel, 0.75));
  }
  work.solid('iron', box(width - 0.2, 0.05, 0.05, 0, wheel, 0.75));
  for (const z of [0.015, long - 0.015]) work.solid(timber, box(body - 0.02, 0.4, 0.03, 0, bed + 0.2, z));
  if (design === 'With hay') {
    hay(work, 0, bed + 0.12, 0.02 + long / 2, body * 0.96, height - bed - 0.12, long * 0.98, 6);
    straws(work, 0, long / 2, body, long, 10, 2, bed + 0.42);
  } else {
    work.sack(body * 0.18, bed + 0.03, 0.4, 0.42, height - bed - 0.03).solid(timber, box(body * 0.5, 0.03, 0.2, -body * 0.15, bed + 0.05, 1.1));
  }
  return work;
}

export function strewnStraw({ width, depth, design }: Order): Joinery {
  const work = new Joinery();
  // Thin on the floor of a hall: only a few, that show the stone between them.
  if (design === 'Rushes') straws(work, 0, depth / 2, width, depth, 52, 21, 0.01, 2.2);
  else {
    litter(work, 0, depth / 2, width, depth, 3, 0.012);
    straws(work, 0, depth / 2, width, depth, 46, 9, 0.014);
  }
  // Out to its corners.
  for (const [k, [x, z]] of ([[-1, 0], [1, 0], [-1, 1], [1, 1]] as const).entries()) work.level('straw', new THREE.PlaneGeometry(0.014, 0.24).rotateX(-Math.PI / 2).rotateY(k * 1.2).translate(x * (width / 2 - (design === 'Rushes' ? 0.1 : 0.13)), 0.028, 0.13 + z * (depth - 0.26)));
  return work;
}
