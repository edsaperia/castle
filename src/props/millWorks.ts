// What a water wheel turns in a mill (docs/MACHINES.md): a pit wheel on its axle, whose pegs turn a lantern pinion on an
// upright shaft, and on that the millstones, up on a timber frame with a hopper over them, and a hoist for the sacks. In grid
// units. Each faces x, in from the wall that the axle comes through.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import { box, Parts } from './parts';

/** Heights over the floor, and how deep in the room each is from the wall. `gain` is how much faster the upright shaft goes than the wheel. */
export const MILL = {
  axle: 0.55,
  pit: { deep: 0.4, radius: 0.48, pegs: 24, gain: 24 / 9 },
  stones: { deep: 0.72, high: 1.16, radius: 0.4, thick: 0.1 },
  hoist: { deep: 1.62, high: 1.56 },
  /** The wheel that the sluice's chain is wound on: how far beside the middle of the stones, and out of the wall. */
  hand: { aside: 1, deep: 0.45, high: 0.5, radius: 0.27 },
} as const;
const { pit, stones, hoist } = MILL;
const PINION = { radius: (pit.radius - 0.05) / pit.gain, staves: 9 } as const;

const upright = (radius: number, from: number, to: number, sides = 12, top = radius) => new THREE.CylinderGeometry(top, radius, to - from, sides).translate(0, (from + to) / 2, 0);
const across = (radius: number, from: number, to: number, sides = 12) => new THREE.CylinderGeometry(radius, radius, to - from, sides).rotateZ(Math.PI / 2).translate((from + to) / 2, 0, 0);

export interface Turning { readonly object: THREE.Group; turn(moved: number): void }

/** On the wheel's axle, about its own middle. It turns about x. */
export function pitWheel(library: MaterialLibrary, radius: number): Turning {
  const parts = new Parts(library);
  const about = (angle: number) => new THREE.Matrix4().makeRotationX(angle);
  const pieces = 8;
  for (let k = 0; k < pieces; k++) parts.add('Rough timber', box(0.09, 0.13, 2 * radius * Math.tan(Math.PI / pieces) - 0.005, 0, radius - 0.065, 0), about((k * 2 * Math.PI) / pieces));
  for (let k = 0; k < 2; k++) for (const aside of [-0.075, 0.075]) parts.add('Rough timber', box(0.06, radius * 1.86, 0.07, 0, 0, aside), about((k * Math.PI) / 2));
  for (let k = 0; k < pit.pegs; k++) parts.add('Rough timber', across(0.021, 0.03, 0.15, 7).translate(0, radius - 0.05, 0), about(((k + 0.5) * 2 * Math.PI) / pit.pegs));
  parts.add('Rough timber', across(0.1, -pit.deep - 0.1, 0.1, 10)).add('Wrought iron', across(0.112, -0.13, -0.08, 10)).add('Wrought iron', across(0.112, 0.06, 0.1, 10));
  const object = new THREE.Group();
  const wheel = parts.build('Pit wheel');
  object.add(wheel);
  return { object, turn: (moved) => { wheel.rotation.x = moved; } };
}

/** An upright shaft from the floor to `high`, with the pinion that the pit wheel's pegs go into. It turns about its own length. */
export function uprightShaft(library: MaterialLibrary, high: number): Turning {
  const parts = new Parts(library);
  const at = MILL.axle + pit.radius - 0.05;
  parts.add('Rough timber', upright(0.05, 0.12, high, 8));
  for (const y of [at - 0.1, at + 0.1]) parts.add('Rough timber', upright(PINION.radius + 0.035, y - 0.018, y + 0.018, 16));
  for (let k = 0; k < PINION.staves; k++) { const turn = (k * 2 * Math.PI) / PINION.staves; parts.add('Wrought iron', upright(0.014, at - 0.1, at + 0.1, 6).translate(Math.cos(turn) * PINION.radius, 0, Math.sin(turn) * PINION.radius)); }
  for (const y of [0.16, high - 0.1]) parts.add('Wrought iron', upright(0.06, y - 0.02, y + 0.02, 10));
  const object = new THREE.Group();
  const shaft = parts.build('Upright shaft');
  // Its foot turns in an iron cup on a beam.
  object.add(shaft, new Parts(library).add('Rough timber', box(0.2, 0.1, 0.9, 0, 0.05, 0)).add('Wrought iron', upright(0.07, 0.1, 0.14, 10)).build('Its bearing'));
  return { object, turn: (moved) => { shaft.rotation.y = moved; } };
}

