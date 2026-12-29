import * as THREE from 'three';
import { BENCH, DAIS, fitBanquetTable, fitHighTable, TABLE, TABLE_WIDTH, type Floor, type TableKind } from '../fitting';
import type { MaterialLibrary } from '../materials/library';
import { deriveSeed } from '../materials/noise';
import { createRng, type Rng } from '../rng';
import { metres } from '../scale';
import { addCandle, CANDLE, flame, flameLight } from './candles';
import { at, ball, box, Parts, post, turned } from './parts';

const TABLE_HEIGHT = metres(0.76);
const BENCH_HEIGHT = metres(0.46);
const TOP = metres(0.045);
/** The boards stop this far short of the table's ends, so that a cloth hanging over them is within its length. */
const LIP = metres(0.012);

const plain = (name: string, color: number, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ name, color, roughness, metalness });
/** Brown, so that no jug on the table is a double of the silver or gold there is to take (docs/FURNITURE.md, *No doubles*). */
const CLAY = plain('Clay', 0x7d4c30, 0.8);
const PEWTER = plain('Pewter', 0x9a9c9c, 0.45, 0.4);
const CRUST = plain('Bread', 0xb07a3c, 0.95);
const FRUIT = plain('Fruit', 0x9c2a22, 0.5);
const LINEN = plain('Linen', 0xd8d0bc, 1);
const EGG = plain('Egg', 0xf3ead8, 0.6);
const YOLK = plain('Yolk', 0xf0a51e, 0.5);
const SHEET = Object.assign(plain('Dust sheet', 0xcfc8b8, 1), { side: THREE.DoubleSide });
const MEAT = plain('Chop', 0x7a3b22, 0.7);
const BONE = plain('Bone', 0xe9e0c8, 0.7);
const SPILT = plain('Spilt milk', 0xf4efe2, 0.3);
/** A poor house's (#213): turned bowls for plates, spoons of horn, and linen that was never white. */
const BOWL_WOOD = plain('Turned wood', 0x9c7446, 0.9);
const HORN = plain('Horn', 0xb79a63, 0.5);
const COSY = plain('Egg cosy', 0xb3262e, 1);

/** A beam of timber lying along z, its grain along it, by its middle. */
function lengthwise(parts: Parts, width: number, height: number, length: number, x: number, y: number, z: number, grain = 0): void {
  // Built upright where the grain of the timber should come from, then laid down. The next unit's beam carries its grain on.
  parts.add('Rough timber', box(width, length, height, x + grain, z, 0), new THREE.Matrix4().makeRotationX(Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(-grain, y, 0)));
}
/** A beam of timber lying across x, by its middle. */
function crosswise(parts: Parts, length: number, height: number, depth: number, x: number, y: number, z: number): void {
  parts.add('Rough timber', box(height, length, depth), new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(x, y, z));
}

/** The units of a table or bench along z, from one end to the other: where each starts and how long it is. */
function units(middles: number, end: number): { from: number; to: number; isEnd: boolean; middle: number }[] {
  const half = end + (middles * TABLE.middle) / 2;
  return [
    { from: -half, to: -half + end, isEnd: true, middle: -half + end * 0.5 },
    ...Array.from({ length: middles }, (_, k) => {
      const from = -half + end + k * TABLE.middle;
      return { from, to: from + TABLE.middle, isEnd: false, middle: from + TABLE.middle / 2 };
    }),
    { from: half - end, to: half, isEnd: true, middle: half - end * 0.5 },
  ];
}

/** Boards side by side along each unit, the joints between them open a crack. */
function boards(parts: Parts, count: number, width: number, thick: number, y: number, from: number, to: number, x = 0): void {
  const each = width / count;
  for (let k = 0; k < count; k++) lengthwise(parts, each * 0.985, thick * (1 - (k % 2) * 0.04), to - from, x + (k + 0.5 - count / 2) * each, y - thick / 2, (from + to) / 2, k * 0.31);
}

