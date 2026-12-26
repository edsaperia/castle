// What is planted in the castle's gardens: flower beds, knot gardens, roses, arbours and topiary, as plain shapes with the
// name of their material, like the pieces of stone in `garden.ts`. Flowers are upright cards with a picture (`flowers.ts`).
import * as THREE from 'three';
import type { GardenModel } from '../gardenFitting';
import { flowerBox, type FlowerTile } from '../materials/flowers';
import { hash01 } from '../materials/noise';
import { bar, box } from './parts';
import type { GardenShapes, Shapes } from './garden';

type Flat = readonly [x: number, z: number];

/** Quads that show one of the flower pictures. They are all lit from above, as the ground they stand on is. */
class Cards {
  private readonly positions: number[] = [];
  private readonly uvs: number[] = [];

  quad(tile: FlowerTile, corners: readonly (readonly [number, number, number])[]) {
    const [u, v, w, h] = flowerBox(tile);
    const spots = [[u, v], [u + w, v], [u + w, v + h], [u, v + h]];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      this.positions.push(...corners[k]);
      this.uvs.push(...spots[k]);
    }
  }

  /** A plant as two cards that cross. */
  plant(tile: FlowerTile, x: number, z: number, wide: number, high: number, turn: number, cards = 2) {
    for (let k = 0; k < cards; k++) {
      const angle = turn + (k * Math.PI) / cards;
      const [dx, dz] = [(Math.cos(angle) * wide) / 2, (Math.sin(angle) * wide) / 2];
      this.quad(tile, [[x - dx, 0, z - dz], [x + dx, 0, z + dz], [x + dx, high, z + dz], [x - dx, high, z - dz]]);
    }
  }

  /** The ground of a bed, in squares of about one picture each. */
  ground(width: number, depth: number, y: number) {
    const [across, down] = [Math.max(1, Math.round(width / 0.9)), Math.max(1, Math.round(depth / 0.9))];
    for (let i = 0; i < across; i++) {
      for (let j = 0; j < down; j++) {
        const [x0, x1, z0, z1] = [(i / across - 0.5) * width, ((i + 1) / across - 0.5) * width, (j / down - 0.5) * depth, ((j + 1) / down - 0.5) * depth];
        this.quad('bed', [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]]);
      }
    }
  }

  finish(): THREE.BufferGeometry {
    const count = this.positions.length / 3;
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
      .setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: count * 3 }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3))
      .setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
  }
}

/** A clipped hedge along a line of places, upright and square but for its softened top. */
export function hedgeAlong(line: readonly Flat[], wide: number, high: number, isClosed = false): THREE.BufferGeometry {
  const profile = [[-0.5, 0], [-0.47, 0.8], [-0.34, 1], [0.34, 1], [0.47, 0.8], [0.5, 0]] as const;
  const [positions, index]: [number[], number[]] = [[], []];
  const count = line.length;
  const way = (a: Flat, b: Flat): Flat => { const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / long, (b[1] - a[1]) / long]; };
  line.forEach((at, i) => {
    const before = i > 0 || isClosed ? way(line[(i + count - 1) % count], at) : way(at, line[1]);
    const after = i + 1 < count || isClosed ? way(at, line[(i + 1) % count]) : before;
    // Mitred where it turns, but never drawn out to a long point.
    const [nx, nz] = [-(before[1] + after[1]), before[0] + after[0]];
    const size = Math.max(1.2, nx * nx + nz * nz) / 2;
    for (const [side, up] of profile) positions.push(at[0] + (nx / size) * side * wide, up * high * (1 + 0.03 * Math.sin(at[0] * 7 + at[1] * 5)), at[1] + (nz / size) * side * wide);
  });
  const ring = profile.length;
  for (let i = 0; i < (isClosed ? count : count - 1); i++) {
    for (let k = 0; k + 1 < ring; k++) {
      const [a, b] = [i * ring + k, ((i + 1) % count) * ring + k];
      index.push(a, b + 1, b, a, a + 1, b + 1);
    }
  }
  if (!isClosed) for (const [first, isEnd] of [[0, false], [(count - 1) * ring, true]] as const) for (let k = 1; k + 1 < ring; k++) index.push(...(isEnd ? [first, first + k, first + k + 1] : [first, first + k + 1, first + k]));
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)).setIndex(index);
  // Its corners stay soft: a hedge has no edges.
  geometry.computeVertexNormals();
  return geometry;
}

const square = (x: number, z: number): Flat[] => [[-x, -z], [x, -z], [x, z], [-x, z]];
const ringOf = (radius: number, count: number): Flat[] => Array.from({ length: count }, (_, k) => [Math.cos((k / count) * 2 * Math.PI) * radius, Math.sin((k / count) * 2 * Math.PI) * radius]);

