// Furniture that stands with its back to a wall, at z = 0: chests, dressers, wardrobes, desks, consoles and vanities.
import * as THREE from 'three';
import { ball, box, Joinery, lathe, surface, type Order, type Timber } from './furnitureWork';

export function chest({ width, depth, height, design, timber }: Order): Joinery {
  const work = new Joinery();
  const body = 0.42;
  if (design === 'Carved') {
    work.legs(timber, width, depth, 0.1, depth / 2, 0.08, 0);
    work.solid(timber, box(width - 0.02, height - 0.17, depth - 0.02, 0, 0.08 + (height - 0.17) / 2, depth / 2));
    const panels = Math.round(width / 0.4);
    for (let k = 0; k < panels; k++) work.picture('carved', box(width / panels - 0.05, height - 0.26, 0.012, ((k + 0.5) / panels - 0.5) * (width - 0.04), height / 2 - 0.005, depth - 0.008));
    work.solid(timber, box(width, 0.05, depth, 0, height - 0.045, depth / 2)).solid(timber, box(width - 0.06, 0.02, depth - 0.05, 0, height - 0.01, depth / 2));
    work.add('iron', box(0.07, 0.09, 0.008, 0, height - 0.13, depth - 0.001));
    return work;
  }
  // Iron-banded, with a lid that is round on top.
  work.solid(timber, box(width - 0.02, body - 0.03, depth - 0.03, 0, 0.03 + (body - 0.03) / 2, depth / 2));
  for (const side of [-1, 1]) work.solid(timber, box(0.08, 0.03, depth - 0.04, side * (width / 2 - 0.08), 0.015, depth / 2));
  const [half, rise] = [depth / 2 - 0.012, height - body - 0.01];
  const lid = (from: number, to: number, grow: number) => surface(1, 8, (u, v) => {
    const angle = v * Math.PI;
    return [from + (to - from) * u, body + 0.005 + Math.sin(angle) * (rise + grow), depth / 2 + Math.cos(angle) * (half + grow * 0.8)];
  });
  work.cloth(timber, lid(-width / 2 + 0.01, width / 2 - 0.01, 0));
  for (const side of [-1, 1]) {
    const end = new THREE.CircleGeometry(1, 10, 0, Math.PI).scale(half, rise, 1).rotateY((side * Math.PI) / 2).translate(side * (width / 2 - 0.01), body + 0.005, depth / 2);
    work.solid(timber, end);
  }
  const bands = Math.max(3, Math.round(width / 0.32));
  for (let k = 0; k < bands; k++) {
    const x = (k / (bands - 1) - 0.5) * (width - 0.06);
    work.cloth('iron', lid(x - 0.025, x + 0.025, 0.008));
    work.add('iron', box(0.05, body - 0.02, 0.008, x, 0.03 + (body - 0.03) / 2, depth - 0.011));
    for (const y of [0.1, 0.22, 0.34]) work.add('iron', ball(0.009, x, y, depth - 0.006, 5), true);
  }
  work.add('iron', box(width, 0.03, 0.008, 0, body - 0.012, depth - 0.008)).add('iron', box(0.12, 0.13, 0.014, 0, body - 0.05, depth - 0.007));
  work.add('gilding', box(0.022, 0.034, 0.018, 0, body - 0.065, depth - 0.009), true);
  for (const side of [-1, 1]) work.add('iron', new THREE.TorusGeometry(0.05, 0.007, 4, 10).rotateY(Math.PI / 2).translate(side * (width / 2 - 0.006), 0.27, depth / 2));
  return work;
}

/** Drawers one over another, each with two knobs, or one if it is narrow. */
function drawers(work: Joinery, timber: Timber, { x, width, from, to, count, front }: { x: number; width: number; from: number; to: number; count: number; front: number }): void {
  const each = (to - from) / count;
  for (let k = 0; k < count; k++) {
    const y = from + each * (k + 0.5);
    work.solid(timber === 'oak' ? 'walnut' : 'oak', box(width - 0.03, each - 0.028, 0.014, x, y, front - 0.005));
    for (const at of width > 0.6 ? [-0.27, 0.27] : [0]) work.add('gilding', ball(0.017, x + at * width, y, front + 0.012, 6));
  }
}