/** How far round the hand wheel goes as the chain runs out from end to end, in radians. */
const HAND_TURNS = 11;
/** An iron hand wheel with grips on its rim, between two posts on the floor, and the drum on its axle that a chain is wound on. About its axle, `high` over the floor. */
export function handWheel(library: MaterialLibrary, radius: number, high: number): Turning {
  const wheel = new Parts(library);
  const about = (angle: number) => new THREE.Matrix4().makeRotationX(angle);
  wheel.add('Wrought iron', new THREE.TorusGeometry(radius, 0.02, 6, 28).rotateY(Math.PI / 2).translate(0.1, 0, 0)).add('Wrought iron', across(0.022, -0.17, 0.17, 8)).add('Wrought iron', across(0.05, 0.07, 0.13, 10));
  for (let k = 0; k < 6; k++) wheel.add('Wrought iron', box(0.02, radius, 0.024, 0.1, radius / 2, 0), about((k * Math.PI) / 3)).add('Rough timber', across(0.016, 0.1, 0.2, 7).translate(0, radius, 0), about(((k + 0.5) * Math.PI) / 3));
  wheel.add('Rough timber', across(0.075, -0.1, 0.05, 12));
  for (let k = 0; k < 4; k++) wheel.add('Wrought iron', new THREE.TorusGeometry(0.083, 0.011, 4, 14).rotateY(Math.PI / 2).translate(-0.08 + k * 0.035, 0, 0));
  const stand = new Parts(library);
  for (const x of [-0.14, 0.24]) stand.add('Rough timber', box(0.05, high + 0.09, 0.1, x, (0.09 - high) / 2, 0)).add('Rough timber', box(0.07, 0.06, 0.42, x, 0.03 - high, 0));
  stand.add('Wrought iron', across(0.02, 0.16, 0.24, 8));
  const object = new THREE.Group();
  const own = wheel.build('Hand wheel');
  object.add(own, stand.build('Its posts'));
  return { object, turn: (moved) => { own.rotation.x = moved * HAND_TURNS; } };
}

/** How far the frame under the stones goes to each side, and in and out. */
export const FRAME = { aside: 0.56, deep: 0.5 } as const;

/** The stones on their frame, about the shaft's foot on the floor: the lower lies still, and the upper turns on it. */
export function millstones(library: MaterialLibrary, radius: number): Turning {
  const still = new Parts(library);
  const { high, thick } = stones;
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    still.add('Rough timber', box(0.11, high - 0.12, 0.11, x * FRAME.deep, (high - 0.12) / 2, z * FRAME.aside));
    // A brace from each post to the beam over it.
    still.add('Rough timber', box(0.07, 0.34, 0.07), new THREE.Matrix4().makeTranslation(x * FRAME.deep, high - 0.26, z * (FRAME.aside - 0.13)).multiply(new THREE.Matrix4().makeRotationX(z * 0.8)));
  }
  for (const z of [-1, 1]) still.add('Rough timber', box(FRAME.deep * 2 + 0.24, 0.12, 0.13, 0, high - 0.12, z * FRAME.aside));
  for (let k = 0; k < 7; k++) still.add('Rough timber', box((FRAME.deep * 2 + 0.2) / 7 - 0.01, 0.045, FRAME.aside * 2 + 0.24, ((k + 0.5) / 7 - 0.5) * (FRAME.deep * 2 + 0.2), high - 0.035, 0));
  still.add('Carved stone', upright(radius, high, high + thick - 0.006, 22));
  // The hopper on its legs, full of grain, with the shoe that shakes it out into the stone's eye.
  const top = high + 2 * thick;
  for (const x of [-1, 1]) for (const z of [-1, 1]) still.add('Rough timber', box(0.035, 0.3, 0.035, x * 0.2, top + 0.13, z * (radius + 0.03)));
  for (const x of [-1, 1]) still.add('Rough timber', box(0.035, 0.035, radius * 2 + 0.1, x * 0.2, top + 0.24, 0));
  still.add('Rough timber', new THREE.CylinderGeometry(0.3, 0.07, 0.26, 4, 1, true).rotateY(Math.PI / 4).translate(0, top + 0.25, 0)).add('Rough timber', box(0.2, 0.03, 0.1, 0.05, top + 0.1, 0));
  still.addWith(plain(0xd9b468, 'Grain'), new THREE.ConeGeometry(0.2, 0.07, 12).translate(0, top + 0.355, 0));
  // The meal comes down a chute to a sack.
  still.add('Rough timber', box(0.12, 0.5, 0.05), new THREE.Matrix4().makeTranslation(FRAME.deep + 0.12, high - 0.33, 0.2).multiply(new THREE.Matrix4().makeRotationZ(0.45)));
  still.addWith(plain(SACKCLOTH, 'Sackcloth'), sack(0.42).translate(FRAME.deep + 0.26, 0, 0.2));
  const runner = new Parts(library);
  runner.add('Carved stone', new THREE.RingGeometry(0.06, radius, 22).rotateX(-Math.PI / 2).translate(0, high + 2 * thick, 0)).add('Carved stone', new THREE.CylinderGeometry(radius, radius, thick - 0.006, 22, 1, true).translate(0, high + 1.5 * thick, 0));
  // An iron band, and marks cut in its top, by which it is seen to turn.
  runner.add('Wrought iron', new THREE.CylinderGeometry(radius + 0.006, radius + 0.006, 0.025, 22, 1, true).translate(0, high + 1.5 * thick, 0)).add('Wrought iron', box(0.16, 0.02, 0.035, 0, high + 2 * thick, 0));
  for (let k = 0; k < 3; k++) runner.add('Wrought iron', box(0.09, 0.012, 0.03, radius * 0.72, high + 2 * thick, 0), new THREE.Matrix4().makeRotationY((k * 2 * Math.PI) / 3));
  const object = new THREE.Group();
  const upper = runner.build('Runner stone');
  object.add(still.build('Frame'), upper);
  return { object, turn: (moved) => { upper.rotation.y = moved; } };
}

