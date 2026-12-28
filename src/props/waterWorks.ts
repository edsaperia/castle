// The parts of a castle's machines that water goes through (docs/MACHINES.md): a wheel, a sluice, and a copper tank and pipes. Each is
// about its own middle, in grid units, and faces along x.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import { addCopper, collar, gooseFoot, gooseHead, wholeGoose, pipeBend, pipeRun, rivets, ROUND_EDGE, wetAt, type Wet } from './copperWork';
import { box, Parts } from './parts';
import { POOL } from './water';
import { PADDLES, WHEEL } from './waterWheelSizes';
import { PANEL as PIPES_PANEL } from '../minigames/pipes/measures';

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
  for (let k = 0; k < paddles; k++) wheel.add('Rough timber', box(broad + PADDLES.wider, radius * PADDLES.long, 0.03, 0, radius * PADDLES.middle, 0), about((k / paddles) * 2 * Math.PI));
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

/**
 * A copper tank on two stone brackets against a wall, whose face is at x = 0: beaten sheets riveted at their edges, green at
 * the water line and under the seams, with a goose's head for what runs over. `fill` is the height of its water, from 0 to 1.
 */
export function tank(library: MaterialLibrary, width: number, water: THREE.Material): { object: THREE.Group; fill(share: number): void } {
  const { high, deep } = TANK;
  const parts = new Parts(library);
  const line = high * 0.36;
  /** Green in a wavering band where the water stands, with runs that have dripped from it, and along the foot. */
  const wet: Wet = (x, y, z) => {
    const wave = Math.sin(z * 9) * 0.5 + Math.sin(z * 23 + x * 11) * 0.5;
    const drip = Math.max(0, Math.sin(z * 31 + 1) * Math.sin(z * 13)) * 0.3;
    return Math.max(1 - Math.abs(y - line - 0.012 * wave) / 0.045, y < line ? 0.8 - (line - y) / Math.max(0.02, drip) : 0, 0.75 - (y + high / 2) / (0.05 + 0.03 * wave), 0);
  };
  const sheet = (wide: number, tall: number, thick: number) => new THREE.BoxGeometry(wide, tall, thick, Math.max(1, Math.round(wide / 0.06)), Math.max(1, Math.round(tall / 0.035)), Math.max(1, Math.round(thick / 0.06)));
  for (const z of [-1, 1]) {
    addCopper(parts, library, sheet(deep, high, 0.02).translate(deep / 2, 0, (z * width) / 2), wet);
    parts.add('Carved stone', box(deep * 0.9, 0.12, 0.14, deep * 0.45, -high / 2 - 0.08, z * width * 0.32)).add('Carved stone', box(deep * 0.5, 0.12, 0.14, deep * 0.25, -high / 2 - 0.2, z * width * 0.32));
  }
  addCopper(parts, library, sheet(0.02, high, width).translate(deep, 0, 0), wet);
  addCopper(parts, library, sheet(0.02, high, width).translate(0.01, 0, 0), wet);
  addCopper(parts, library, sheet(deep, 0.02, width).translate(deep / 2, -high / 2 + 0.01, 0), wet);
  // A rolled rim, a band at the foot, and straps between, all riveted.
  const corner = (y: number) => [[0, -1], [1, -1], [1, 1], [0, 1]].map(([x, z]) => new THREE.Vector3(x * (deep + 0.012), y, (z * (width + 0.024)) / 2));
  for (const [y, thick] of [[high / 2, 0.026], [-high / 2 + 0.02, 0.018]] as const) {
    const at = corner(y);
    for (let k = 0; k < 3; k++) addCopper(parts, library, pipeRun(thick, at[k], at[k + 1]), wet);
    for (const k of [1, 2]) addCopper(parts, library, new THREE.SphereGeometry(thick * 1.25, 8, 6).translate(at[k].x, at[k].y, at[k].z), wet);
  }
  const out = new THREE.Vector3(1, 0, 0);
  for (const z of [-0.5, -0.17, 0.17, 0.5]) {
    const middle = z * (width - 0.09);
    addCopper(parts, library, sheet(0.014, high * 0.93, 0.07).translate(deep + 0.014, 0, middle), wet);
    for (const shape of rivets(Array.from({ length: 6 }, (_, k) => new THREE.Vector3(deep + 0.02, (k / 5 - 0.5) * high * 0.8, middle)), 0.012, out)) addCopper(parts, library, shape, wet);
  }
  // What runs over comes out of a goose, whose neck reaches out from the front.
  const { shapes } = gooseHead(0.3);
  for (const shape of shapes) addCopper(parts, library, shape.rotateZ(-0.5).translate(deep + 0.03, high * 0.13, 0), wetAt([new THREE.Vector3(deep + 0.03, high * 0.16, 0)], 0.08, 0.02), ROUND_EDGE);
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

/** How far a pipe's middle is out from the wall. */
const OFF = 0.095;

/** An upright pipe on a wall whose face is at x = 0, its middle at the middle of its `long`. */
export function uprightPipe(library: MaterialLibrary, long: number): THREE.Group {
  const parts = new Parts(library);
  const at = (y: number) => new THREE.Vector3(OFF, y, 0);
  const count = Math.max(1, Math.round(long / 0.6));
  const joints = Array.from({ length: count }, (_, k) => at(((k + 0.5) / count - 0.5) * long));
  const wet = wetAt(joints);
  addCopper(parts, library, pipeRun(PIPE, at(-long / 2), at(long / 2)), wet);
  for (const joint of joints) {
    addCopper(parts, library, collar(PIPE, joint, new THREE.Vector3(0, 1, 0)), wet);
    // It stands on a goose's foot, spread on the wall under the collar, where there is wall enough.
    if (long > 0.5) for (const shape of gooseFoot(0.32)) addCopper(parts, library, shape.translate(0.002, joint.y - 0.12, 0), wet);
    parts.add('Wrought iron', box(OFF, 0.02, 0.03, OFF / 2, joint.y - 0.06, 0));
  }
  return parts.build('Pipe');
}

/** The panel is stone, with a pipe to every square that has one. A copper goose sits under it, and a copper bowl stands before her. */
export const PANEL = PIPES_PANEL;
/** The glass in the middle of each piece, by which one sees whether there is water in it. */
const GLASS = { radius: 0.03, dry: 0x2b2119, wet: 0x7fd0f2 } as const;
/** Up, and to the right of one who looks at the wall. */
const ABOUT = (turns: number) => (-turns * Math.PI) / 2;

export interface PipePanel {
  readonly object: THREE.Group;
  /** Puts a piece, or none, on each square, in place of those there were. */
  lay(pieces: readonly ('straight' | 'bend' | undefined)[]): void;
  /** Each piece turned so many quarters with the clock, and the squares that have water in them. */
  show(turns: readonly number[], wet: ReadonlySet<number>): void;
}

/** Pipes over the squares of a carved panel, on a wall whose face is at x = 0, each to be turned about its own middle. */
export function pipePanel(library: MaterialLibrary, outs: readonly number[], foot: number): PipePanel {
  const { across, up, square } = PANEL;
  const [wide, high] = [across * square, up * square];
  const parts = new Parts(library);
  parts.add('Carved stone', box(0.03, high, wide, 0.015, 0, 0));
  for (let i = 0; i <= across; i++) parts.add('Carved stone', box(0.055, high, i % across ? 0.022 : 0.05, 0.027, 0, (i / across - 0.5) * wide));
  for (let j = 0; j <= up; j++) parts.add('Carved stone', box(0.055, j % up ? 0.022 : 0.05, wide + 0.05, 0.027, (j / up - 0.5) * high, 0));
  parts.add('Carved stone', box(0.1, 0.06, wide + 0.16, 0.05, high / 2 + 0.05, 0));
  const column = (i: number) => -((i + 0.5) / across - 0.5) * wide;
  const half = square / 2;
  const [dry, wet, dark] = [GLASS.dry, GLASS.wet, 0x150f0b].map((color) => new THREE.MeshBasicMaterial({ color }));
  // Under the panel the first goes down into the floor, and the other to the goose, just under it.
  outs.forEach((at, k) => {
    const [from, to] = [new THREE.Vector3(OFF, -high / 2 + 0.01, column(at)), new THREE.Vector3(OFF, k ? -high / 2 - 0.09 : -foot, column(at))];
    addCopper(parts, library, pipeRun(PIPE, from, to), wetAt([from]));
    addCopper(parts, library, collar(PIPE, from.clone().setY(from.y - 0.04), new THREE.Vector3(0, 1, 0)), wetAt([from]));
  });
  const shapes = (['straight', 'bend'] as const).map((kind) => {
    const own = new Parts(library);
    const [from, middle, to] = [new THREE.Vector3(OFF, half, 0), new THREE.Vector3(OFF, 0, 0), kind === 'straight' ? new THREE.Vector3(OFF, -half, 0) : new THREE.Vector3(OFF, 0, -half)];
    const green = wetAt([from], 0.06, 0.1);
    addCopper(own, library, kind === 'straight' ? pipeRun(PIPE, from, to) : pipeBend(PIPE, from, middle, to), green);
    for (const end of [from, to]) addCopper(own, library, collar(PIPE * 0.92, end.clone().lerp(middle, 0.17), middle.clone().sub(end)), green);
    // Where the glass is, half way along.
    const at = kind === 'straight' ? middle : new THREE.Vector3(OFF, half / 4, -half / 4);
    addCopper(own, library, new THREE.CylinderGeometry(GLASS.radius + 0.009, GLASS.radius + 0.012, PIPE, 16).rotateZ(-Math.PI / 2).translate(OFF + PIPE * 0.75, at.y, at.z));
    // It is dark in the ends that are open.
    for (const end of [from, to]) own.addWith(dark, new THREE.CircleGeometry(PIPE * 0.98, 12).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), end.clone().sub(middle).normalize())).translate(end.x + (middle.x - end.x) * 0.02, end.y + (middle.y - end.y) * 0.02, end.z + (middle.z - end.z) * 0.02));
    return { made: own.build('Pipe'), glass: new THREE.CircleGeometry(GLASS.radius, 14).rotateY(Math.PI / 2).translate(OFF + PIPE * 1.27, at.y, at.z) };
  });
  const object = new THREE.Group();
  object.add(parts.build('Panel'));
  let turned: { k: number; piece: THREE.Group; eye: THREE.Mesh }[] = [];
  const laid = (pieces: readonly ('straight' | 'bend' | undefined)[]) => pieces.flatMap((kind, k) => {
    if (!kind) return [];
    const { made, glass } = shapes[kind === 'straight' ? 0 : 1];
    const [piece, eye] = [new THREE.Group(), new THREE.Mesh(glass, dry)];
    piece.add(made.clone(), eye);
    piece.position.set(0, (Math.floor(k / across) + 0.5) * square - high / 2, column(k % across));
    object.add(piece);
    return [{ k, piece, eye }];
  });
  return {
    object,
    lay(pieces) {
      for (const { piece } of turned) object.remove(piece);
      turned = laid(pieces);
    },
    show(turns, squares) {
      for (const { k, piece, eye } of turned) {
        piece.rotation.x = ABOUT(turns[k]);
        eye.material = squares.has(k) ? wet : dry;
      }
    },
  };
}