export function dresser({ width, depth, height, design, timber }: Order): Joinery {
  const work = new Joinery();
  const [low, body] = [0.9, depth - 0.045];
  work.legs(timber, width - 0.03, body, 0.12, body / 2, 0.07, 0);
  work.solid(timber, box(width - 0.04, low - 0.14, body - 0.01, 0, 0.1 + (low - 0.14) / 2, body / 2));
  work.solid(timber, box(width, 0.04, depth - 0.02, 0, low - 0.02, (depth - 0.02) / 2));
  if (design === 'With drawers') {
    const across = width > 1.2 ? 2 : 1;
    drawers(work, timber, { x: 0, width: width - 0.07, from: 0.13, to: 0.62, count: 2, front: body });
    for (let k = 0; k < across; k++) drawers(work, timber, { x: ((k + 0.5) / across - 0.5) * (width - 0.07), width: (width - 0.07) / across, from: 0.63, to: 0.85, count: 1, front: body });
    // A bowl on a cloth, and two books.
    work.solid('linen', box(width * 0.6, 0.006, depth - 0.1, 0, low + 0.003, depth / 2 - 0.01));
    work.add('china', lathe([[0.04, 0], [0.035, 0.012], [0.1, 0.05], [0.115, 0.078], [0.1, 0.072], [0, 0.03]], width * 0.2, low + 0.006, depth * 0.45, 12));
    work.book(-width * 0.24, low + 0.006, depth * 0.45, 0.2, 'red velvet').book(-width * 0.24, low + 0.05, depth * 0.45, -0.15, 'leather', 0.86);
    return work;
  }
  // Two doors under, and shelves of plates over.
  const doors = Math.max(2, Math.round(width / 0.55));
  drawers(work, timber, { x: 0, width: width - 0.07, from: 0.68, to: 0.85, count: 1, front: body });
  for (let k = 0; k < doors; k++) {
    const x = ((k + 0.5) / doors - 0.5) * (width - 0.06);
    work.picture('carved', box((width - 0.06) / doors - 0.03, 0.52, 0.016, x, 0.4, body));
    work.add('gilding', ball(0.014, x + (k % 2 ? -1 : 1) * ((width - 0.06) / doors / 2 - 0.05), 0.42, body + 0.016, 6));
  }
  const shelf = 0.2;
  work.solid(timber, box(width - 0.06, height - low, 0.015, 0, (height + low) / 2, 0.01));
  for (const side of [-1, 1]) work.solid(timber, box(0.03, height - low, shelf, side * (width / 2 - 0.045), (height + low) / 2, shelf / 2));
  work.solid(timber, box(width, 0.06, shelf + 0.05, 0, height - 0.03, (shelf + 0.05) / 2));
  const rises = [low + 0.04, low + 0.38, low + 0.7];
  rises.forEach((y, row) => {
    if (row) work.solid(timber, box(width - 0.1, 0.022, shelf - 0.01, 0, y - 0.011, shelf / 2));
    if (row === 2 && height - y < 0.26) return;
    const plates = Math.floor((width - 0.14) / 0.25);
    for (let k = 0; k < plates; k++) {
      const x = ((k + 0.5) / plates - 0.5) * (width - 0.14);
      const stuff = (k + row) % 3 === 1 ? 'pewter' : 'china';
      if (row === 0 && k % 2) work.add('oak', lathe([[0.04, 0], [0.05, 0.02], [0.042, 0.1], [0.05, 0.13], [0.04, 0.128], [0, 0.03]], x, y, 0.12, 9));
      else work.picture(stuff, new THREE.CircleGeometry(0.11, 14).rotateX(-0.2).translate(x, y + 0.11, 0.075)).add(stuff, new THREE.TorusGeometry(0.1, 0.008, 4, 14).rotateX(-0.2).translate(x, y + 0.11, 0.077), true);
    }
  });
  return work;
}