/** How flowers stand in a bed: rows from the edge in, of the plants named, the tallest in the middle. */
const PLANTINGS: readonly (readonly [edge: FlowerTile, field: FlowerTile, middle: FlowerTile])[] = [
  ['edging', 'bright', 'tall'], ['edging', 'cool', 'tall'], ['cool', 'bright', 'tall'], ['edging', 'pink roses', 'white roses'],
];
const HIGH: Record<Exclude<FlowerTile, 'bed' | 'climbing roses'>, number> = { bright: 0.25, cool: 0.23, tall: 0.42, edging: 0.17, 'pink roses': 0.4, 'white roses': 0.45 };
const APART = 0.21;

function plantUp(cards: Cards, width: number, depth: number, version: number, isPlanted: (x: number, z: number) => boolean = () => true) {
  const [edge, field, middle] = PLANTINGS[version % PLANTINGS.length];
  const [across, down] = [Math.max(1, Math.round(width / APART)), Math.max(1, Math.round(depth / APART))];
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < down; j++) {
      const n = i * 57 + j;
      const [x, z] = [((i + 0.5) / across - 0.5) * width + (hash01(n, version) - 0.5) * 0.08, ((j + 0.5) / down - 0.5) * depth + (hash01(n, version + 9) - 0.5) * 0.08];
      if (!isPlanted(x, z)) continue;
      const rim = Math.min(i, j, across - 1 - i, down - 1 - j) / Math.max(1, (Math.min(across, down) - 1) / 2);
      const tile = (rim < 0.2 ? edge : rim < 0.72 ? field : middle) as keyof typeof HIGH;
      // Roses are bushes: there is one to every other place.
      if (tile.endsWith('roses') && (i + j) % 2) continue;
      const high = HIGH[tile] * (0.85 + 0.3 * hash01(n, version + 4));
      cards.plant(tile, x, z, high * (tile === 'tall' ? 0.85 : 1.3), high, hash01(n, 7) * Math.PI);
    }
  }
}

/** A bed edged with box or stone. `Open` ones stand on ground that is bare already. */
export function flowerBed(shapes: Shapes, { width, height: depth, design = 'Box', version = 0 }: GardenModel): GardenShapes {
  const cards = new Cards();
  const [edging, isOpen] = [design.split(', ')[0], design.endsWith('open')];
  const rim = edging === 'Stone' ? 0.07 : 0.1;
  if (!isOpen) cards.ground(width - rim, depth - rim, 0.022);
  if (edging === 'Stone') {
    for (const side of [-1, 1]) shapes.stone(box(width, 0.09, rim, 0, 0.045, side * (depth - rim) / 2), box(rim, 0.09, depth - 2 * rim, side * (width - rim) / 2, 0.045, 0));
  } else shapes.add('Box hedge', hedgeAlong(square((width - rim) / 2, (depth - rim) / 2), rim, 0.12, true));
  plantUp(cards, width - 2 * rim - 0.08, depth - 2 * rim - 0.08, version);
  return shapes.add('Flowers', cards.finish()).finish();
}

/** Low hedges in a pattern that is the same on all four sides, with flowers in the spaces between, and topiary in the middle. */
export function knotGarden(shapes: Shapes, { width, design = 'Diamond', version = 0 }: GardenModel): GardenShapes {
  const cards = new Cards();
  const [pattern, isOpen] = [design.split(', ')[0], design.endsWith('open')];
  const half = width / 2 - 0.06;
  const [thick, high] = [0.12, 0.17];
  const lines: Flat[][] = [square(half, half)];
  if (pattern === 'Diamond') lines.push([[0, -half * 0.94], [half * 0.94, 0], [0, half * 0.94], [-half * 0.94, 0]], square(half * 0.4, half * 0.4));
  else if (pattern === 'Rings') lines.push(ringOf(half * 0.9, 32), ringOf(half * 0.42, 18));
  else {
    // Four squares round a ring, each set back from its corner.
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) lines.push(square(half * 0.33, half * 0.33).map(([a, b]) => [a + x * half * 0.52, b + z * half * 0.52]));
    lines.push(ringOf(half * 0.2, 12));
  }
  for (const line of lines) shapes.add('Box hedge', hedgeAlong(line, thick, high, true));
  if (!isOpen) cards.ground(width - 0.1, width - 0.1, 0.02);
  /** How far a place is from the nearest hedge. */
  const clear = (x: number, z: number) => Math.min(...lines.map((line) => Math.min(...line.map((a, i) => {
    const b = line[(i + 1) % line.length];
    const [ex, ez] = [b[0] - a[0], b[1] - a[1]];
    const share = Math.min(1, Math.max(0, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez)));
    return Math.hypot(x - a[0] - ex * share, z - a[1] - ez * share);
  }))));
  const fields: readonly (keyof typeof HIGH)[] = version % 2 ? ['cool', 'edging', 'bright'] : ['bright', 'cool', 'edging'];
  const steps = Math.round(width / APART);
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < steps; j++) {
      const [x, z] = [((i + 0.5) / steps - 0.5) * width, ((j + 0.5) / steps - 0.5) * width];
      if (clear(x, z) < thick / 2 + 0.07 || Math.hypot(x, z) < half * 0.17) continue;
      // The same flower in each space of the pattern and in those like it.
      const out = Math.hypot(x, z) / half;
      const tile = fields[pattern === 'Diamond' ? (Math.abs(x) + Math.abs(z) > half * 0.94 ? 0 : Math.max(Math.abs(x), Math.abs(z)) > half * 0.4 ? 1 : 2) : out > 0.9 ? 0 : out > 0.42 ? 1 : 2];
      const tall = HIGH[tile] * 0.85;
      cards.plant(tile, x, z, tall * 1.3, tall, hash01(i * 57 + j, version) * Math.PI);
    }
  }
  shapes.add('Flowers', cards.finish());
  return shapes.add('Box hedge', clipped({ width: half * 0.3, height: half * 0.62 }, version % 2 ? 'Ball' : 'Cone')).finish();
}

