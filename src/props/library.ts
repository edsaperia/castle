// What a library has: tall cases of books, one with a ladder on wheels, and a table to read at.
import * as THREE from 'three';
import { box, Joinery, rod, type Order, type Timber } from './furnitureWork';

/** A case of books from the floor to its cornice, its back at z = 0. */
function shelves(work: Joinery, width: number, deep: number, height: number, timber: Timber, hasScrolls: boolean): void {
  const [plinth, cornice] = [0.14, 0.13];
  work.solid(timber, box(width - 0.03, plinth, deep - 0.02, 0, plinth / 2, (deep - 0.02) / 2)).solid('soot', box(width - 0.06, height - plinth - cornice, 0.02, 0, (height + plinth - cornice) / 2, 0.012));
  work.solid(timber, box(width, 0.06, deep, 0, height - 0.03, deep / 2)).solid(timber, box(width - 0.04, cornice - 0.06, deep - 0.03, 0, height - 0.06 - (cornice - 0.06) / 2, (deep - 0.03) / 2));
  const bays = Math.max(1, Math.round(width / 0.72));
  const bay = (width - 0.05) / bays;
  for (let k = 0; k <= bays; k++) {
    const x = -width / 2 + 0.025 + k * bay;
    const move = k === 0 ? 0.005 : k === bays ? -0.005 : 0;
    work.solid(timber, box(0.04, height - plinth - cornice, deep - 0.03, x + move, (height + plinth - cornice) / 2, (deep - 0.03) / 2));
    work.solid('gilding', box(0.014, height - plinth - cornice - 0.1, 0.006, x + move, (height + plinth - cornice) / 2, deep - 0.027), true);
  }
  const rows = 6;
  const step = (height - plinth - cornice) / rows;
  for (let r = 0; r < rows; r++) {
    const y = plinth + r * step;
    work.solid(timber, box(width - 0.06, 0.025, deep - 0.04, 0, y + 0.0125, (deep - 0.04) / 2));
    for (let k = 0; k < bays; k++) {
      const [left, wide] = [-width / 2 + 0.025 + k * bay + 0.025, bay - 0.05];
      const roll = (k * 3 + r * 5) % 7;
      if (hasScrolls && (roll === 2)) {
        // Rolled charts, their ends out.
        const count = Math.floor(wide / 0.085);
        for (let n = 0; n < count * 2 - 1; n++) {
          const up = n >= count;
          const x = left + ((up ? n - count + 1 : n + 0.5) / count) * wide;
          work.add('page', new THREE.CylinderGeometry(0.036, 0.036, 0.27, 5, 1, true).rotateX(Math.PI / 2).translate(x, y + 0.06 + (up ? 0.062 : 0), 0.16));
          work.solid('leather', new THREE.CircleGeometry(0.028, 5).translate(x, y + 0.06 + (up ? 0.062 : 0), 0.28));
        }
        continue;
      }
      // A row of books, sometimes with a gap at its end where some lie flat.
      const share = roll === 0 || roll === 4 ? 0.62 : 1;
      const high = step - 0.055 - 0.03 * (roll % 3);
      work.picture('books', box(wide * share, high, 0.2, left + (wide * share) / 2, y + 0.025 + high / 2, 0.02 + 0.1 + 0.12 * (deep > 0.3 ? 0.4 : 0)));
      if (share < 1) for (let n = 0; n < 3; n++) work.book(left + wide * 0.82, y + 0.026 + n * 0.046, 0.15, 0.1 * (n - 1), n % 2 ? 'red velvet' : 'leather', 0.95);
    }
  }
}

export function bookcase({ width, depth, height, design, timber }: Order): Joinery {
  const work = new Joinery();
  shelves(work, width, depth, height, timber, design === 'Books and scrolls');
  return work;
}