export function wardrobe({ width, depth, height, design, timber }: Order): Joinery {
  const work = new Joinery();
  const body = depth - 0.05;
  const doors = Math.round(width / 0.55);
  work.solid(timber, box(width - 0.04, 0.12, body, 0, 0.06, body / 2)).solid(timber, box(width - 0.06, height - 0.24, body - 0.02, 0, 0.12 + (height - 0.24) / 2, (body - 0.02) / 2));
  work.solid(timber, box(width, 0.06, depth - 0.01, 0, height - 0.09, (depth - 0.01) / 2)).solid(timber, box(width - 0.08, 0.06, depth - 0.07, 0, height - 0.03, (depth - 0.07) / 2));
  work.add('gilding', box(width - 0.02, 0.014, 0.012, 0, height - 0.128, body - 0.002));
  const wide = (width - 0.08) / doors;
  for (let k = 0; k < doors; k++) {
    const x = ((k + 0.5) / doors - 0.5) * (width - 0.08);
    const [foot, top] = [0.17, height - 0.17];
    work.solid(timber, box(wide - 0.02, top - foot, 0.02, x, (foot + top) / 2, body - 0.012));
    if (design === 'Painted') work.picture('screen', box(wide - 0.14, top - foot - 0.14, 0.012, x, (foot + top) / 2, body + 0.003));
    else for (const [from, to] of [[foot + 0.05, foot + 0.72], [foot + 0.78, top - 0.05]]) work.picture('carved', box(wide - 0.12, to - from, 0.014, x, (from + to) / 2, body + 0.003));
    const knob = k === doors - 1 ? -1 : 1;
    work.add('gilding', ball(0.018, x + knob * (wide / 2 - 0.035), 1.02, body + 0.018, 6));
    for (const y of [0.4, height - 0.4]) work.add('iron', box(0.02, 0.09, 0.012, x - knob * (wide / 2 - 0.012), y, body + 0.002), true);
  }
  return work;
}

/** Books standing in a row between two ends. */
function bookRow(work: Joinery, x: number, y: number, z: number, width: number): void {
  work.picture('books', box(width, 0.23, 0.15, x, y + 0.115, z));
  for (const side of [-1, 1]) work.solid('walnut', box(0.018, 0.2, 0.15, x + side * (width / 2 + 0.009), y + 0.1, z));
}