function addTable(parts: Parts, kind: TableKind, middles: number): void {
  const width = TABLE_WIDTH[kind];
  const under = TABLE_HEIGHT - TOP;
  const isBroad = kind === 'Feasting table';
  for (const { from, to, isEnd, middle } of units(middles, TABLE.end)) {
    const [low, high] = [isEnd && from < 0 ? from + LIP : from, isEnd && to > 0 ? to - LIP : to];
    boards(parts, isBroad ? 5 : 3, width, TOP, TABLE_HEIGHT, low, high);
    if (isBroad) {
      // Fat turned legs in pairs, on feet joined along the floor, under a deep rail.
      const x = width / 2 - metres(0.14);
      const r = metres(0.045);
      const [foot, rail] = [metres(0.09), metres(0.12)];
      const tall = under - rail - foot;
      for (const side of [-1, 1]) {
        parts.add('Rough timber', turned(([
          [1, 0], [1, 0.06], [0.7, 0.1], [1.1, 0.16], [0.75, 0.22], [1.2, 0.34], [1.75, 0.52], [1.6, 0.66], [0.8, 0.78], [1.15, 0.86], [0.8, 0.9], [1.1, 0.95], [1.1, 1],
        ] as const).map(([radius, h]) => [radius * r, h * tall] as const), side * x, foot, middle, 12));
        const [inner, outer] = [isEnd && from < 0 ? middle - r * 1.4 : from, isEnd && to > 0 ? middle + r * 1.4 : to];
        lengthwise(parts, metres(0.09), foot, outer - inner, side * x, foot / 2, (inner + outer) / 2);
        lengthwise(parts, metres(0.035), rail, outer - inner, side * x, under - rail / 2, (inner + outer) / 2, 0.2);
      }
      crosswise(parts, x * 2, metres(0.07), metres(0.07), 0, foot / 2, middle);
      crosswise(parts, x * 2, rail, metres(0.035), 0, under - rail / 2, middle);
    } else {
      // Splayed legs under a crosspiece, and one long rail pinned through them all.
      const lean = 0.2;
      const across = metres(0.075);
      // Leaning, a leg's foot is lower at one corner, which stands on the floor.
      const long = (under - metres(0.07) - across * Math.sin(lean)) / Math.cos(lean);
      for (const side of [-1, 1]) {
        parts.add('Rough timber', box(across, long, metres(0.06)),
          new THREE.Matrix4().makeRotationZ(side * lean).setPosition(side * (width / 2 - metres(0.17)), (under - metres(0.07)) / 2, middle));
      }
      crosswise(parts, width * 0.88, metres(0.08), metres(0.07), 0, under - metres(0.04), middle);
      crosswise(parts, width * 0.62, metres(0.06), metres(0.035), 0, under * 0.42, middle);
      const [inner, outer] = [isEnd && from < 0 ? middle - metres(0.09) : from, isEnd && to > 0 ? middle + metres(0.09) : to];
      lengthwise(parts, metres(0.04), metres(0.09), outer - inner, 0, under * 0.42 + metres(0.07), (inner + outer) / 2);
    }
  }
}

function addBench(parts: Parts, middles: number, x: number): void {
  const { width } = BENCH;
  const thick = metres(0.045);
  for (const { from, to, isEnd, middle } of units(middles, BENCH.end)) {
    boards(parts, 1, width, thick, BENCH_HEIGHT, from, to, x);
    // A shaped plank stands across under each unit, joined by a rail.
    const tall = BENCH_HEIGHT - thick;
    parts.add('Rough timber', box(width * 0.8, tall, metres(0.045), x, tall / 2, middle));
    const [inner, outer] = [isEnd && from < 0 ? middle : from, isEnd && to > 0 ? middle : to];
    lengthwise(parts, metres(0.03), metres(0.09), outer - inner, x, tall - metres(0.06), (inner + outer) / 2, 0.4);
  }
}

/** Where people sit along one side of a table. */
const seatsOf = (middles: number): number[] =>
  middles ? units(middles, TABLE.end).filter(({ isEnd }) => !isEnd).flatMap(({ middle }) => [middle - TABLE.middle / 4, middle + TABLE.middle / 4]) : [0];

