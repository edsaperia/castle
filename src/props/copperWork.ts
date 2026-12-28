// Things made of copper (Ed, 2026-12-27: "make them pretty copper ones, maybe with a bit of green on them"): pipes with
// turned collars, goose-foot brackets, rivets and a goose's head. Each is bright along the edge that catches the light,
// brown in its hollows, and green where water has been (`src/materials/copper.ts`). In grid units; a wall's face is at x = 0.
import * as THREE from 'three';
import { worn } from '../materials/copper';
import { smoothstep } from '../materials/noise';
import type { MaterialLibrary } from '../materials/library';
import type { Parts } from './parts';

/** How green a place is, from 0 to 1. */
export type Wet = (x: number, y: number, z: number) => number;
const DRY: Wet = () => 0;
/** Out from the wall and up is where the light falls and hands go. */
const TO_LIGHT = new THREE.Vector3(1, 0.85, 0.35).normalize();

/** For a goose, which is round every way. */
export const ROUND_EDGE = 0.94;
/** A face that looks so far to the light is a bright edge. A sheet that looks straight out from the wall does not. */
const EDGE = 0.75;

/** Lays copper on a shape, worn by the way each part of it faces and by where it has been wet. What looks further to the light than `edge` is bright: a little of a round thing. */
export function addCopper(parts: Parts, library: MaterialLibrary, shape: THREE.BufferGeometry, wet: Wet = DRY, edge = EDGE): void {
  const own = shape.index ? shape.toNonIndexed() : shape;
  const [place, normal] = [own.getAttribute('position'), own.getAttribute('normal')];
  const uv = new Float32Array(place.count * 2);
  const span = library.span('Copper');
  for (let i = 0; i < place.count; i++) {
    const [x, y, z] = [place.getX(i), place.getY(i), place.getZ(i)];
    const lit = normal.getX(i) * TO_LIGHT.x + normal.getY(i) * TO_LIGHT.y + normal.getZ(i) * TO_LIGHT.z;
    // An upright pipe is as bright along its edge as a level one, and a sheet against the wall is not bright all over.
    const wear = lit > edge ? 0.05 : 0.36 - 0.22 * lit;
    uv.set([(x * 0.6 + z + y * 0.45) / span, worn(wear + wet(x, y, z) * 0.72)], i * 2);
  }
  own.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  parts.addWith(library.get('Copper'), own);
}

/** Green round some places, and in runs that go down from them. */
export const wetAt = (places: readonly THREE.Vector3[], near = 0.07, run = 0.24): Wet => (x, y, z) => Math.max(0, ...places.map((at) => {
  const [aside, down] = [Math.hypot(x - at.x, z - at.z), at.y - y];
  const round = 1 - smoothstep(near * 0.3, near, Math.hypot(aside, down));
  // Each run is as long as its own place has it, so that no two are alike.
  const long = run * (0.55 + 0.45 * Math.sin(at.y * 37 + at.z * 53));
  return Math.max(round, down > 0 && aside < near ? 0.85 * (1 - smoothstep(long * 0.4, long, down)) : 0);
}));

const UP = new THREE.Vector3(0, 1, 0);
const turnedTo = (way: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(UP, way.clone().normalize());

/** A collar on a pipe, turned like a candlestick's knop: a ring between two beads. */
export function collar(radius: number, at: THREE.Vector3, way: THREE.Vector3): THREE.BufferGeometry {
  const profile = [[1, -0.95], [1.32, -0.88], [1.4, -0.7], [1.3, -0.52], [1.18, -0.42], [1.62, -0.24], [1.74, 0], [1.62, 0.24], [1.18, 0.42], [1.3, 0.52], [1.4, 0.7], [1.32, 0.88], [1, 0.95]] as const;
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r * radius, y * radius)), 14).applyQuaternion(turnedTo(way)).translate(at.x, at.y, at.z);
}

/** A straight pipe from one place to another. */
export function pipeRun(radius: number, from: THREE.Vector3, to: THREE.Vector3): THREE.BufferGeometry {
  const way = to.clone().sub(from);
  const middle = from.clone().add(to).multiplyScalar(0.5);
  return new THREE.CylinderGeometry(radius, radius, way.length(), 12, Math.max(1, Math.ceil(way.length() / 0.045)), true).applyQuaternion(turnedTo(way)).translate(middle.x, middle.y, middle.z);
}
/** A pipe round a bend. */
export const pipeBend = (radius: number, from: THREE.Vector3, corner: THREE.Vector3, to: THREE.Vector3): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, corner, to), 10, radius, 12);