export function bookcaseAndLadder({ width, depth, height, timber }: Order): Joinery {
  const work = new Joinery();
  const deep = 0.36;
  shelves(work, width, deep, height, timber, false);
  // The rail it hangs from, and the ladder leaning on it with a wheel at each foot.
  const rail = height - 0.3;
  work.add('gilding', new THREE.CylinderGeometry(0.014, 0.014, width - 0.06, 7).rotateZ(Math.PI / 2).translate(0, rail, deep + 0.035));
  for (const side of [-1, 1]) work.add('gilding', new THREE.CylinderGeometry(0.01, 0.01, 0.06, 6).rotateX(Math.PI / 2).translate(side * (width / 2 - 0.12), rail, deep + 0.005));
  const [x, foot, head] = [width * 0.2, depth - 0.048, deep + 0.05];
  const lean = Math.atan2(foot - head, rail);
  const long = Math.hypot(foot - head, rail);
  const ladder = new Joinery();
  for (const side of [-1, 1]) {
    ladder.solid('walnut', box(0.035, long - 0.02, 0.06, side * 0.2, long / 2 + 0.01, 0));
    ladder.add('gilding', new THREE.CylinderGeometry(0.045, 0.045, 0.025, 10).rotateZ(Math.PI / 2).translate(side * 0.235, 0.035, 0));
    ladder.add('gilding', new THREE.TorusGeometry(0.035, 0.009, 4, 8, Math.PI).rotateY(Math.PI / 2).translate(side * 0.2, long, -0.02));
  }
  for (let k = 1; k < 8; k++) ladder.solid('walnut', box(0.38, 0.025, 0.08).rotateX(lean).translate(0, (k / 8) * long, 0));
  return work.take(ladder, new THREE.Matrix4().makeRotationX(-lean).setPosition(x, 0.012, foot)) as Joinery;
}

/** A book open at the middle, on a slope. */
function openBook(work: Joinery, x: number, y: number, z: number, turn: number): void {
  const own = new Joinery();
  own.solid('leather', box(0.44, 0.012, 0.31, 0, 0.006));
  for (const side of [-1, 1]) own.solid('ivory', box(0.2, 0.028, 0.28, side * 0.102, 0.026)).level('page', new THREE.PlaneGeometry(0.19, 0.27).rotateX(-Math.PI / 2).translate(side * 0.102, 0.0415, 0));
  work.take(own, new THREE.Matrix4().makeRotationY(turn).multiply(new THREE.Matrix4().makeRotationX(0.2)).setPosition(x, y + 0.03, z));
}

export function readingTable({ width, depth, design, timber }: Order): Joinery {
  const work = new Joinery();
  const [z, deep, top] = [depth / 2, 0.8, 0.76];
  // Turned legs with a rail between, and a leather top.
  for (const x of [-1, 1]) for (const way of [-1, 1]) work.solid(timber, box(0.09, top - 0.05, 0.09, x * (width / 2 - 0.1), (top - 0.05) / 2, z + way * (deep / 2 - 0.08)));
  work.solid(timber, box(width - 0.2, 0.05, 0.06, 0, 0.16, z)).solid(timber, box(width - 0.1, 0.09, deep - 0.08, 0, top - 0.095, z)).solid(timber, box(width, 0.05, deep, 0, top - 0.025, z));
  work.solid('green velvet', box(width - 0.18, 0.004, deep - 0.18, 0, top + 0.002, z));
  const seats = width > 2 ? [-0.27, 0.27] : [0];
  for (const share of seats) {
    work.chair(share * width, 0.223, Math.PI, 'red', timber).chair(-share * width, depth - 0.223, 0, 'red', timber);
    if (design === 'Open books') {
      openBook(work, share * width, top, z + 0.2, 0.06);
      openBook(work, share * width + 0.03, top, z - 0.2, Math.PI - 0.08);
    }
  }
  if (design === 'Maps') {
    work.level('map', new THREE.PlaneGeometry(1, 0.62).rotateX(-Math.PI / 2).rotateY(0.05).translate(-width * 0.12, top + 0.007, z));
    for (const [x, along, turn] of [[0.3, 0.18, 0.4], [0.33, 0.1, 0.25]] as const) work.add('page', new THREE.CylinderGeometry(0.025, 0.025, 0.46, 8).rotateZ(Math.PI / 2).rotateY(turn).translate(width * x, top + 0.03, z + along));
    work.add('gilding', rod(0.012, top, top + 0.05, { x: -width * 0.3, z: z + 0.2 }));
  }
  for (const [x, k] of [[-0.42, 0], [0.42, 1], [0.06, 2]] as const) for (let n = 0; n < 1 + ((k * 2) % 3); n++) work.book(width * x, top + 0.004 + n * 0.046, z + (k ? -0.02 : 0.05), 0.4 * n + k, k % 2 ? 'blue velvet' : 'leather');
  for (const x of [-0.14, 0.2]) work.candle(width * x, top + 0.004, z, 1.15 - top - 0.004 - 0.13);
  return work;
}
