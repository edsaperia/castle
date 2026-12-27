// The mouse: ears like dinner plates, a pointed nose that sniffs, tiny pink paws and a long bare tail, in a striped
// jumper, with a mask tied at the back and a little sack for whatever it finds.
import * as THREE from 'three';
import { bandsOf, bending, blob, eye, hanging, knot, maskBand, onBall, turnedBody, type Animal, type Bones, type Part } from './animal';

const COLOURS = {
  fur: 0xa39488,
  pale: 0xe9ddcd,
  pink: 0xe5a49a,
  nose: 0xd9707a,
  eye: 0x15110f,
  shine: 0xffffff,
  whisker: 0xf4eee4,
  /** Teal and cream, and dark blue breeches. */
  teal: 0x2f7f86,
  cream: 0xe8dcc0,
  breeches: 0x34415c,
  mask: 0x2b7c86,
  sack: 0xb08d5b,
  cord: 0x6b4c2c,
} as const;
type Colour = keyof typeof COLOURS;

const TAIL = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6'] as const;
const LINK = 0.15;
/** The head, and all on it, is drawn this much larger than its numbers here. */
const BIG = 1.16;
const BONES = {
  root: [undefined, [0, 0, 0]],
  hips: ['root', [0, 0.35, 0]],
  spine: ['hips', [0, 0.07, 0]],
  chest: ['spine', [0, 0.12, 0]],
  neck: ['chest', [0, 0.13, 0]],
  head: ['neck', [0, 0.04, 0]],
  earL: ['head', [-0.125 * BIG, 0.27 * BIG, 0.02]],
  earR: ['head', [0.125 * BIG, 0.27 * BIG, 0.02]],
  snout: ['head', [0, 0.115 * BIG, -0.15 * BIG]],
  armL: ['chest', [-0.12, 0.075, 0]],
  elbowL: ['armL', [-0.005, -0.135, 0]],
  handL: ['elbowL', [0, -0.12, 0]],
  armR: ['chest', [0.12, 0.075, 0]],
  elbowR: ['armR', [0.005, -0.135, 0]],
  handR: ['elbowR', [0, -0.12, 0]],
  legL: ['hips', [-0.075, -0.04, 0]],
  kneeL: ['legL', [0, -0.14, 0]],
  footL: ['kneeL', [0, -0.14, 0]],
  legR: ['hips', [0.075, -0.04, 0]],
  kneeR: ['legR', [0, -0.14, 0]],
  footR: ['kneeR', [0, -0.14, 0]],
  tail1: ['hips', [0, -0.03, 0.12]],
  tail2: ['tail1', [0, 0, LINK]],
  tail3: ['tail2', [0, 0, LINK]],
  tail4: ['tail3', [0, 0, LINK]],
  tail5: ['tail4', [0, 0, LINK]],
  tail6: ['tail5', [0, 0, LINK]],
} as const satisfies Bones;

/** The head, a ball a little wider than it is tall, about this place from its bone. */
const HEAD = [0.2, 0.18, 0.185] as const;
const MIDDLE = [0, 0.155, 0] as const;