export function desk({ width, design, timber }: Order): Joinery {
  const work = new Joinery();
  const [deep, top] = [0.66, 0.77];
  for (const side of [-1, 1]) {
    work.solid(timber, box(0.38, top - 0.15, deep - 0.06, side * (width / 2 - 0.21), 0.08 + (top - 0.15) / 2, deep / 2));
    work.solid(timber, box(0.36, 0.08, deep - 0.1, side * (width / 2 - 0.21), 0.04, deep / 2));
    drawers(work, timber, { x: side * (width / 2 - 0.21), width: 0.36, from: 0.1, to: 0.68, count: 3, front: deep - 0.03 });
  }
  work.solid(timber, box(width - 0.4, 0.1, deep - 0.1, 0, top - 0.09, deep / 2 - 0.02));
  work.solid(timber, box(width, 0.04, deep, 0, top - 0.02, deep / 2));
  work.solid('leather', box(width * 0.62, 0.006, deep * 0.62, 0, top + 0.002, deep * 0.58));
  work.chair(0, 0.9, 0, 'red', timber);
  // An inkwell and a quill.
  work.add('pewter', lathe([[0.032, 0], [0.036, 0.03], [0.018, 0.05], [0, 0.05]], width * 0.2, top + 0.005, deep * 0.36, 8));
  work.add('ivory', new THREE.ConeGeometry(0.014, 0.24, 4, 1).scale(1, 1, 0.2).rotateX(Math.PI).rotateZ(-0.35).translate(width * 0.2 + 0.04, top + 0.15, deep * 0.36), true);
  work.paper(0.02, top + 0.005, deep * 0.64, 0.12);
  if (design === 'Books and candles') {
    bookRow(work, -width * 0.24, top, 0.12, width * 0.36);
    work.book(width * 0.34, top, deep * 0.3, 0.3).book(width * 0.34, top + 0.044, deep * 0.3, -0.2, 'red velvet', 0.86);
    work.candle(width * 0.08, top, 0.13, 0.22).candle(width * 0.42, top, deep * 0.72, 0.16);
  } else if (design === 'Papers') {
    work.paper(-0.24, top + 0.004, deep * 0.55, -0.3).paper(-0.3, top + 0.007, deep * 0.6, 0.2).paper(0.3, top + 0.004, deep * 0.6, -0.15);
    for (let k = 0; k < 3; k++) work.add('page', new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8).rotateZ(Math.PI / 2).rotateY(0.1 * k).translate(-width * 0.28 + k * 0.015, top + (k === 2 ? 0.06 : 0.024), 0.11 + (k % 2) * 0.05));
    work.candle(width * 0.36, top, 0.16, 0.2);
  } else {
    // Of iron, not of gold, as the telescope is.
    work.add('iron', lathe([[0.08, 0], [0.08, 0.012], [0.018, 0.035], [0.014, 0.1], [0, 0.1]], -width * 0.28, top, 0.2, 10));
    work.cloth('globe', new THREE.SphereGeometry(0.13, 16, 10).rotateZ(-0.4).translate(-width * 0.28, top + 0.235, 0.2));
    work.add('iron', new THREE.TorusGeometry(0.143, 0.006, 4, 20).rotateY(0.3).translate(-width * 0.28, top + 0.235, 0.2));
    work.book(width * 0.32, top, 0.2, 0.2).book(width * 0.32, top + 0.044, 0.2, -0.1, 'green velvet', 0.9);
    work.candle(width * 0.12, top, 0.13, 0.2);
  }
  return work;
}

export function consoleTable({ width, depth, design, timber }: Order): Joinery {
  const work = new Joinery();
  const top = 0.82;
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.07);
    for (const z of [0.05, depth - 0.07]) work.add(timber, lathe([[0.036, 0], [0.036, 0.05], [0.02, 0.1], [0.034, 0.3], [0.022, 0.5], [0.036, 0.62], [0.03, 0.68]], x, 0, z, 8));
    work.solid(timber, box(0.05, 0.04, depth - 0.08, x, 0.12, depth / 2 - 0.01));
  }
  work.solid(timber, box(width - 0.14, 0.04, 0.05, 0, 0.12, depth / 2 - 0.01)).solid(timber, box(width - 0.06, 0.11, depth - 0.06, 0, 0.73, depth / 2 - 0.01));
  work.picture('carved', box(width * 0.5, 0.085, 0.012, 0, 0.73, depth - 0.038));
  work.solid(timber, box(width, 0.035, depth, 0, top - 0.018, depth / 2));
  if (design === 'Candlesticks') {
    for (const side of [-1, 1]) work.candle(side * width * 0.36, top, depth * 0.5, 0.24);
    work.add('pewter', lathe([[0.07, 0], [0.03, 0.02], [0.03, 0.05], [0.15, 0.09], [0.17, 0.12], [0.14, 0.11], [0, 0.07]], 0, top, depth * 0.5, 14));
    for (const [x, z] of [[-0.06, 0], [0.05, 0.03], [0, -0.05]]) work.add('red velvet', ball(0.042, x, top + 0.125, depth * 0.5 + z, 8));
  } else {
    work.add('china', lathe([[0.06, 0], [0.075, 0.02], [0.126, 0.1], [0.105, 0.19], [0.04, 0.24], [0.055, 0.28], [0.04, 0.275], [0, 0.2]], 0, top, depth * 0.5, 12));
    // Stems and their flowers, leaning out of its neck.
    for (const [x, high, along, stuff] of [[-0.13, 0.33, 0.02, 'linen'], [-0.05, 0.41, -0.02, 'red velvet'], [0.04, 0.35, 0.05, 'blue velvet'], [0.06, 0.42, -0.03, 'linen'], [0.14, 0.33, 0, 'red velvet']] as const) {
      const [from, to] = [new THREE.Vector3(x * 0.15, top + 0.25, depth * 0.5), new THREE.Vector3(x, top + high - 0.02, depth * 0.5 + along)];
      const way = to.clone().sub(from);
      work.add('green velvet', new THREE.ConeGeometry(0.02, way.length(), 4).rotateX(Math.PI).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2));
      work.add(stuff, new THREE.SphereGeometry(0.033, 6, 4).translate(to.x, to.y, to.z));
    }
    work.book(-width * 0.32, top, depth * 0.5, 0.3, 'green velvet');
  }
  return work;
}

