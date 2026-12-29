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
  // A plate, licked quite clean.
  work.add('pewter', lathe([[0, 0.004], [0.075, 0.004], [0.105, 0.02], [0.1, 0.026], [0, 0.011]], -width * 0.14, seat, depth * 0.55, 14));
  // It hangs over the edge, further at one end.
  work.solid('sacking', box(width * 0.3, 0.2, 0.02, width * 0.22, seat - 0.075, depth - 0.008));
  return work;
}

/** A prisoner's drawing of the gaoler in charcoal on the wall: mostly belly, with a small cross face under a large hat, and the keys. */
function drawGaoler(work: Joinery, x: number, y: number): void {
  const line = (points: readonly (readonly [number, number])[]) => {
    for (let k = 1; k < points.length; k++) {
      const [[ax, ay], [bx, by]] = [points[k - 1], points[k]];
      work.solid('soot', box(Math.hypot(bx - ax, by - ay) + 0.01, 0.012, 0.004).rotateZ(Math.atan2(by - ay, bx - ax)).translate(x + (ax + bx) / 2, y + (ay + by) / 2, 0.002));
    }
  };
  const round = (cx: number, cy: number, wide: number, high: number, count: number) => line(Array.from({ length: count + 1 }, (_, k) => [cx + wide * Math.sin((k / count) * Math.PI * 2), cy + high * Math.cos((k / count) * Math.PI * 2)] as const));
  round(0, -0.06, 0.145, 0.13, 13);
  round(0.01, 0.125, 0.055, 0.055, 9);
  // The hat, the eyebrows and the mouth.
  line([[-0.075, 0.175], [0.095, 0.185]]);
  line([[-0.04, 0.18], [-0.03, 0.26], [0.05, 0.265], [0.06, 0.183]]);
  line([[-0.03, 0.15], [-0.002, 0.137]]);
  line([[0.05, 0.152], [0.022, 0.137]]);
  line([[-0.015, 0.092], [0.01, 0.105], [0.035, 0.092]]);
  // Two short legs, one arm on a hip and the other holding out the keys.
  line([[-0.05, -0.18], [-0.055, -0.26], [-0.09, -0.262]]);
  line([[0.05, -0.18], [0.055, -0.26], [0.09, -0.262]]);
  line([[-0.12, 0.02], [-0.19, -0.03], [-0.135, -0.09]]);
  line([[0.12, 0.02], [0.2, 0.06]]);
  round(0.215, 0.015, 0.026, 0.03, 7);
  line([[0.215, -0.015], [0.215, -0.075], [0.235, -0.075]]);
}