/** A bush of roses, taller than it is wide, of leaves and flowers all through. */
export function roseBush(shapes: Shapes, { width: w, height: h, design = 'Pink' }: GardenModel): GardenShapes {
  const cards = new Cards();
  const tile = design === 'White' ? 'white roses' : 'pink roses';
  cards.plant(tile, 0, 0, w, h, 0.3, 3);
  for (let k = 0; k < 4; k++) {
    const angle = k * 1.57 + 0.5;
    cards.plant(tile, Math.cos(angle) * w * 0.2, Math.sin(angle) * w * 0.2, w * 0.62, h * (0.6 + 0.08 * k), angle + 1.2, 2);
  }
  return shapes.add('Flowers', cards.finish()).finish();
}

/** A square stick between two places, in an upright plane across the path. */
const stick = ([ax, ay]: readonly [number, number], [bx, by]: readonly [number, number], thick: number, z: number) =>
  box(Math.hypot(bx - ax, by - ay) + thick * 0.3, thick, thick).rotateZ(Math.atan2(by - ay, bx - ax)).translate((ax + bx) / 2, (ay + by) / 2, z);

/** Posts and hoops of timber over a path, with roses up them and over. One walks through it along z. */
export const ARBOUR = { post: 0.05, deep: 0.5, /** How far its posts go into the ground, which may lean. */ footing: 0.15 };
export function roseArbour(shapes: Shapes, { width: w, height: h }: GardenModel): GardenShapes {
  const cards = new Cards();
  const { post, deep } = ARBOUR;
  const half = (w - post) / 2;
  const spring = h - half;
  const hoop = Array.from({ length: 9 }, (_, k): readonly [number, number] => [-Math.cos((k / 8) * Math.PI) * half, spring + Math.sin((k / 8) * Math.PI) * half]);
  for (const z of [-deep / 2, deep / 2]) {
    for (const side of [-1, 1]) shapes.add('Rough timber', box(post, spring + ARBOUR.footing, post, side * half, (spring - ARBOUR.footing) / 2, z));
    hoop.slice(1).forEach(([x, y], k) => shapes.add('Rough timber', stick(hoop[k], [x, y], post * 0.8, z)));
  }
  for (const [x, y] of [...hoop.filter((_, k) => k % 2 === 0), [-half, spring * 0.5], [half, spring * 0.5]] as const) shapes.add('Rough timber', box(post * 0.6, post * 0.6, deep, x, y, 0));
  // Roses on the outside of both sides, and laid over the top.
  for (const side of [-1, 1]) {
    for (const out of [0.015, 0.05]) {
      const x = side * (half + post / 2 + out);
      cards.quad('climbing roses', [[x, 0, side * deep * 0.62], [x, 0, -side * deep * 0.62], [x, spring * 1.08, -side * deep * 0.62], [x, spring * 1.08, side * deep * 0.62]]);
    }
  }
  const lay = (k: number, z: number): [number, number, number] => { const [x, y] = hoop[k]; return [x * 1.1, spring + (y - spring) * 1.1 + 0.03, z]; };
  for (let k = 0; k < 8; k += 2) cards.quad(k % 4 ? 'climbing roses' : 'pink roses', [lay(k, deep * 0.6), lay(k + 2, deep * 0.6), lay(k + 2, -deep * 0.6), lay(k, -deep * 0.6)]);
  // And bunches of them that face whoever walks up to it.
  hoop.forEach(([x, y], k) => {
    for (const side of [-1, 1]) {
      const [size, z, high] = [0.34 + 0.1 * hash01(k, side + 2), side * (deep / 2 + 0.03), y - 0.12];
      cards.quad(k % 3 ? 'pink roses' : 'white roses', [[x - (side * size) / 2, high, z], [x + (side * size) / 2, high, z], [x + (side * size) / 2, high + size * 0.8, z], [x - (side * size) / 2, high + size * 0.8, z]]);
    }
  });
  return shapes.add('Flowers', cards.finish()).finish();
}

