// What a dungeon has, gloomy and comical: a plank bed on two chains, a chain on the wall with the days counted beside it,
// the gaoler's table with their supper, and a board with a great ring of keys (docs/UNDERGROUND.md). And the bars of its cells, with their doors.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heightIn, type ArchedWay } from '../doorFitting';
import type { MaterialLibrary } from '../materials/library';
import { metres } from '../scale';
import { box, Joinery, lathe, type Order } from './furnitureWork';
import { Parts } from './parts';

/** A chain from one place to another: links in turn flat and on edge. */
function chain(work: Joinery, from: readonly [number, number, number], to: readonly [number, number, number], size = 0.032): void {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const way = b.clone().sub(a);
  const count = Math.max(1, Math.round(way.length() / (size * 1.7)));
  const lie = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize());
  for (let k = 0; k < count; k++) {
    const at = a.clone().addScaledVector(way, (k + 0.5) / count);
    const link = new THREE.TorusGeometry(size, size * 0.27, 4, 8).scale(0.72, 1.15, 1).rotateY(k % 2 ? Math.PI / 2 : 0);
    work.add('iron', link.applyQuaternion(lie).translate(at.x, at.y, at.z));
  }
}

/** Planks let down from the wall on two chains, with a lumpy pillow and a blanket that has seen better days. */
export function cellBench({ width, depth, height }: Order): Joinery {
  const work = new Joinery();
  const seat = 0.45;
  for (const share of [0.17, 0.5, 0.83]) work.solid('oak', box(width, 0.045, depth / 3 - 0.012, 0, seat - 0.0225 - (share === 0.5 ? 0.004 : 0), depth * share));
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.1);
    work.solid('oak', box(0.07, 0.05, depth - 0.02, x, seat - 0.07, depth / 2));
    work.solid('iron', box(0.09, 0.09, 0.02, x, height - 0.05, 0.01));
    chain(work, [x, height - 0.06, 0.03], [x, seat + 0.01, depth - 0.05]);
  }
  work.pillow(-width / 2 + 0.25, seat + 0.07, depth / 2, 0.36, depth * 0.72, 'sacking', 0.05);
  work.solid('sacking', box(width * 0.42, 0.035, depth * 0.94, width * 0.2, seat + 0.018, depth * 0.5));
  // It hangs over the edge, further at one end.
  work.solid('sacking', box(width * 0.3, 0.2, 0.02, width * 0.22, seat - 0.075, depth - 0.008));
  return work;
}

/** A ring in the wall with a chain and an open cuff, far too large for anybody here; and beside it the days, in fives. */
export function wallChain({ width, height }: Order): Joinery {
  const work = new Joinery();
  const x = -width * 0.22;
  work.solid('iron', box(0.13, 0.13, 0.025, x, height - 0.09, 0.0125));
  work.add('iron', new THREE.TorusGeometry(0.05, 0.011, 5, 12).translate(x, height - 0.12, 0.045));
  chain(work, [x, height - 0.16, 0.045], [x + 0.02, height - 0.72, 0.04]);
  work.add('iron', new THREE.TorusGeometry(0.105, 0.017, 5, 14, Math.PI * 1.72).rotateZ(Math.PI * 0.64).translate(x + 0.02, height - 0.85, 0.04));
  for (let five = 0; five < 3; five++) {
    const [left, up] = [width * 0.02 + (five % 2) * 0.24, height - 0.22 - Math.floor(five / 2) * 0.24];
    for (let k = 0; k < (five === 2 ? 3 : 4); k++) work.solid('ivory', box(0.012, 0.13 + 0.012 * ((k * 5 + five) % 3), 0.004, left + k * 0.036, up, 0.002));
    if (five < 2) work.solid('ivory', box(0.19, 0.012, 0.004, 0, 0, 0.004).rotateZ(0.5).translate(left + 0.054, up, 0));
  }
  return work;
}

/** Where on the gaoler's table there is space for what a captive carried: a share of its width from its middle, so far out, and so high, in metres. */
export const GAOLER_TABLE = { free: 0.24, out: 0.33, top: 0.74, deep: 0.68 } as const;

/** A plain table to the wall, a three-legged stool drawn up, a mug, a loaf and a candle, and half of it left free. */
export function gaolerTable({ width }: Order): Joinery {
  const work = new Joinery();
  const { top, deep } = GAOLER_TABLE;
  work.legs('oak', width, deep, top - 0.05, deep / 2, 0.075, 0.05);
  for (const share of [0.25, 0.75]) work.solid('oak', box(width, 0.05, deep / 2 - 0.008, 0, top - 0.025, deep * share));
  work.solid('oak', box(width - 0.2, 0.08, 0.03, 0, top - 0.09, deep - 0.09));
  const at = -width * 0.25;
  work.add('pewter', lathe([[0, 0], [0.05, 0], [0.052, 0.02], [0.045, 0.1], [0.05, 0.13], [0.044, 0.13], [0.04, 0.03], [0, 0.03]], at + 0.2, top, 0.42, 10));
  work.add('pewter', new THREE.TorusGeometry(0.035, 0.008, 4, 8, Math.PI).rotateZ(-Math.PI / 2).translate(at + 0.247, top + 0.07, 0.42));
  work.add('pewter', lathe([[0, 0.004], [0.09, 0.004], [0.125, 0.022], [0.12, 0.028], [0, 0.012]], at - 0.03, top, 0.46, 14));
  work.add('bread', new THREE.SphereGeometry(0.5, 9, 6).scale(0.17, 0.11, 0.12).translate(at - 0.05, top + 0.06, 0.45));
  work.candle(at + 0.02, top, 0.17, 0.09);
  // The stool.
  const [sx, sz] = [-0.06, deep + 0.13];
  work.add('oak', lathe([[0, 0.4], [0.17, 0.4], [0.18, 0.42], [0.175, 0.45], [0, 0.45]], sx, 0, sz, 12));
  for (let k = 0; k < 3; k++) {
    const turn = (k / 3) * Math.PI * 2 + 0.5;
    work.solid('oak', box(0.04, 0.42, 0.04).rotateX(0.2).translate(0, 0.205, -0.13).rotateY(turn).translate(sx, 0, sz));
  }
  return work;
}

