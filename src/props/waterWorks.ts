// The parts of a castle's machines that water goes through (docs/MACHINES.md): a wheel, a sluice, a tank and pipes. Each is
// about its own middle, in grid units, and faces along x.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import { box, Parts } from './parts';
import { POOL } from './water';

/** Lead, dull and pale where hands have been. */
const lead = (): THREE.MeshStandardMaterial => Object.assign(new THREE.MeshStandardMaterial({ color: 0x8b9298, roughness: 0.5, metalness: 0.45 }), { name: 'Lead' });

/** How broad the wheel is across its paddles, where its outer bearing is, and how far its axle goes in through the wall. */
export const WHEEL = { broad: 0.55, bearing: 0.55, inwards: 1.7, paddles: 18 } as const;

/**
 * An undershot wheel, which the river turns by its paddles. Its axle points along x, out over the water, where it lies on
 * a stone pier that goes `down` from it to the river's bed. `turning` is all that goes round.
 */
export function waterWheel(library: MaterialLibrary, radius: number, down: number): { object: THREE.Group; turning: THREE.Object3D } {
  const wheel = new Parts(library);
  const about = (angle: number) => new THREE.Matrix4().makeRotationX(angle);
  const { broad, paddles } = WHEEL;
  const sides = 12;
  for (const x of [-broad / 2, broad / 2]) {
    for (const [far, deep] of [[radius * 0.9, 0.1], [radius * 0.62, 0.07]] as const) {
      const long = 2 * far * Math.tan(Math.PI / sides) + 0.03;
      for (let k = 0; k < sides; k++) wheel.add('Rough timber', box(0.06, deep, long, x, far, 0), about(((k + 0.5) / sides) * 2 * Math.PI));
    }
    // Its arms go from side to side past the axle, and hold it between them.
    for (let k = 0; k < 4; k++) for (const aside of [-0.09, 0.09]) wheel.add('Rough timber', box(0.05, radius * 1.8, 0.07, x, 0, aside), about((k * Math.PI) / 4));
  }
  for (let k = 0; k < paddles; k++) wheel.add('Rough timber', box(broad + 0.1, radius * 0.27, 0.03, 0, radius * 0.865, 0), about((k / paddles) * 2 * Math.PI));
  const [inner, outer] = [-WHEEL.inwards, WHEEL.bearing + 0.14];
  wheel.add('Rough timber', new THREE.CylinderGeometry(0.1, 0.1, outer - inner, 10).rotateZ(Math.PI / 2).translate((inner + outer) / 2, 0, 0));
  for (const x of [-0.16, 0.16, WHEEL.bearing - 0.1]) wheel.add('Wrought iron', new THREE.CylinderGeometry(0.112, 0.112, 0.045, 10).rotateZ(Math.PI / 2).translate(x, 0, 0));
  const turning = wheel.build('Water wheel');
  const pier = new Parts(library);
  const at = WHEEL.bearing + 0.02;
  pier.add('Carved stone', box(0.34, down - 0.1, 0.5, at + 0.05, -0.1 - (down - 0.1) / 2, 0)).add('Carved stone', box(0.42, 0.1, 0.6, at + 0.05, -0.16, 0));
  for (const z of [-0.15, 0.15]) pier.add('Rough timber', box(0.16, 0.26, 0.1, at, 0.01, z));
  const object = new THREE.Group();
  object.add(turning, pier.build('Its bearing'));
  return { object, turning };
}

/** A sluice's gate stands this high, against how wide it is. */
const GATE_HIGH = 0.95;

/**
 * A sluice across a stream: a timber gate in a frame, with an iron rack that a windlass winds up. The water goes along x.
 * Its foot is at −`width` / 2. `lift` raises it by a share from 0 to 1.
 */