/** A plate, a goblet, and sometimes bread, none quite where the next place has them. */
function addPlace(parts: Parts, rng: Rng, x: number, z: number, inward: number, isHumble = false): void {
  const y = TABLE_HEIGHT;
  const [px, pz] = [x + (rng() - 0.5) * metres(0.02), z + (rng() - 0.5) * metres(0.06)];
  if (isHumble) {
    // A wooden bowl, a spoon of horn, a clay cup, and for some a heel of bread.
    const bowl = metres(0.095) * (0.9 + rng() * 0.2);
    parts.addWith(BOWL_WOOD, turned([[0, 0], [0.45, 0], [0.5, 0.1], [0.95, 0.5], [1, 0.66], [0.9, 0.64], [0.6, 0.25], [0, 0.18]].map(([a, h]) => [a * bowl, h * bowl] as const), px, y, pz, 12));
    parts.addWith(HORN, box(metres(0.15), metres(0.008), metres(0.018), px - inward * metres(0.01), y + metres(0.004), pz + metres(0.14)));
    parts.addWith(HORN, ball(metres(0.024), 0, 0, 0).scale(1.3, 0.35, 1).translate(px + inward * metres(0.07), y + metres(0.008), pz + metres(0.14)));
    const cup = metres(0.036);
    parts.addWith(CLAY, turned([[0, 0], [0.85, 0], [1, 0.5], [0.95, 2], [0.8, 2], [0.8, 0.5], [0, 0.4]].map(([a, h]) => [a * cup, h * cup] as const), px + inward * metres(0.12), y, pz - metres(0.12), 9));
    if (rng() < 0.4) parts.addWith(CRUST, new THREE.SphereGeometry(metres(0.05), 8, 6).scale(1, 0.6, 1.2).rotateY(rng() * 3).translate(px + inward * metres(0.13), y + metres(0.028), pz + metres(0.04)));
    return;
  }
  const r = metres(0.115);
  parts.addWith(PEWTER, turned([[0, 0.006], [r * 0.6, 0.006], [r * 0.66, 0.002], [r * 0.7, 0], [r * 0.72, 0.004], [r, 0.011], [r, 0.013], [r * 0.7, 0.007], [0, 0.007]].map(([a, h]) => [a, metres(h * 2)] as const), px, y, pz, 16));
  const cup = metres(0.036) * (0.9 + rng() * 0.25);
  const side = rng() < 0.75 ? 1 : -1;
  const goblet = [[0, 0], [0.9, 0], [0.8, 0.25], [0.25, 0.5], [0.22, 1.5], [0.6, 1.9], [1, 2.6], [1.05, 4], [0.95, 4], [0.85, 2.7], [0, 2.4]].map(([a, h]) => [a * cup, h * cup] as const);
  const cupAt = turned(goblet, px + inward * metres(0.1), y, pz + side * metres(0.13), 10);
  if (rng() < 0.3) parts.addWith(PEWTER, cupAt);
  else parts.add('Wrought iron', cupAt);
  if (rng() < 0.6) {
    const loaf = metres(0.05) * (0.8 + rng() * 0.4);
    parts.addWith(CRUST, new THREE.SphereGeometry(loaf, 10, 8).scale(1, 0.62, 1.3 + rng() * 0.4).rotateY(rng() * 3).translate(px + (rng() - 0.5) * metres(0.05), y + metres(0.012) + loaf * 0.55, pz));
  }
}

/** How large the largest egg of a breakfast is, and the smallest: a goose's; and from one place to the next. In metres. */
const EGGS = { largest: 0.068, smallest: 0.042, cup: 1.1, apart: 0.34 } as const;

/**
 * Breakfast for `count`, one place for each, from the largest to the smallest up one side of the table and down the other:
 * an egg in its cup, under a cosy against the cold. And one egg cup too many: the last is eaten, and its shell is all there is.
 */
function addBreakfast(parts: Parts, rng: Rng, count: number, width: number, half: number): void {
  const y = TABLE_HEIGHT;
  const eats = count + 1;
  const first = Math.ceil(eats / 2);
  // On a short table they sit close, and all of it is smaller.
  const each = Math.min(1, (2 * (half - metres(0.12))) / first / metres(EGGS.apart));
  // And on a long one they sit together, for eight and one to be seen at a glance.
  const along = Math.min(half - metres(0.12), (first * metres(EGGS.apart) * 1.25) / 2);
  for (let k = 0; k < eats; k++) {
    const side = k < first ? 1 : -1;
    const share = k < first ? (k + 0.5) / first : 1 - (k - first + 0.5) / (eats - first);
    const [x, z] = [side * (width / 2 - metres(0.17)), (share * 2 - 1) * along + (rng() - 0.5) * metres(0.03)];
    const isEaten = k === count;
    const r = each * metres(EGGS.largest + ((EGGS.smallest - EGGS.largest) * Math.min(k, count - 1)) / Math.max(1, count - 1));
    const plate = r * 2.1;
    parts.addWith(PEWTER, turned([[0, 0.01], [0.62, 0.01], [0.7, 0], [1, 0.09], [1, 0.12], [0.7, 0.05], [0, 0.04]].map(([a, h]) => [a * plate, h * plate] as const), x, y, z, 14));
    const [foot, cup] = [y + plate * 0.05, r * EGGS.cup];
    parts.addWith(CLAY, turned([[0, 0], [0.75, 0], [0.7, 0.12], [0.3, 0.3], [0.3, 0.55], [0.8, 0.85], [1, 1.45], [0.92, 1.45], [0.6, 0.95], [0, 0.8]].map(([a, h]) => [a * cup, h * cup] as const), x, foot, z, 12));
    const up = foot + cup * 1.55;
    if (isEaten) {
      // The top is off, there is a little left at the bottom, and it lies beside the plate where it was dropped.
      parts.addWith(EGG, new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55).translate(x, up, z));
      parts.addWith(YOLK, new THREE.CircleGeometry(r * 0.86, 12).rotateX(-Math.PI / 2).translate(x, up - r * 0.05, z));
      parts.addWith(EGG, new THREE.SphereGeometry(r * 0.9, 12, 5, 0, Math.PI * 2, 0, Math.PI * 0.45).rotateX(2.6).translate(x - side * plate * 0.9, y + r * 0.55, z + plate * 0.9));
      for (let c = 0; c < 6; c++) parts.addWith(CRUST, ball(metres(0.006 + rng() * 0.005), x + (rng() - 0.5) * plate * 2.6, y + metres(0.006), z + (rng() - 0.5) * plate * 2.6));
    } else {
      parts.addWith(EGG, new THREE.SphereGeometry(r, 12, 9).scale(1, 1.3, 1).translate(x, up, z));
      // A knitted cosy, a tall striped hat with a bobble, so that nobody takes it for an apple.
      const hat = [[1.2, 0], [1.2, 0.55], [1.02, 1.1], [0.8, 1.65], [0.54, 2.2], [0.24, 2.75]] as const;
      for (let ring = 0; ring + 1 < hat.length; ring++) parts.addWith(ring % 2 ? LINEN : COSY, turned([hat[ring], hat[ring + 1]].map(([a, h]) => [a * r, h * r] as const), x, up - r * 0.1, z, 12));
      parts.addWith(LINEN, ball(r * 0.42, x, up + r * 2.85, z));
    }
    // Bread to dip in it, and a spoon.
    parts.addWith(CRUST, box(r * 0.42, r * 0.42, r * 2.2, x + side * plate * 0.55, y + plate * 0.12 + r * 0.21, z - plate * 0.35));
    parts.addWith(PEWTER, box(metres(0.012), metres(0.006), r * 2.6, x, y + metres(0.004), z + plate * 1.3));
  }
}