/** The goose sits on a stone under the panel, against the wall, and so far below `high` is the top of her head; the pipe comes into her back. She looks along the wall to the left, over a bowl, so that who stands before her sees her from the side. */
const GOOSE = { under: 0.02, stone: 0.05, out: 0.105, bowl: 0.12, tall: 0.09 } as const;
const POLISHED = () => -0.6;

/** A copper goose who sits under the pipes, the panel's foot `high` over the floor, and a bowl on the floor before her. `pour` is how far the water has got: it runs from her beak, and the bowl fills. */
export function pouringGoose(library: MaterialLibrary, high: number): { object: THREE.Group; pour(share: number): void } {
  const parts = new Parts(library);
  const { bowl, tall, stone, out, under } = GOOSE;
  const goose = wholeGoose(high - under - stone);
  // Her back is under the pipe's end, and she looks along the wall to the left of one who looks at it.
  const { back } = goose;
  const seated = (shape: THREE.BufferGeometry) => shape.rotateY(-Math.PI / 2).translate(out, stone, -back.x);
  const spot = ({ x, y }: THREE.Vector3) => new THREE.Vector3(out, stone + y, x - back.x);
  const tip = spot(goose.beak);
  for (const shape of goose.shapes) addCopper(parts, library, seated(shape), wetAt([spot(back)], 0.05, 0.06), ROUND_EDGE);
  for (const shape of goose.polished) addCopper(parts, library, seated(shape), POLISHED, ROUND_EDGE);
  for (const shape of goose.eyes) parts.add('Wrought iron', seated(shape));
  const [from, to] = [new THREE.Vector3(OFF, high - 0.08, 0), spot(back).setY(stone + back.y - 0.03)];
  if (from.y > to.y) addCopper(parts, library, pipeRun(PIPE * 0.8, from, to), wetAt([to]));
  parts.add('Carved stone', box(0.17, stone, 0.34, 0.085, stone / 2, 0.01));
  // A copper one, for against the wall a stone one was hardly seen.
  addCopper(parts, library, new THREE.LatheGeometry([[0, 0], [bowl * 0.62, 0], [bowl * 0.66, tall * 0.16], [bowl * 0.5, tall * 0.3], [bowl * 0.95, tall * 0.8], [bowl, tall], [bowl * 0.88, tall], [bowl * 0.7, tall * 0.62], [0, tall * 0.45]].map(([r, up]) => new THREE.Vector2(r, up)), 20).translate(Math.max(tip.x, bowl + 0.01), 0, tip.z + 0.03), wetAt([new THREE.Vector3(tip.x, tall, tip.z + 0.03)], bowl * 0.9, 0.05));
  const water = new THREE.MeshBasicMaterial({ color: 0xbfe3ee, transparent: true, opacity: 0.62, depthWrite: false });
  const [stream, lies] = [new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.02, 1, 8).translate(0, -0.5, 0), water), new THREE.Mesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), water)];
  stream.position.copy(tip);
  const object = new THREE.Group();
  object.add(parts.build('Goose'), stream, lies);
  return {
    object,
    pour(share) {
      const top = tall * (0.5 + 0.42 * share);
      stream.visible = lies.visible = share > 0.01;
      stream.scale.set(1, (tip.y - top) * Math.min(1, share * 6), 1);
      lies.position.set(Math.max(tip.x, bowl + 0.01), top, tip.z + 0.03);
      lies.scale.setScalar(bowl * (0.6 + 0.29 * share));
    },
  };
}