export function sluice(library: MaterialLibrary, width: number): { object: THREE.Group; lift(share: number): void } {
  const high = width * GATE_HIGH;
  const [foot, head] = [-width / 2, -width / 2 + high * 2.05];
  const frame = new Parts(library);
  for (const z of [-1, 1]) frame.add('Rough timber', box(0.13, head - foot, 0.12, 0, (head + foot) / 2, z * (width / 2 + 0.05)));
  for (const z of [-1, 1]) frame.add('Carved stone', box(0.34, high * 1.08, 0.13, 0, foot + high * 0.54, z * (width / 2 + 0.17)));
  frame.add('Rough timber', box(0.2, 0.13, width + 0.34, 0, head, 0));
  for (const z of [-1, 1]) frame.add('Wrought iron', box(0.09, 0.19, 0.03, 0.14, head + 0.03, z * width * 0.3));
  const gate = new Parts(library);
  const boards = 5;
  for (let k = 0; k < boards; k++) gate.add('Rough timber', box(0.05, high, width / boards - 0.012, 0, foot + high / 2, ((k + 0.5) / boards - 0.5) * width));
  for (const y of [0.2, 0.8]) gate.add('Wrought iron', box(0.075, 0.05, width * 0.97, 0, foot + high * y, 0));
  // Its rack, up through the head of the frame.
  gate.add('Wrought iron', box(0.03, high * 1.32, 0.06, 0.1, foot + high * 1.4, 0));
  for (let k = 0; k < 15; k++) gate.add('Wrought iron', box(0.03, 0.022, 0.035, 0.1, foot + high * (0.8 + k * 0.085), 0.045));
  const windlass = new Parts(library);
  windlass.add('Wrought iron', new THREE.CylinderGeometry(0.03, 0.03, width + 0.3, 8).rotateX(Math.PI / 2).translate(0, 0, 0.12));
  windlass.add('Wrought iron', new THREE.TorusGeometry(0.2, 0.018, 6, 20).translate(0, 0, width / 2 + 0.24));
  for (let k = 0; k < 3; k++) windlass.add('Wrought iron', new THREE.CylinderGeometry(0.012, 0.012, 0.4, 6).rotateZ((k * Math.PI) / 3).translate(0, 0, width / 2 + 0.24));
  windlass.add('Rough timber', new THREE.CylinderGeometry(0.022, 0.026, 0.16, 8).rotateX(Math.PI / 2).translate(0, 0.2, width / 2 + 0.33));
  const [gateShape, windlassShape] = [gate.build('Gate'), windlass.build('Windlass')];
  windlassShape.position.set(0.17, head + 0.07, 0);
  const object = new THREE.Group();
  object.add(frame.build('Frame'), gateShape, windlassShape);
  return { object, lift(share) { gateShape.position.y = share * high * 0.92; windlassShape.rotation.z = share * 9; } };
}

/** Its rim is so far over its middle, and it holds water up to a little under that. */
const TANK = { high: 0.5, deep: 0.42 } as const;

/** A lead tank on two stone brackets against a wall, whose face is at x = 0. `fill` is the height of its water, from 0 to 1. */
export function tank(library: MaterialLibrary, width: number, water: THREE.Material): { object: THREE.Group; fill(share: number): void } {
  const { high, deep } = TANK;
  const [parts, own] = [new Parts(library), lead()];
  for (const z of [-1, 1]) {
    parts.addWith(own, box(deep, high, 0.03, deep / 2, 0, (z * width) / 2));
    parts.add('Carved stone', box(deep * 0.9, 0.12, 0.14, deep * 0.45, -high / 2 - 0.08, z * width * 0.32)).add('Carved stone', box(deep * 0.5, 0.12, 0.14, deep * 0.25, -high / 2 - 0.2, z * width * 0.32));
    parts.add('Wrought iron', box(0.012, high * 0.98, 0.035, deep + 0.008, 0, z * width * 0.3));
  }
  parts.addWith(own, box(0.03, high, width, deep - 0.015, 0, 0)).addWith(own, box(0.03, high, width, 0.015, 0, 0)).addWith(own, box(deep, 0.03, width, deep / 2, -high / 2 + 0.015, 0));
  // Cast on its front: a rim, and three round bosses.
  for (const y of [-0.42, 0.45]) parts.addWith(own, box(0.03, 0.04, width + 0.05, deep + 0.004, y * high, 0));
  for (const z of [-0.18, 0, 0.18]) parts.addWith(own, new THREE.CylinderGeometry(0.05, 0.06, 0.02, 12).rotateZ(-Math.PI / 2).translate(deep + 0.008, 0, z * width));
  const surface = new THREE.Mesh(stillWater(deep - 0.05, width - 0.05).translate(deep / 2, 0, 0), water);
  const object = new THREE.Group();
  object.add(parts.build('Tank'), surface);
  return { object, fill(share) { surface.position.y = high * (-0.42 + 0.8 * share); } };
}