/** A shape clipped out of yew, from how wide it is at each height and angle. */
function lathe(sides: number, rows: number, radius: (angle: number, up: number) => number, high: number): THREE.BufferGeometry {
  const [positions, index]: [number[], number[]] = [[], []];
  for (let j = 0; j <= rows; j++) {
    for (let k = 0; k < sides; k++) {
      const angle = (k / sides) * 2 * Math.PI;
      const r = radius(angle, j / rows) * (1 + 0.02 * Math.sin(k * 2.7 + j * 1.9));
      positions.push(Math.sin(angle) * r, (j / rows) * high, Math.cos(angle) * r);
      const [a, b] = [j * sides + k, j * sides + ((k + 1) % sides)];
      if (j < rows) index.push(a, b, b + sides, a, b + sides, a + sides);
    }
  }
  const top = positions.length / 3;
  positions.push(0, high, 0);
  for (let k = 0; k < sides; k++) index.push(rows * sides + k, rows * sides + ((k + 1) % sides), top);
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)).setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function clipped({ width: w, height: h }: Pick<GardenModel, 'width' | 'height'>, design: string): THREE.BufferGeometry {
  const r = w / 2;
  // How round each thing is where it is cut: a circle's own line.
  const orb = (up: number) => Math.sqrt(Math.max(0, 1 - (2 * up - 1) ** 2));
  switch (design) {
    case 'Ball': return lathe(12, 8, (_, up) => r * Math.max(up < 0.1 ? 0.3 : 0.04, orb(up)), Math.min(h, w * 1.05));
    case 'Spiral': return lathe(12, 18, (angle, up) => r * (1.02 - up * 0.92) * (1 - 0.42 * Math.max(0, Math.cos(angle - up * 6.5 * Math.PI)) ** 1.5), h);
    case 'Tiers': return lathe(10, 21, (_, up) => {
      // Three drums, each narrower than the one below it, on a bare stem.
      const [tier, within] = [Math.min(2, Math.floor(up * 3)), (up * 3) % 1];
      return up >= 1 ? 0.01 : within > 0.72 ? r * 0.16 : r * (1 - tier * 0.27) * (within < 0.12 ? 0.86 : within > 0.6 ? 0.8 : 1);
    }, h);
    default: return lathe(12, 7, (_, up) => r * (up < 0.05 ? 0.9 : 1.04 - up), h);
  }
}

export function topiary(shapes: Shapes, model: GardenModel): GardenShapes {
  const { width: w, height: h, design = 'Cone' } = model;
  if (design !== 'Peacock') return shapes.add('Box hedge', clipped(model, design)).finish();
  // A bird on a clipped drum, seen from the side: its neck up, and its long tail down behind it.
  const drum = h * 0.45;
  const egg = (x: number, y: number, a: number, b: number, c: number, lean = 0) => new THREE.SphereGeometry(1, 12, 8).scale(a, b, c).rotateZ(lean).translate(x, y, 0);
  shapes.add('Box hedge', lathe(12, 4, (_, up) => w * 0.42 * (up > 0.9 ? 0.86 : 1), drum), egg(0, drum + h * 0.15, w * 0.34, h * 0.13, w * 0.21, 0.2),
    // Neck, head and beak.
    bar([[0.2, 0.17], [0.33, 0.3], [0.31, 0.42], [0.36, 0.47]].map(([x, y]) => new THREE.Vector3(x * w, drum + h * y, 0)), w * 0.075, 8), egg(w * 0.37, drum + h * 0.48, w * 0.1, h * 0.05, w * 0.085),
    new THREE.ConeGeometry(w * 0.035, w * 0.13, 5).rotateZ(-Math.PI / 2).translate(w * 0.5, drum + h * 0.475, 0),
    egg(-w * 0.5, drum + h * 0.07, w * 0.44, h * 0.075, w * 0.24, 0.42), egg(-w * 0.78, drum - h * 0.06, w * 0.24, h * 0.06, w * 0.3, 0.6));
  return shapes.finish();
}