export function vanity({ width, height, design, timber }: Order): Joinery {
  const work = new Joinery();
  const [deep, top] = [0.48, 0.75];
  work.legs(timber, width - 0.04, deep - 0.04, top - 0.18, deep / 2, 0.05, 0);
  work.solid(timber, box(width - 0.03, 0.16, deep - 0.03, 0, top - 0.11, deep / 2)).solid(timber, box(width, 0.035, deep, 0, top - 0.018, deep / 2));
  for (const x of [-1, 0, 1]) drawers(work, timber, { x: x * (width - 0.05) / 3, width: (width - 0.05) / 3, from: top - 0.18, to: top - 0.04, count: 1, front: deep - 0.015 });
  work.solid('linen', box(width * 0.5, 0.004, deep * 0.6, 0, top + 0.002, deep * 0.55));
  // The mirror, in a gilt frame between two posts.
  const isRound = design === 'Round mirror';
  const [middle, half] = [top + (height - top) * 0.52, (height - top) * 0.44];
  const line = Array.from({ length: 24 }, (_, k) => {
    const angle = (k / 24) * Math.PI * 2;
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    // Round, or square below with a round head.
    return isRound || y > 0 ? new THREE.Vector2(x * half * (isRound ? 1 : 0.82), y * half) : new THREE.Vector2(Math.sign(x) * Math.min(1, Math.abs(x) * 1.6) * half * 0.82, Math.max(-1, y * 1.6) * half);
  });
  const face = (grow: number) => new THREE.ShapeGeometry(new THREE.Shape(line.map((p) => p.clone().multiplyScalar(grow))));
  work.picture('mirror', face(0.92).translate(0, middle, 0.1)).add('gilding', face(1.04).translate(0, middle, 0.092)).solid(timber, face(1.02).rotateY(Math.PI).translate(0, middle, 0.08));
  for (const side of [-1, 1]) {
    work.add(timber, lathe([[0.03, 0], [0.018, 0.04], [0.022, half], [0.014, half * 1.2], [0.022, half * 1.3], [0, half * 1.36]], side * (half * (isRound ? 1.04 : 0.86) + 0.035), top, 0.09, 8));
    work.add('gilding', ball(0.016, side * half * (isRound ? 1.05 : 0.88), middle, 0.095, 6), true);
  }
  // A comb, a low jar, a pincushion and a dish with a puff in it: no bottle and no box, which are there to be taken (docs/FURNITURE.md, *No doubles*).
  work.add('china', lathe([[0.04, 0], [0.05, 0.015], [0.05, 0.035], [0.03, 0.045], [0.01, 0.055], [0, 0.055]], width * 0.34, top, deep * 0.5, 10));
  work.add('red velvet', ball(0.04, width * 0.24, top + 0.018, deep * 0.36, 8));
  work.add('china', lathe([[0.04, 0], [0.075, 0.02], [0.082, 0.032], [0.07, 0.026], [0, 0.015]], -width * 0.33, top, deep * 0.45, 12));
  work.add('linen', ball(0.035, -width * 0.33, top + 0.04, deep * 0.45, 7));
  work.solid('ivory', box(0.14, 0.008, 0.045, 0.05, top + 0.008, deep * 0.72), true);
  work.stool(0, 0.72, 'red', timber, 0.45);
  return work;
}