/** A ring in the wall with a chain and an open cuff, far too large for anybody here; and beside it the days, in fives, or a drawing. */
export function wallChain({ width, height, design }: Order): Joinery {
  const work = new Joinery();
  const x = -width / 2 + 0.102;
  work.solid('iron', box(0.13, 0.13, 0.025, x, height - 0.065, 0.0125));
  work.add('iron', new THREE.TorusGeometry(0.05, 0.011, 5, 12).translate(x, height - 0.12, 0.045));
  chain(work, [x, height - 0.16, 0.045], [x + 0.02, height - 0.72, 0.04]);
  work.add('iron', new THREE.TorusGeometry(0.105, 0.017, 5, 14, Math.PI * 1.72).rotateZ(Math.PI * 0.64).translate(x + 0.02, height - 0.85, 0.04));
  const right = 0.02;
  if (design === 'With a drawing') {
    drawGaoler(work, width / 2 - 0.246, height - 0.42);
    return work;
  }
  for (let five = 0; five < 3; five++) {
    const [left, up] = [right + (five % 2) * 0.24, height - 0.22 - Math.floor(five / 2) * 0.24];
    for (let k = 0; k < (five === 2 ? 3 : 4); k++) work.solid('soot', box(0.013, 0.13 + 0.012 * ((k * 5 + five) % 3), 0.004, left + k * 0.036, up, 0.002));
    if (five < 2) work.solid('soot', box(0.19, 0.013, 0.004, 0, 0, 0.004).rotateZ(0.5).translate(left + 0.054, up, 0));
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

/** A board of three hooks, low enough for a goose. The ring of keys on the middle one can be taken, so it is a shape of its own. */
export function keyBoard({ width, height }: Order): Joinery {
  const work = new Joinery();
  const y = height - 0.08;
  work.solid('oak', box(width, 0.15, 0.03, 0, y, 0.015));
  for (const share of [-0.33, 0, 0.33]) {
    work.solid('iron', box(0.014, 0.014, 0.05, share * width, y - 0.02, 0.055)).solid('iron', box(0.014, 0.04, 0.014, share * width, y - 0.007, 0.08));
  }
  return work;
}

/** A picture hung with its face to the wall, for somebody of the family nobody speaks of: its frame's back, two bars across, and the string. */
export function turnedPortrait({ width, height }: Order): Joinery {
  const work = new Joinery();
  const [tall, foot, thick] = [0.8, 0.85, 0.07];
  const middle = foot + tall / 2;
  work.solid('sacking', box(width - thick, tall - thick, 0.012, 0, middle, 0.022));
  for (const side of [-1, 1]) {
    work.solid('oak', box(thick, tall, 0.05, side * (width - thick) / 2, middle, 0.025));
    work.solid('oak', box(width - thick * 2, thick, 0.05, 0, middle + side * (tall - thick) / 2, 0.025));
    // The string goes up to its nail.
    work.solid('rope', box(Math.hypot(width * 0.3, 0.13), 0.01, 0.01).rotateZ(side * -Math.atan2(0.13, width * 0.3)).translate(side * width * 0.15, foot + tall + 0.055, 0.03));
  }
  for (const up of [-0.17, 0.17]) work.solid('oak', box(width - thick * 2, 0.045, 0.03, 0, middle + up * tall, 0.043));
  work.solid('iron', box(0.03, 0.03, 0.05, 0, height - 0.015, 0.025));
  return work;
}

/** Where the ring of keys hangs on its board: so high over the floor and out from the wall. */
export const KEYS_AT = { up: metres(1.4), out: metres(0.075) } as const;
/** Four great keys on a ring, one of them gilt, as one shape with its colours in its corners. The top of the ring is at the middle. */
export function keyRingShape(): THREE.BufferGeometry {
  const [ring, size] = [0.085, metres(1)];
  const pieces: [THREE.BufferGeometry, number][] = [[new THREE.TorusGeometry(ring, 0.008, 5, 18).translate(0, -ring, 0), IRON]];
  [-0.5, -0.16, 0.18, 0.52].forEach((turn, k) => {
    const long = 0.2 + 0.035 * (k % 3);
    const lie = new THREE.Matrix4().makeRotationZ(turn * 0.7).setPosition(Math.sin(turn) * ring, -ring - Math.cos(turn) * ring, 0.006 * (k - 1.5));
    for (const part of [
      new THREE.TorusGeometry(0.032, 0.0085, 4, 10).translate(0, -0.032, 0), box(0.016, long, 0.014, 0, -0.06 - long / 2, 0),
      box(0.055, 0.02, 0.012, 0.032, -0.06 - long + 0.012, 0), box(0.04, 0.02, 0.012, 0.026, -0.06 - long + 0.05, 0),
    ]) pieces.push([part.applyMatrix4(lie), k === 1 ? GILT : IRON]);
  });
  const shape = mergeGeometries(pieces.map(([piece, colour]) => {
    const loose = piece.index ? piece.toNonIndexed() : piece;
    const { r, g, b } = new THREE.Color(colour);
    return loose.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: loose.getAttribute('position').count * 3 }, (_, i) => [r, g, b][i % 3]), 3));
  }))!;
  return shape.scale(size, size, size);
}
/** The iron of what moves in a dungeon, and the gilding of the one key that fits. */
export const IRON = 0x352d27;
const GILT = 0xb98a35;

/** The door in a cell's bars: its clear way, and the frame round it. */
export const CELL_DOOR = { /** How far it swings, wide open. */ swing: (100 * Math.PI) / 180, width: metres(0.92), height: metres(1.94), frame: metres(0.06), bar: metres(0.036), apart: metres(0.13) } as const;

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

/** The hatch in the door of one who is shut in their own room, for a mouse to look out of: how wide, and from how high to how high. */
const HATCH = { wide: metres(0.52), from: metres(0.46), to: metres(1.2) } as const;

const BOARD = metres(0.05);
/** Upright boards from one side of an arch to the other, from so high to its curve; with a dark line at each join, and no light through it. */
function boards(parts: Parts, from: number, to: number, foot: number, topAt: (x: number) => number): void {
  const count = Math.max(1, Math.round((to - from) / metres(0.17)));
  const wide = (to - from) / count;
  for (let k = 0; k < count; k++) {
    const x = from + wide * (k + 0.5);
    const top = topAt(x);
    if (top - foot < metres(0.02)) continue;
    parts.add('Rough timber', box(wide, top - foot, BOARD, x, (foot + top) / 2));
    const seam = Math.min(top, topAt(x + wide / 2));
    if (k < count - 1 && seam > foot) parts.add('Wrought iron', box(metres(0.012), seam - foot, BOARD + metres(0.002), x + wide / 2, (foot + seam) / 2));
  }
}