/** How far across a cloth one of its points is, from -1 to 1 of all of them: with one just on the table's edge, or the wood would come through. */
function overEdge(share: number, points: number, half: number, drop: number): number {
  const edge = 1 - (HANGS * 2) / points;
  const far = Math.abs(share);
  return Math.sign(share) * (far <= edge + 1e-6 ? (far / edge) * half : half + ((far - edge) / (1 - edge)) * drop);
}
/** So many of its rows of points hang down at each side. */
const HANGS = 4;

/** What a dust sheet lies over: half as wide and as long, how high at each place, and how far it hangs down at the sides. */
interface Sheeted { readonly half: readonly [number, number]; readonly high: (x: number, z: number) => number; readonly drop: number; readonly along: number }

/** A dust sheet over what nobody will sit at until spring: it hangs down all round in folds. */
function addSheet(parts: Parts, { half: [w, l], high, drop, along }: Sheeted): void {
  const across = 20;
  const cloth = new THREE.PlaneGeometry(1, 1, across, along);
  const place = cloth.getAttribute('position');
  for (let i = 0; i < place.count; i++) {
    const [s, t] = [overEdge(place.getX(i) * 2, across, w, drop), overEdge(place.getY(i) * 2, along, l, drop)];
    const [overX, overZ] = [Math.max(0, Math.abs(s) - w), Math.max(0, Math.abs(t) - l)];
    const down = Math.max(overX, overZ);
    // Further out the lower it hangs, in folds.
    // Round a corner it goes in one curve, with no fold in its middle: two there would lie on each other.
    const corner = down > 0 ? Math.min(overX, overZ) / down : 0;
    const out = down * (0.1 + 0.12 * (1 - corner) * Math.sin((overX > overZ ? t : s) * 21 + 1.3));
    const [x, z] = [Math.sign(s) * Math.min(Math.abs(s), w), Math.sign(t) * Math.min(Math.abs(t), l)];
    // From wherever it goes over the edge it comes down to the same height.
    const [top, foot] = [high(x, z), high(w, l) - drop];
    place.setXYZ(i, x + (overX > 0 ? (Math.sign(s) * out * overX) / down : 0), top - (down / drop) * (top - foot), z + (overZ > 0 ? (Math.sign(t) * out * overZ) / down : 0));
  }
  cloth.computeVertexNormals();
  // It is laid with its face up.
  if (cloth.getAttribute('normal').getY(Math.floor(place.count / 2)) < 0) { cloth.index!.array.reverse(); cloth.computeVertexNormals(); }
  parts.addWith(SHEET, cloth);
}

/** Over a table, and over whatever was left standing on it. */
function addTableSheet(parts: Parts, rng: Rng, width: number, half: number): void {
  const lumps = Math.max(2, Math.round(half / 0.45));
  const under = Array.from({ length: lumps }, (_, k) => ({ x: (rng() - 0.5) * width * 0.35, z: (((k + 0.5) / lumps) * 2 - 1) * half * 0.86, high: metres(0.09 + rng() * 0.14), wide: metres(0.1 + rng() * 0.07) }));
  const [w, l, drop] = [width / 2 + metres(0.02), half + metres(0.02), metres(0.46)];
  const isOver = (x: number, z: number) => Math.abs(x) >= w - 1e-6 || Math.abs(z) >= l - 1e-6;
  addSheet(parts, {
    half: [w, l], drop, along: 2 * Math.max(12, Math.ceil((l + drop) * 13)),
    high: (x, z) => TABLE_HEIGHT + metres(0.012) + (isOver(x, z) ? 0 : under.reduce((most, one) => Math.max(most, one.high * Math.exp(-((x - one.x) ** 2 + (z - one.z) ** 2) / (2 * one.wide * one.wide))), 0)),
  });
}