/** A goose's foot spread on the wall, which holds what is before it: its web between three toes, `high` from its heel to its toes. */
export function gooseFoot(high: number): THREE.BufferGeometry[] {
  const shape = new THREE.Shape();
  const toe = (turn: number, far: number): [number, number] => [Math.sin(turn) * far * high, (0.3 - Math.cos(turn) * far) * high];
  shape.moveTo(-0.07 * high, 0.42 * high);
  shape.quadraticCurveTo(-0.12 * high, 0.15 * high, ...toe(-0.68, 1));
  // The web is hollow between the toes.
  for (const [turn, far, hollow] of [[0, 1.06, -0.36], [0.68, 1, 0.36]] as const) shape.quadraticCurveTo(...toe(hollow, 0.7), ...toe(turn, far));
  shape.quadraticCurveTo(0.12 * high, 0.15 * high, 0.07 * high, 0.42 * high);
  shape.closePath();
  const web = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 5 }).rotateY(Math.PI / 2);
  // Its toes stand up from the web, with a joint half way and a claw.
  const heel = new THREE.Vector3(0.018, 0.34 * high, 0);
  const toes = [-0.68, 0, 0.68].flatMap((turn) => {
    const [z, y] = toe(turn, turn ? 1.04 : 1.1);
    const tip = new THREE.Vector3(0.018, y, z);
    const way = tip.clone().sub(heel);
    const [middle, joint] = [heel.clone().addScaledVector(way, 0.5), heel.clone().addScaledVector(way, 0.55)];
    return [
      new THREE.CylinderGeometry(high * 0.045, high * 0.06, way.length(), 8, 4).applyQuaternion(turnedTo(way)).translate(middle.x, middle.y, middle.z),
      new THREE.SphereGeometry(high * 0.068, 8, 6).translate(joint.x, joint.y, joint.z),
      new THREE.ConeGeometry(high * 0.05, high * 0.16, 7).applyQuaternion(turnedTo(way)).translate(...tip.clone().addScaledVector(way.clone().normalize(), high * 0.07).toArray()),
    ];
  });
  return [web, ...toes];
}

/** Round heads in a row, on a face that looks along `out`. */
export const rivets = (places: readonly THREE.Vector3[], radius: number, out: THREE.Vector3): THREE.BufferGeometry[] =>
  places.map((at) => new THREE.SphereGeometry(radius, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2).applyQuaternion(turnedTo(out)).translate(at.x, at.y, at.z));

/**
 * A goose's neck and head, `high` from the foot of its neck to the top of its head, standing at the middle and looking
 * along x. With `isSinging` its beak is up in the air, open, for water to come out of. The beak's end is `beak`.
 */
export function gooseHead(high: number, isSinging = false): { shapes: THREE.BufferGeometry[]; beak: THREE.Vector3 } {
  const at = (x: number, y: number) => new THREE.Vector3(x * high, y * high, 0);
  const neck = new THREE.CatmullRomCurve3([at(0, 0), at(-0.13, 0.22), at(-0.15, 0.46), at(-0.05, 0.7), at(0.05, 0.84)]);
  const rings = 12;
  const tube = new THREE.TubeGeometry(neck, rings, high * 0.1, 12);
  // It is thickest where it comes out of the breast.
  const place = tube.getAttribute('position');
  for (let i = 0; i <= rings; i++) {
    const [middle, thick] = [neck.getPointAt(i / rings), 1.45 - 0.62 * smoothstep(0, 0.6, i / rings)];
    for (let j = i * 13; j < (i + 1) * 13; j++) place.setXYZ(j, middle.x + (place.getX(j) - middle.x) * thick, middle.y + (place.getY(j) - middle.y) * thick, place.getZ(j) * thick);
  }
  tube.computeVertexNormals();
  const tilt = isSinging ? 0.75 : -0.12;
  const turn = (shape: THREE.BufferGeometry) => shape.rotateZ(tilt).translate(0.07 * high, 0.86 * high, 0);
  const jaw = (open: number) => turn(new THREE.ConeGeometry(0.09 * high, 0.34 * high, 8).scale(1, 1, 0.95).rotateZ(-Math.PI / 2 + open).translate(0.29 * high, open * 0.12 * high - 0.01 * high, 0));
  const eyes = [-1, 1].map((side) => turn(new THREE.SphereGeometry(0.028 * high, 7, 5).translate(0.05 * high, 0.045 * high, side * 0.118 * high)));
  const head = turn(new THREE.SphereGeometry(0.15 * high, 14, 10).scale(1.22, 0.94, 0.86));
  const knob = turn(new THREE.SphereGeometry(0.05 * high, 8, 6).translate(0.13 * high, 0.07 * high, 0));
  const beak = new THREE.Vector3(0.44 * high, 0, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), tilt).add(new THREE.Vector3(0.07 * high, 0.86 * high, 0));
  return { shapes: [tube, head, knob, ...eyes, ...(isSinging ? [jaw(0.2), jaw(-0.2)] : [jaw(0.05), jaw(-0.05)])], beak };
}