function parts(): Part[] {
  const list: Part[] = [];
  const add = (bone: keyof typeof BONES, colour: Colour, ...shapes: THREE.BufferGeometry[]) => { for (const geometry of shapes) list.push({ bone, colour, geometry }); };

  // A pear of a body: breeches below, and the striped jumper over them, up to a rolled neck.
  add('hips', 'breeches', turnedBody([[0, -0.1], [0.09, -0.095], [0.145, -0.04], [0.155, 0.03]], 12));
  bandsOf([[0.163, 0], [0.165, 0.05], [0.15, 0.13]], 3).forEach((band, i) => add('hips', i % 2 ? 'cream' : 'teal', band.translate(0, 0.02, 0)));
  bandsOf([[0.152, -0.05], [0.13, 0.03], [0.095, 0.115]], 4).forEach((band, i) => add('chest', i % 2 ? 'teal' : 'cream', band));
  add('chest', 'teal', new THREE.TorusGeometry(0.075, 0.03, 4, 9).rotateX(Math.PI / 2).translate(0, 0.125, 0));
  // The sack on its back, tied at the neck, on a cord across the chest.
  add('chest', 'sack', blob(0.1, 0.105, 0.075, 0.015, -0.035, 0.185, 9, 7), new THREE.ConeGeometry(0.045, 0.07, 7).rotateX(Math.PI).translate(0.02, 0.09, 0.18));
  add('chest', 'cord', new THREE.TorusGeometry(0.026, 0.01, 4, 7).rotateX(Math.PI / 2).translate(0.02, 0.066, 0.18));
  add('chest', 'cord', new THREE.TorusGeometry(0.148, 0.011, 3, 14).scale(1, 1.05, 1).rotateX(Math.PI / 2).rotateZ(0.75).translate(0.005, 0.015, 0.005));

  // The head: round cheeks, pale below, and the pointed snout on a bone of its own, to sniff with.
  add('head', 'fur', blob(...HEAD, ...MIDDLE, 12, 8));
  add('head', 'pale', blob(0.135, 0.1, 0.13, 0, 0.085, -0.055, 10, 7));
  add('snout', 'pale', new THREE.ConeGeometry(0.075, 0.17, 9).rotateX(-Math.PI / 2).scale(1, 0.85, 1).translate(0, 0, -0.055));
  add('snout', 'fur', new THREE.ConeGeometry(0.06, 0.14, 8).rotateX(-Math.PI / 2).scale(1, 0.7, 1).translate(0, 0.028, -0.035));
  add('snout', 'nose', blob(0.027, 0.024, 0.024, 0, 0.006, -0.145, 7, 5));
  for (const side of [-1, 1]) {
    for (const up of [-0.28, 0, 0.28]) {
      add('snout', 'whisker', new THREE.ConeGeometry(0.0042, 0.17, 3).translate(0, 0.085, 0).rotateZ(-side * (Math.PI / 2 - up)).rotateY(side * 0.3).translate(side * 0.035, 0.002, -0.08));
    }
    for (const { colour, geometry } of eye(0.056)) add('head', colour, onBall(geometry, 0.19, -side * 0.5, 0.1, MIDDLE));
    add('head', 'pink', onBall(blob(0.03, 0.02, 0.008, 0, 0, 0, 7, 4), 0.178, -side * 0.82, -0.28, MIDDLE));
  }
  // The mask, right round, tied behind.
  add('head', 'mask', maskBand([0.21, 0.19, 0.195], MIDDLE, -0.1, 0.38));
  add('head', 'mask', ...knot(0.05).map((geometry) => geometry.translate(0, 0.18, 0.2)));
  // Each ear a dish, pink within.
  for (const [ear, side] of [['earL', -1], ['earR', 1]] as const) {
    const dish = (geometry: THREE.BufferGeometry) => geometry.rotateY(-side * 0.25).translate(side * 0.075, 0.11, 0);
    add(ear, 'fur', dish(blob(0.165, 0.165, 0.028, 0, 0, 0, 14, 6)));
    add(ear, 'pink', dish(blob(0.125, 0.125, 0.012, 0, -0.008, -0.022, 12, 4)));
  }
  for (const [arm, elbow, hand] of [['armL', 'elbowL', 'handL'], ['armR', 'elbowR', 'handR']] as const) {
    add(arm, 'teal', hanging(0.05, 0.047, 0.15, 7, 0.015));
    add(arm, 'cream', hanging(0.0505, 0.0495, 0.04, 7, -0.05));
    add(elbow, 'cream', hanging(0.047, 0.045, 0.05, 7, 0.01));
    add(elbow, 'teal', hanging(0.045, 0.048, 0.065, 7, -0.04));
    add(hand, 'pink', blob(0.036, 0.042, 0.033, 0, -0.015, 0, 7, 5));
    add(hand, 'pink', blob(0.014, 0.024, 0.014, arm === 'armL' ? 0.03 : -0.03, -0.008, -0.01, 5, 4));
  }
  for (const [leg, knee, foot] of [['legL', 'kneeL', 'footL'], ['legR', 'kneeR', 'footR']] as const) {
    add(leg, 'breeches', hanging(0.075, 0.06, 0.16, 8, 0.02));
    add(knee, 'breeches', hanging(0.062, 0.055, 0.06, 8, 0.015));
    add(knee, 'fur', hanging(0.036, 0.03, 0.13, 6, 0));
    add(foot, 'pink', blob(0.05, 0.032, 0.095, 0, 0.002, -0.035, 7, 5));
  }
  list.push({ bone: 'tail1', colour: 'pink', ...bending(TAIL, LINK, [0.03, 0.027, 0.025, 0.023, 0.021, 0.019, 0.017, 0.015, 0.013, 0.011, 0.009, 0.007, 0.002], 6) });
  return list;
}