/** A board of hooks with a ring of great keys on one, and an old hat's peg left empty. */
export function keyBoard({ width, height }: Order): Joinery {
  const work = new Joinery();
  const y = height - 0.08;
  work.solid('oak', box(width, 0.15, 0.03, 0, y, 0.015));
  for (const share of [-0.33, 0, 0.33]) {
    work.solid('iron', box(0.014, 0.014, 0.06, share * width, y - 0.02, 0.055)).solid('iron', box(0.014, 0.04, 0.014, share * width, y - 0.007, 0.08));
  }
  const [x, z, ring] = [0, 0.07, 0.085];
  work.add('iron', new THREE.TorusGeometry(ring, 0.008, 5, 18).translate(x, y - 0.02 - ring, z));
  // Four keys, fanned a little at the foot of the ring.
  [-0.5, -0.16, 0.18, 0.52].forEach((turn, k) => {
    const own = new Joinery();
    const long = 0.2 + 0.035 * (k % 3);
    const stuff = k === 1 ? 'gilding' : 'iron';
    own.add(stuff, new THREE.TorusGeometry(0.032, 0.0085, 4, 10).translate(0, -0.032, 0));
    own.solid(stuff, box(0.016, long, 0.014, 0, -0.06 - long / 2, 0));
    own.solid(stuff, box(0.055, 0.02, 0.012, 0.032, -0.06 - long + 0.012, 0)).solid(stuff, box(0.04, 0.02, 0.012, 0.026, -0.06 - long + 0.05, 0));
    work.take(own, new THREE.Matrix4().makeRotationZ(turn * 0.7).setPosition(x + Math.sin(turn) * ring, y - 0.02 - ring - Math.cos(turn) * ring, z + 0.006 * (k - 1.5)));
  });
  return work;
}

/** The door in a cell's bars: its clear way, and the frame round it. */
export const CELL_DOOR = { width: metres(0.92), height: metres(1.94), frame: metres(0.06), bar: metres(0.036), apart: metres(0.13) } as const;

const upright = (x: number, from: number, to: number, thick: number) => new THREE.BoxGeometry(thick, to - from, thick).rotateY(Math.PI / 4).translate(x, (from + to) / 2, 0);

/** The bars that fill an arch round a door: beside it and over it. Its middle is at x = 0 and z = 0. */
export function cellBars(library: MaterialLibrary, way: ArchedWay): THREE.Group {
  const parts = new Parts(library);
  const { width, height, frame, bar, apart } = CELL_DOOR;
  const [half, letIn] = [width / 2 + frame / 2, metres(0.04)];
  const topAt = (x: number) => heightIn(way, x + way.width / 2) + letIn;
  for (const side of [-1, 1]) {
    parts.add('Wrought iron', box(frame, topAt(half), frame, side * half, topAt(half) / 2));
    const beside = way.width / 2 - half - frame / 2;
    const count = Math.round(beside / apart);
    for (let k = 1; k <= count; k++) { const x = side * (half + (beside * k) / (count + 0.5)); parts.add('Wrought iron', upright(x, 0, topAt(x), bar)); }
    if (beside > apart) for (const y of [metres(0.12), height * 0.5]) parts.add('Wrought iron', box(beside + letIn, bar, bar * 0.6, side * (half + (beside + letIn) / 2), y));
  }
  parts.add('Wrought iron', box(way.width + letIn * 2, frame, frame, 0, height + frame / 2));
  const over = Math.round(width / apart);
  for (let k = 1; k < over; k++) { const x = (k / over - 0.5) * width; parts.add('Wrought iron', upright(x, height, topAt(x), bar)); }
  return parts.build('Cell bars');
}

/** The door itself, as one shape: its hinges at x = 0, and running to +x. Its front, with the lock, faces +z. */
export function cellDoorShape(): THREE.BufferGeometry {
  const { height, bar, apart } = CELL_DOOR;
  const width = CELL_DOOR.width - metres(0.02);
  const [foot, top, rim] = [metres(0.05), height - metres(0.02), metres(0.045)];
  const pieces = [
    ...[rim / 2, width - rim / 2].map((x) => box(rim, top - foot, rim, x, (foot + top) / 2)),
    ...[foot + rim / 2, height * 0.34, height * 0.56, top - rim / 2].map((y) => box(width, rim * 0.8, rim * 0.7, width / 2, y)),
    // A lock far too big for it, with its keyhole.
    box(metres(0.2), metres(0.27), metres(0.1), width - metres(0.12), height * 0.45, metres(0.02)),
    box(metres(0.24), metres(0.03), metres(0.11), width - metres(0.12), height * 0.45 + metres(0.15), metres(0.02)),
    ...[height * 0.14, height * 0.84].map((y) => new THREE.CylinderGeometry(rim * 0.75, rim * 0.75, metres(0.14), 7).translate(0, y, 0)),
  ];
  const count = Math.round(width / apart);
  for (let k = 1; k < count; k++) pieces.push(upright((k / count) * width, foot, top, bar));
  const shape = mergeGeometries(pieces.map((piece) => (piece.index ? piece.toNonIndexed() : piece)))!;
  for (const piece of pieces) piece.dispose();
  return shape;
}