/**
 * A whole goose, sitting: `high` from her breast's foot to the top of her head, looking along x, with her middle at 0. She is
 * made to be known from the side: a breast like a boat, a wing in three rows, a tail that turns up, and a neck in an S.
 * What is polished, her beak, is apart from the rest, and so are her eyes. The beak's end is `beak`, and `back` is where
 * a pipe may come in.
 */
export function wholeGoose(high: number): { shapes: THREE.BufferGeometry[]; polished: THREE.BufferGeometry[]; eyes: THREE.BufferGeometry[]; beak: THREE.Vector3; back: THREE.Vector3 } {
  const at = (x: number, y: number, z = 0) => new THREE.Vector3(x * high, y * high, z * high);
  const ball = (radius: number, [sx, sy, sz]: readonly [number, number, number], tilt: number, [x, y, z]: readonly [number, number, number]) => new THREE.SphereGeometry(radius * high, 20, 14).scale(sx, sy, sz).rotateZ(tilt).translate(x * high, y * high, z * high);
  const neck = new THREE.CatmullRomCurve3([at(0.27, 0.3), at(0.44, 0.46), at(0.43, 0.62), at(0.36, 0.75), at(0.41, 0.88)]);
  const rings = 16;
  const tube = new THREE.TubeGeometry(neck, rings, high * 0.058, 12);
  const place = tube.getAttribute('position');
  for (let i = 0; i <= rings; i++) {
    const [middle, thick] = [neck.getPointAt(i / rings), 2.1 - 1.1 * smoothstep(0, 0.45, i / rings)];
    for (let j = i * 13; j < (i + 1) * 13; j++) place.setXYZ(j, middle.x + (place.getX(j) - middle.x) * thick, middle.y + (place.getY(j) - middle.y) * thick, place.getZ(j) * thick);
  }
  tube.computeVertexNormals();
  // Three rows of feathers, each lying over the next and ending further back.
  const wings = [1, -1].flatMap((side) => [0, 1, 2].map((k) => ball(0.21 - k * 0.015, [1.25, 0.42, 0.22], 0.16, [-0.1 - k * 0.1, 0.36 - k * 0.075, side * (0.215 - k * 0.012)])));
  const tail = [-0.14, 0, 0.14].map((aside) => new THREE.ConeGeometry(0.075 * high, 0.34 * high, 8).scale(1, 1, 0.55).rotateZ(Math.PI / 2 - 0.55).rotateY(aside * 2).translate(-0.5 * high, 0.4 * high, aside * 0.5 * high));
  const jaw = (open: number) => new THREE.ConeGeometry(0.062 * high, 0.25 * high, 10).scale(1, 1, 0.8).rotateZ(-Math.PI / 2 - 0.3 + open).translate(0.6 * high, (0.865 + open * 0.12) * high, 0);
  return {
    shapes: [ball(0.3, [1.4, 0.88, 0.84], 0.14, [-0.08, 0.27, 0]), tube, ball(0.1, [1.2, 0.98, 0.9], -0.15, [0.44, 0.91, 0]), ...wings, ...tail],
    polished: [jaw(0.09), jaw(-0.09), ball(0.042, [1, 1, 1], 0, [0.53, 0.955, 0])],
    eyes: [1, -1].map((side) => ball(0.021, [1, 1, 1], 0, [0.475, 0.935, side * 0.082])),
    beak: at(0.7, 0.83),
    back: at(-0.12, 0.5),
  };
}