/** Level water in an oblong, for the material that `flowing` makes. */
function stillWater(x: number, z: number): THREE.BufferGeometry {
  const shape = new THREE.PlaneGeometry(x, z, 4, 8).rotateX(-Math.PI / 2);
  const [place, uv] = [shape.getAttribute('position'), shape.getAttribute('uv')];
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + Math.hypot(place.getX(i), place.getZ(i)), POOL);
  return lit(shape);
}
/** The castle's own light for each corner, for a shape that the castle's materials draw: the open sky's, by a share. */
export function lit(shape: THREE.BufferGeometry, sky = 0.6): THREE.BufferGeometry {
  const count = shape.getAttribute('position').count;
  return shape.setAttribute('cornerLight', new THREE.BufferAttribute(new Uint8Array(Array.from({ length: count * 4 }, (_, i) => (i % 4 === 3 ? Math.round(sky * 255) : 0))), 4, true));
}

const PIPE = 0.045;

/** An upright pipe on a wall whose face is at x = 0, its middle at the middle of its `long`. */
export function uprightPipe(library: MaterialLibrary, long: number): THREE.Group {
  const [parts, own] = [new Parts(library), lead()];
  parts.addWith(own, new THREE.CylinderGeometry(PIPE, PIPE, long, 10).translate(0.08, 0, 0));
  for (let y = -long / 2 + 0.2; y < long / 2; y += 0.55) parts.addWith(own, new THREE.CylinderGeometry(PIPE * 1.35, PIPE * 1.35, 0.06, 10).translate(0.08, y, 0)).add('Wrought iron', box(0.09, 0.03, 0.15, 0.045, y - 0.08, 0));
  return parts.build('Pipe');
}

/** The squares of a panel of pipes: how many across and up, how wide each is, and the way the water goes, square by square from its top left. */
export const PANEL = { across: 5, up: 4, square: 0.27 } as const;
const COURSE: readonly (readonly [number, number])[] = [[1, 3], [1, 2], [2, 2], [3, 2], [3, 1], [2, 1], [1, 1], [1, 0]];
/** Which square's piece is the one that can be gone. */
const LOOSE = 4;

/** Pipes over the squares of a carved panel, on a wall whose face is at x = 0. `piece` is the one that can be out of its place. */
export function pipePanel(library: MaterialLibrary): { object: THREE.Group; piece: THREE.Object3D } {
  const { across, up, square } = PANEL;
  const [wide, high] = [across * square, up * square];
  const [parts, own] = [new Parts(library), lead()];
  parts.add('Carved stone', box(0.03, high, wide, 0.015, 0, 0));
  for (let i = 0; i <= across; i++) parts.add('Carved stone', box(0.055, high, i % across ? 0.022 : 0.05, 0.027, 0, (i / across - 0.5) * wide));
  for (let j = 0; j <= up; j++) parts.add('Carved stone', box(0.055, j % up ? 0.022 : 0.05, wide + 0.05, 0.027, (j / up - 0.5) * high, 0));
  parts.add('Carved stone', box(0.1, 0.06, wide + 0.16, 0.05, high / 2 + 0.05, 0));
  const middle = ([i, j]: readonly [number, number]) => new THREE.Vector3(0.095, ((j + 0.5) / up - 0.5) * high, -((i + 0.5) / across - 0.5) * wide);
  // From over the panel to under it.
  const places = [middle([COURSE[0][0], up]), ...COURSE.map(middle), middle([COURSE.at(-1)![0], -1])];
  const loose = new Parts(library);
  COURSE.forEach((_, k) => {
    const [before, here, after] = [places[k], places[k + 1], places[k + 2]];
    const [from, to] = [before.clone().lerp(here, 0.5), here.clone().lerp(after, 0.5)];
    const into = k === LOOSE ? loose : parts;
    // A straight piece, or a bend, with a collar at each of its ends.
    into.addWith(own, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, here, to), 8, PIPE, 9));
    for (const [end, other] of [[from, here], [to, here]]) {
      const way = other.clone().sub(end).normalize();
      into.addWith(own, new THREE.CylinderGeometry(PIPE * 1.4, PIPE * 1.4, 0.035, 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way)).translate(...end.clone().addScaledVector(way, 0.02).toArray()));
    }
  });
  const piece = loose.build('The loose piece');
  const object = new THREE.Group();
  object.add(parts.build('Panel'), piece);
  return { object, piece };
}