/** The wall of boards that parts somebody's own room from the one before it, with a frame for its door. As `cellBars`. */
export function roomBoards(library: MaterialLibrary, way: ArchedWay): THREE.Group {
  const parts = new Parts(library);
  const { width, height } = CELL_DOOR;
  const [frame, letIn] = [metres(0.09), metres(0.04)];
  const topAt = (x: number) => heightIn(way, Math.max(0, Math.min(way.width, x + way.width / 2))) + letIn;
  for (const side of [-1, 1]) {
    const [near, far] = [width / 2 + frame, way.width / 2 + letIn];
    parts.add('Rough timber', box(frame, height + frame, metres(0.1), side * (width / 2 + frame / 2), (height + frame) / 2));
    if (far - near > metres(0.03)) boards(parts, side < 0 ? -far : near, side < 0 ? -near : far, 0, topAt);
  }
  parts.add('Rough timber', box(frame, width + frame * 2, metres(0.1)), new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0, height + frame / 2, 0));
  boards(parts, -width / 2 - frame, width / 2 + frame, height + frame, topAt);
  return parts.build('Room boards');
}

/** Its door: boards on two ledges, iron straps and a lock, and in it a hatch with turned rails to look out through. As `cellDoorShape`, of two materials. */
export function roomDoor(library: MaterialLibrary): THREE.Group {
  const parts = new Parts(library);
  const { height, bar, apart } = CELL_DOOR;
  const width = CELL_DOOR.width - metres(0.008);
  const [foot, top, thick] = [metres(0.03), height - metres(0.004), metres(0.05)];
  const [left, right] = [(width - HATCH.wide) / 2, (width + HATCH.wide) / 2];
  const lying = (y: number, high: number, from: number, to: number, z: number, deep: number) => parts.add('Rough timber', box(high, to - from, deep), new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition((from + to) / 2, y, z));
  boards(parts, 0, left, foot, () => top);
  boards(parts, right, width, foot, () => top);
  boards(parts, left, right, foot, () => HATCH.from);
  boards(parts, left, right, HATCH.to, () => top);
  // Ledges behind, and a sill and a head round the hatch.
  for (const y of [height * 0.12, height * 0.86]) lying(y, metres(0.13), metres(0.03), width - metres(0.03), -thick * 0.75, thick * 0.6);
  for (const y of [HATCH.from, HATCH.to]) lying(y, metres(0.05), left - metres(0.03), right + metres(0.03), 0, thick * 1.5);
  // The same gap in the middle as the bars of a cell have, for the paws.
  for (const k of [-1.5, -0.5, 0.5, 1.5]) parts.add('Rough timber', new THREE.CylinderGeometry(bar * 0.42, bar * 0.42, HATCH.to - HATCH.from, 6).translate(width / 2 + k * apart, (HATCH.from + HATCH.to) / 2, 0));
  for (const y of [height * 0.12, height * 0.86]) parts.add('Wrought iron', box(width * 0.62, metres(0.045), metres(0.012), width * 0.31, y, thick * 0.6)).add('Wrought iron', new THREE.CylinderGeometry(metres(0.03), metres(0.03), metres(0.11), 7).translate(0, y, thick * 0.4));
  parts.add('Wrought iron', box(metres(0.15), metres(0.2), metres(0.05), width - metres(0.1), height * 0.43, thick * 0.8));
  return parts.build('Room door');
}

/** The cloth that each captive's own things are tied in. */
export const COLOURS_OF = { mouse: 0x8a7a35, bat: 0x5d4a7a, dachshund: 0x8f3f35 } as const;

/** A cloth tied up by its corners round somebody's things, 30 cm across, on its own foot. */
export function bundleShape(colour: number): THREE.BufferGeometry {
  const body = new THREE.IcosahedronGeometry(metres(0.15), 2);
  const at = body.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    // Flat where it lies, drawn in towards the knot, with something of what is in it showing through.
    const up = y / metres(0.15);
    const wide = 1 + 0.14 * Math.sin(x * 47 + 1) * Math.cos(z * 41) - 0.35 * Math.max(0, up) ** 2;
    at.setXYZ(i, x * wide * 1.1, Math.max(0, metres(0.11) + y * 0.85), z * wide);
  }
  const parts = [body, ...[0.3, 1.9, 3.4, 5].map((turn) => {
    const ear = new THREE.ConeGeometry(metres(0.03), metres(0.13), 4).toNonIndexed();
    return ear.translate(0, metres(0.06), 0).rotateZ(-0.85).rotateY(turn).translate(0, metres(0.225), 0);
  })];
  const made = new THREE.BufferGeometry();
  const places = new Float32Array(parts.reduce((sum, part) => sum + part.getAttribute('position').count, 0) * 3);
  let from = 0;
  for (const part of parts) {
    places.set(part.getAttribute('position').array, from);
    from += part.getAttribute('position').count * 3;
    part.dispose();
  }
  const colours = new Float32Array(places.length);
  const tone = new THREE.Color();
  // Each face its own stroke.
  for (let i = 0; i < places.length; i += 9) {
    tone.set(colour).multiplyScalar(0.85 + 0.3 * (((Math.sin(i * 7.3) * 4375.5) % 1) + 1) % 1);
    for (let k = 0; k < 3; k++) tone.toArray(colours, i + k * 3);
  }
  made.setAttribute('position', new THREE.BufferAttribute(places, 3));
  made.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  made.computeVertexNormals();
  return made;
}