const SACKCLOTH = 0xc4aa7c;
const plain = (color: number, name: string) => Object.assign(new THREE.MeshStandardMaterial({ color, roughness: 0.95 }), { name });
/** A full sack, standing on the floor and tied at its neck. */
function sack(high: number): THREE.BufferGeometry {
  const profile = [[0, 0], [0.26, 0.01], [0.33, 0.1], [0.34, 0.36], [0.3, 0.62], [0.2, 0.78], [0.075, 0.85], [0.13, 0.97], [0.1, 1], [0, 0.96]] as const;
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r * high, y * high)), 12);
}

/**
 * A beam out from the frame with a pulley at its end, whose rope the upright shaft winds: it takes a sack up from the floor
 * and lets it down again. About the floor under the pulley, whose middle is at `high`. A whole trip up is a move of 1.
 */
export function sackHoist(library: MaterialLibrary, high: number): Turning & { /** The sack is off its hook, and stands further in, for somebody else to go up. */ bare(isBare: boolean): void } {
  const still = new Parts(library);
  const back = -(hoist.deep - stones.deep);
  const [post, wheel] = [back + FRAME.deep, 0.1];
  for (const z of [-0.075, 0.075]) still.add('Rough timber', box(-post + 0.16, 0.09, 0.05, post / 2 + 0.05, high + 0.02, z));
  still.add('Rough timber', box(0.11, high - stones.high + 0.12, 0.11, post, (high + stones.high + 0.04) / 2, 0));
  still.add('Rough timber', box(0.07, 0.42, 0.06), new THREE.Matrix4().makeTranslation(post + 0.17, high - 0.13, 0).multiply(new THREE.Matrix4().makeRotationZ(-0.85)));
  const sheave = new Parts(library);
  sheave.add('Wrought iron', new THREE.CylinderGeometry(wheel, wheel, 0.03, 16).rotateX(Math.PI / 2)).add('Rough timber', new THREE.CylinderGeometry(wheel * 0.6, wheel * 0.6, 0.05, 10).rotateX(Math.PI / 2)).add('Wrought iron', new THREE.CylinderGeometry(0.016, 0.016, 0.22, 7).rotateX(Math.PI / 2));
  const cord = plain(0x9c8258, 'Rope');
  // Back from the pulley to the shaft.
  still.addWith(cord, across(0.012, back, 0, 6).translate(0, high + wheel, 0));
  const [object, turns] = [new THREE.Group(), sheave.build('Sheave')];
  turns.position.y = high;
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6).translate(wheel, -0.5, 0), cord);
  const tall = 0.46;
  const load = new THREE.Mesh(sack(tall).translate(wheel, 0, 0), plain(SACKCLOTH, 'Sackcloth'));
  load.castShadow = load.receiveShadow = rope.castShadow = rope.receiveShadow = true;
  // On the rope's end, where the sack's neck is.
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 5, 12, 4.4).rotateZ(-1).translate(wheel, 0, 0), new THREE.MeshStandardMaterial({ color: 0x3a3a3e, roughness: 0.6, metalness: 0.5 }));
  hook.visible = false;
  object.add(still.build('Hoist'), turns, rope, load, hook);
  let isBare = false;
  const [low, most] = [0.01, high - tall - 0.24];
  return {
    object,
    bare(is) {
      [isBare, hook.visible] = [is, is];
      if (is) load.position.set(0.75, low, 0); else load.position.set(0, load.position.y, 0);
    },
    turn(moved) {
      // Up, and down again, slower at each end.
      const share = (1 - Math.cos(moved * Math.PI)) / 2;
      const by = low + (most - low) * share;
      if (!isBare) load.position.y = by;
      hook.position.y = by + tall * 0.93 - 0.03;
      rope.position.y = high;
      rope.scale.y = high - by - tall * 0.93;
      turns.rotation.z = -(by / wheel);
    },
  };
}