/** Over a chair: from its back down over the seat, and to the floor all round. */
function addChairSheet(parts: Parts, isHigh: boolean): void {
  const [seat, back] = [metres(isHigh ? 0.72 : 0.5), metres(isHigh ? 1.53 : 1.04)];
  addSheet(parts, {
    half: [metres(isHigh ? 0.33 : 0.27), metres(0.27)], drop: seat - metres(0.03), along: 24,
    // The back is behind, at -z, and a tall one comes to a point.
    high: (x, z) => {
      const top = back + (isHigh ? metres(0.25) * Math.max(0, 1 - Math.abs(x) / metres(0.26)) : 0);
      return seat + (top - seat) * (1 - THREE.MathUtils.smoothstep(z, metres(-0.17), metres(0.02)));
    },
  });
}

/**
 * Breakfast for `count` as they got up from it, all at once: a chop at each place with a bite out of it or only its bone, and
 * a cup, that some of them knocked over. And one plate, at the end, that is licked quite clean.
 */
function addLeftBreakfast(parts: Parts, rng: Rng, count: number, width: number, half: number): void {
  const y = TABLE_HEIGHT;
  const first = Math.ceil(count / 2);
  const apart = Math.min(metres(0.5), (2 * (half - metres(0.2))) / first);
  for (let k = 0; k < count; k++) {
    const side = k < first ? 1 : -1;
    const inRow = k < first ? k : k - first;
    const [x, z] = [side * (width / 2 - metres(0.19)), (inRow - ((k < first ? first : count - first) - 1) / 2) * apart + (rng() - 0.5) * metres(0.05)];
    const r = metres(0.135);
    const isLicked = k === count - 1;
    const turn = rng() * 6;
    const lay = (material: THREE.Material, shape: THREE.BufferGeometry) => parts.addWith(material, shape.rotateY(turn).translate(x, y + metres(0.022), z));
    parts.addWith(PEWTER, turned([[0, 0.01], [0.62, 0.01], [0.7, 0], [1, 0.12], [1, 0.15], [0.7, 0.05], [0, 0.04]].map(([a, h]) => [a * r, h * r] as const), x, y, z, 16));
    if (!isLicked) {
      const isBare = k % 3 === 1;
      // The bone, a knob at each end, and round it what is left.
      lay(BONE, new THREE.CylinderGeometry(metres(0.011), metres(0.011), metres(0.17), 7).rotateX(Math.PI / 2));
      for (const end of [-1, 1]) for (const knob of [-1, 1]) lay(BONE, ball(metres(0.016), knob * metres(0.012), 0, end * metres(0.085)));
      if (!isBare) {
        // Bitten into: a round of it is gone at one side.
        const chop = new THREE.Shape();
        chop.absarc(0, 0, r * 0.52, 0.5, Math.PI * 2 - 0.5, false);
        chop.absarc(r * 0.5, 0, r * 0.25, -1.7, 1.7, true);
        lay(MEAT, new THREE.ExtrudeGeometry(chop, { depth: metres(0.022), bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, -metres(0.008), -metres(0.03)));
      }
      for (let c = 0; c < 5; c++) parts.addWith(CRUST, ball(metres(0.005 + rng() * 0.006), x + (rng() - 0.5) * r * 2.8, y + metres(0.005), z + (rng() - 0.5) * r * 2.8));
    }
    // A mug beside it: every third is over, and what was in it has run to the table's edge.
    const mug = () => turned([[0, 0], [1, 0], [1.05, 0.1], [0.95, 2.1], [0.85, 2.1], [0.85, 0.2], [0, 0.2]].map(([a, h]) => [a * metres(0.042), h * metres(0.042)] as const), 0, 0, 0, 12);
    const [mx, mz] = [x - side * metres(0.13), z + metres(0.17)];
    if (k % 3 !== 0) parts.addWith(CLAY, mug().translate(mx, y, mz));
    else {
      parts.addWith(CLAY, mug().rotateZ(-side * (Math.PI / 2)).translate(mx, y + metres(0.043), mz));
      const end = side * (width / 2) - side * metres(0.01);
      const from = mx + side * metres(0.09);
      parts.addWith(SPILT, new THREE.CylinderGeometry(0.5, 0.5, metres(0.004), 18).scale(Math.abs(end - from), 1, metres(0.12)).translate((from + end) / 2, y + metres(0.003), mz));
    }
    // A crust with a bite out of it, here and there on the table rather than the plate.
    if (k % 2) parts.addWith(CRUST, new THREE.SphereGeometry(metres(0.045), 10, 6, 0.6, Math.PI * 1.5).scale(1, 0.6, 1.3).rotateY(turn).translate(x + (rng() - 0.5) * metres(0.1), y + metres(0.027), z - metres(0.19)));
  }
}

/** What stands in the middle of the table between two candles. */
function addDish(parts: Parts, rng: Rng, x: number, z: number, isBreakfast = false, isHumble = false): void {
  const plate = isHumble ? BOWL_WOOD : PEWTER;
  const y = TABLE_HEIGHT + metres(0.004);
  // No fruit at breakfast.
  const chance = isBreakfast ? 0.4 + rng() * 0.6 : rng();
  if (chance < 0.4) {
    // A bowl of fruit.
    const r = metres(0.13);
    parts.addWith(plate, turned([[0, 0], [0.5, 0], [0.45, 0.12], [0.9, 0.35], [1, 0.55], [0.94, 0.55], [0.8, 0.36], [0, 0.2]].map(([a, h]) => [a * r, h * r] as const), x, y, z, 16));
    for (let k = 0; k < 7; k++) {
      const angle = k * 1.05 + rng();
      const out = k < 6 ? r * 0.55 : 0;
      parts.addWith(FRUIT, ball(metres(0.038), x + Math.cos(angle) * out, y + r * (k < 6 ? 0.58 : 0.9), z + Math.sin(angle) * out));
    }
  } else if (chance < 0.75) {
    // A jug.
    const r = metres(0.065);
    parts.addWith(CLAY, turned([[0, 0], [0.8, 0], [0.75, 0.2], [1, 0.9], [0.95, 1.5], [0.55, 2.2], [0.5, 2.7], [0.68, 3.1], [0.6, 3.1], [0.4, 2.7], [0, 2.5]].map(([a, h]) => [a * r, h * r] as const), x, y, z, 14));
    parts.addWith(CLAY, new THREE.TorusGeometry(r * 0.75, r * 0.13, 6, 14, Math.PI * 1.1).rotateZ(-Math.PI * 0.55).rotateY(rng() * 6).translate(x, y + r * 1.75, z));
  } else {
    // A long platter with a loaf.
    parts.addWith(plate, new THREE.CylinderGeometry(metres(0.12), metres(0.09), metres(0.015), 16).scale(0.8, 1, 1.5).translate(x, y + metres(0.0075), z));
    parts.addWith(CRUST, new THREE.SphereGeometry(metres(0.07), 12, 8).scale(1, 0.75, 1.9).translate(x, y + metres(0.05), z));
  }
}

/** Dresses a table: a cloth down its middle that hangs over both ends, places, dishes and candles. Returns where the flames stand. */
function addDressing(parts: Parts, kind: TableKind, middles: number, rng: Rng, sides: readonly number[], breakfasts?: number, isLeft = false, isHumble = false): THREE.Vector3[] {
  const width = TABLE_WIDTH[kind];
  const half = TABLE.end + (middles * TABLE.middle) / 2;
  const cloth = width * 0.3;
  const thin = metres(0.004);
  // Bare boards, scrubbed, where there is no cloth to spare.
  if (!isHumble) parts.add('Tapestry', box(cloth, thin, half * 2 - LIP, 0, TABLE_HEIGHT + thin / 2));
  if (!isHumble) for (const end of [-1, 1]) {
    parts.add('Tapestry', box(cloth, metres(0.3), LIP * 0.6, 0, TABLE_HEIGHT - metres(0.15) + thin, end * (half - LIP * 0.4)));
    parts.add('Gilding', box(cloth, metres(0.02), LIP * 0.8, 0, TABLE_HEIGHT - metres(0.3) + thin, end * (half - LIP * 0.4)));
  }
  if (breakfasts && isLeft) addLeftBreakfast(parts, rng, breakfasts, width, half);
  else if (breakfasts) addBreakfast(parts, rng, breakfasts, width, half);
  else for (const side of sides) for (const z of seatsOf(middles)) addPlace(parts, rng, side * (width / 2 - metres(0.15)), z, -side, isHumble);
  const inMiddles = units(middles, TABLE.end).filter(({ isEnd }) => !isEnd);
  // Dishes go on the joints between units, candles on the middle of each.
  for (const { from } of inMiddles.slice(1)) addDish(parts, rng, 0, from, breakfasts !== undefined, isHumble);
  const spots = middles ? inMiddles.map(({ middle }) => middle) : [TABLE.end * 0.55];
  return spots.map((z) => {
    const tall = metres(0.1) + rng() * metres(0.05);
    const s = 0.8;
    if (isHumble) {
      // Tallow, in a clay dish.
      parts.addWith(CLAY, turned([[0, 0], [0.04, 0], [0.07, 0.02], [0.065, 0.022], [0, 0.012]].map(([r, h]) => [metres(r), metres(h)] as const), 0, TABLE_HEIGHT, z, 9));
      return addCandle(parts, 'Wrought iron', 0, TABLE_HEIGHT + metres(0.012), z, s, tall);
    }
    parts.add('Gilding', turned([[0, 0], [0.055, 0], [0.05, 0.012], [0.016, 0.03], [0.012, 0.07], [0.02, 0.085], [0.012, 0.1], [0.012, 0.15], [0, 0.15]].map(([r, h]) => [metres(r), metres(h)] as const), 0, TABLE_HEIGHT + thin, z, 12));
    return addCandle(parts, 'Gilding', 0, TABLE_HEIGHT + thin + metres(0.15), z, s, tall);
  });
}

function addFlames(group: THREE.Group, flames: readonly THREE.Vector3[], isLamp: boolean): void {
  for (const place of flames) group.add(flame(CANDLE.flame * 0.9, place));
  // One lamp for the whole table: each more would cost every material in the castle.
  if (isLamp && flames.length) group.add(flameLight(0.5 + 0.12 * flames.length, metres(7), at(0, TABLE_HEIGHT + metres(0.45), 0)));
}

export interface TableOptions {
  kind?: TableKind;
  /** Whether it is laid with a cloth, places, dishes and candles. */
  isDressed?: boolean;
  /** Whether its candles light the room, with one lamp for the whole table. */
  isLamp?: boolean;
  /** Without benches it takes chairs, or none. */
  hasBenches?: boolean;
  seed?: number;
  /** Laid for so many to come in to breakfast, in place of a dinner. */
  breakfasts?: number;
  /** And got up from again in haste. */
  isLeft?: boolean;
  /** Under a dust sheet, with nothing laid. */
  isPutUp?: boolean;
  /** With bare boards, wooden bowls, horn spoons and clay cups. */
  isHumble?: boolean;
}

/**
 * The longest banquet table that fits a floor with room to sit and to pass; nothing if none does. It stands round 0, its
 * length along z, with a bench along each side.
 */
export function banquetTable(library: MaterialLibrary, floor: Floor, options: TableOptions = {}): THREE.Group | undefined {
  const { kind = 'Trestle table', isDressed = true, isLamp = true, hasBenches = true, seed = library.seed, breakfasts, isLeft, isPutUp = false, isHumble } = options;
  const fit = fitBanquetTable(floor, kind);
  if (!fit) return undefined;
  const parts = new Parts(library);
  addTable(parts, kind, fit.middles);
  if (hasBenches) for (const side of [-1, 1]) addBench(parts, fit.middles, side * (fit.width / 2 + BENCH.gap + BENCH.width / 2));
  if (isPutUp) addTableSheet(parts, createRng(deriveSeed(seed, 'sheet')), TABLE_WIDTH[kind], TABLE.end + (fit.middles * TABLE.middle) / 2);
  const flames = isDressed && !isPutUp ? addDressing(parts, kind, fit.middles, createRng(deriveSeed(seed, 'table')), [-1, 1], breakfasts, isLeft, isHumble) : [];
  const group = parts.build(kind);
  addFlames(group, flames, isLamp);
  return group;
}

/** An oak chair, `isHigh` for one with a tall carved back. It stands round `x`, `y`, `z` and faces +z. */
function addChair(parts: Parts, isHigh: boolean, x: number, y: number, z: number): void {
  const [width, depth, seat] = [metres(isHigh ? 0.56 : 0.46), metres(0.46), metres(0.47)];
  const back = metres(isHigh ? 1.45 : 0.98);
  const leg = metres(0.05);
  const [left, rear] = [width / 2 - leg / 2, -depth / 2 + leg / 2];
  for (const side of [-1, 1]) {
    parts.add('Rough timber', box(leg, back, leg, x + side * left, y + back / 2, z + rear));
    parts.add('Rough timber', post(leg * 0.45, isHigh ? metres(0.7) : seat, x + side * left, y, z - rear));
    parts.add(isHigh ? 'Gilding' : 'Rough timber', ball(leg * 0.62, x + side * left, y + back + leg * 0.3, z + rear));
    if (isHigh) parts.add('Rough timber', box(leg, metres(0.035), depth, x + side * left, y + metres(0.7), z));
  }
  parts.add('Rough timber', box(width, metres(0.04), depth, x, y + seat - metres(0.02), z));
  parts.add('Tapestry', box(width - leg * 2, metres(0.05), depth * 0.84, x, y + seat + metres(0.02), z + metres(0.015)));
  const [foot, top] = [seat + metres(0.12), back - metres(0.06)];
  // A padded back, or slats.
  if (isHigh) {
    parts.add('Tapestry', box(width - leg * 2, back - foot, leg * 0.6, x, y + (back + foot) / 2, z + rear));
    const crest = new THREE.Shape([new THREE.Vector2(-left, 0), new THREE.Vector2(left, 0), new THREE.Vector2(0, width * 0.42)]);
    parts.add('Rough timber', new THREE.ExtrudeGeometry(crest, { depth: leg * 0.8, bevelEnabled: false }).translate(x, y + back - metres(0.02), z + rear - leg * 0.4));
    parts.add('Gilding', ball(leg * 0.6, x, y + back + width * 0.42, z + rear));
  } else {
    for (const share of [0.12, 0.5, 0.88]) parts.add('Rough timber', box(width - leg * 2, metres(0.07), leg * 0.5, x, y + foot + (top - foot) * share, z + rear));
  }
}

export function chair(library: MaterialLibrary, { isHigh = false, isPutUp = false }: { isHigh?: boolean; isPutUp?: boolean } = {}): THREE.Group {
  const parts = new Parts(library);
  addChair(parts, isHigh, 0, 0, 0);
  if (isPutUp) addChairSheet(parts, isHigh);
  return parts.build(isHigh ? 'High-backed chair' : 'Oak chair');
}

/** Any piece of furniture under its dust sheet, of which no more is seen than how large it is. Its back is at z = 0. */
export function sheetedPiece(library: MaterialLibrary, width: number, depth: number, height: number): THREE.Group {
  const parts = new Parts(library);
  const [w, l] = [width / 2 - metres(0.07), Math.max(metres(0.015), depth / 2 - metres(0.07))];
  // Lower to the front, and hollow between its corners.
  addSheet(parts, { half: [w, l], drop: height - metres(0.03), along: 24, high: (x, z) => height - metres(0.05) - height * 0.05 * (z / l + 1) * 0.5 - metres(0.03) * (1 - (x / w) ** 2) });
  const group = parts.build('Under a dust sheet');
  for (const { geometry } of group.children as THREE.Mesh[]) geometry.translate(0, 0, depth / 2);
  return group;
}

/** The high table's place on its dais, out from the wall. */
const HIGH = { chairs: 0.4, table: 0.84, step: metres(0.15) } as const;

/**
 * A feasting table across the head of a hall, on a dais two steps high, with chairs along the wall side facing the hall
 * and a cloth down its front; nothing if it does not fit. The dais's back is at z = 0, for the wall.
 */
export function highTable(library: MaterialLibrary, floor: Floor, options: Omit<TableOptions, 'kind' | 'hasBenches'> = {}): THREE.Group | undefined {
  const { isDressed = true, isLamp = true, seed = library.seed } = options;
  const fit = fitHighTable(floor);
  if (!fit) return undefined;
  const { middles, width, length } = fit;
  const { step } = HIGH;
  const group = new THREE.Group();
  group.name = 'High table';
  const dais = new Parts(library);
  dais.add('Carved stone', box(width, step, length, 0, step / 2, length / 2));
  dais.add('Flagstone floor', box(width - DAIS.beyond / 2, step, length - DAIS.beyond / 2, 0, step * 1.5, (length - DAIS.beyond / 2) / 2));
  const seats = seatsOf(middles);
  seats.forEach((x, k) => {
    // The one or two in the middle are for the lord and lady.
    const isHigh = Math.abs(k - (seats.length - 1) / 2) < 1;
    addChair(dais, isHigh, x, step * 2, HIGH.chairs);
  });
  group.add(...dais.build('Dais').children);

  // The table is built along z and turned to stand across the hall: its side at -x becomes the hall's, and +x the wall's.
  const parts = new Parts(library);
  addTable(parts, 'Feasting table', middles);
  const flames = isDressed ? addDressing(parts, 'Feasting table', middles, createRng(deriveSeed(seed, 'high table')), [1]) : [];
  if (isDressed) {
    // A cloth down the front, in soft folds, in whole repeats with the middle units.
    const long = TABLE.end * 2 + middles * TABLE.middle - LIP * 4;
    const [tall, folds] = [metres(0.62), 6 + middles * 6];
    const front = new THREE.PlaneGeometry(long, tall, folds * 4, 1).translate(0, TABLE_HEIGHT - tall / 2, 0);
    const position = front.getAttribute('position');
    const drape = TABLE_WIDTH['Feasting table'] / 2 + metres(0.012);
    for (let i = 0; i < position.count; i++) {
      const low = (TABLE_HEIGHT - position.getY(i)) / tall;
      position.setZ(i, drape + Math.sin((position.getX(i) / long) * folds * 2 * Math.PI) * metres(0.014) * low);
    }
    front.computeVertexNormals();
    const uv = front.getAttribute('uv');
    for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / library.span('Tapestry'), position.getY(i) / library.span('Tapestry'));
    parts.addWith(library.get('Tapestry'), front.rotateY(-Math.PI / 2));
    parts.addWith(LINEN, box(metres(0.03), metres(0.006), long, -(TABLE_WIDTH['Feasting table'] / 2 - metres(0.01)), TABLE_HEIGHT + metres(0.003)));
  }
  const table = parts.build('Feasting table');
  addFlames(table, flames, isLamp);
  table.position.set(0, step * 2, HIGH.table);
  table.rotation.y = Math.PI / 2;
  return group.add(table);
}