/** Every 3.7 s, for most of a second, it sniffs. */
const SNIFF = { every: 3.7, lasts: 0.95 } as const;

export const MOUSE: Animal = {
  name: 'mouse', label: 'Mouse',
  bones: BONES, colours: COLOURS, parts,
  sizes: { head: BIG, snout: BIG, earL: BIG, earR: BIG },
  earTilt: -0.1, tailDroop: 0.75,
  crownAt: [0, 0.33 * BIG, 0.01],
  backAt: [0, 0, 0.26],
  shadow: 0.6,
  reach: {
    wall: { stretch: 1.5, raise: -0.3, out: 0.3, bend: 0.8, nod: 0.1 },
    ceiling: { up: 0.79, stretch: 1.85, raise: 0.25, out: 0.42, bend: 0.2, duck: 0.09 },
    rope: { up: 0.72, ahead: -0.2, stretch: 1.6, raise: -0.45, out: -0.25, bend: 0.4, look: 0.5 },
  },
  habits: {
    stride: 0.45, swing: 1.25,
    own(pose, { time, move, jog, rest, angle, falling }) {
      const into = time % SNIFF.every;
      const sniffing = into < SNIFF.lasts ? rest * Math.sin((into / SNIFF.lasts) * Math.PI) : 0;
      const [left, right] = pose.arms;
      const held = rest * (1 - falling);
      return {
        ...pose,
        fidget: sniffing * (0.5 + 0.5 * Math.sin(time * 40)),
        // Quick on its feet: it bobs as it scurries, and stands with its paws together before it, looking about.
        bob: pose.bob + 0.012 * move * (1 - falling) * Math.abs(Math.cos(angle)),
        head: { pitch: pose.head.pitch + 0.16 * sniffing, yaw: pose.head.yaw + rest * 0.12 * Math.sin(time * 0.8), roll: rest * 0.07 * Math.sin(time * 0.55) },
        arms: [
          { swing: left.swing + 0.55 * held, spread: left.spread + 0.12 - 0.42 * held, bend: left.bend + 1.15 * held },
          { swing: right.swing + 0.55 * held, spread: right.spread + 0.12 - 0.42 * held, bend: right.bend + 1.15 * held },
        ],
        // The tail curls to one side, to be seen from behind.
        tail: { sway: 0.3 + 0.2 * Math.sin(time * 1.3) + move * 0.25 * Math.sin(angle), lift: pose.tail.lift, curl: 0.3 + 0.1 * Math.sin(time * 0.9) - 0.12 * jog },
      };
    },
  },
  drive({ snout, earL, earR }, { fidget, grip }) {
    // Such ears have to go right back to be clear of a ceiling.
    for (const ear of [earL, earR]) ear.rotation.x += 0.95 * grip.ceiling;
    snout.rotation.set(0.14 * fidget, 0, 0);
    snout.scale.set(1 + 0.08 * fidget, 1, 1 - 0.1 * fidget);
  },
};
