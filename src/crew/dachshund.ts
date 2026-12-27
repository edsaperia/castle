// The dachshund: a great length of dog on hardly any legs, with long ears that swing, a long nose and a tail that is
// never still, in a knitted green jumper as long as it is and a flat cap.
import * as THREE from 'three';
import { bandsOf, bending, blob, eye, hanging, onBall, turnedBody, type Animal, type Bones, type Part } from './animal';

const COLOURS = {
  fur: 0x6f3f24,
  ear: 0x4c2917,
  tan: 0xc98a4e,
  nose: 0x17110f,
  eye: 0x15100d,
  shine: 0xffffff,
  /** A jumper in two greens, and a tweed cap. */
  green: 0x5f7a45,
  greenDark: 0x4c6538,
  cap: 0x7d7560,
  capDark: 0x5f5847,
  leather: 0x4a3120,
  brass: 0xb8954f,
} as const;
type Colour = keyof typeof COLOURS;

const TAIL = ['tail1', 'tail2', 'tail3'] as const;
const LINK = 0.15;
/** The head, and all on it, is drawn this much larger than its numbers here. */
const BIG = 1.32;
const BONES = {
  root: [undefined, [0, 0, 0]],
  hips: ['root', [0, 0.25, 0]],
  spine: ['hips', [0, 0.21, 0]],
  chest: ['spine', [0, 0.3, 0]],
  neck: ['chest', [0, 0.2, 0]],
  head: ['neck', [0, 0.06, 0]],
  earL: ['head', [-0.128 * BIG, 0.195 * BIG, 0.03]],
  earR: ['head', [0.128 * BIG, 0.195 * BIG, 0.03]],
  armL: ['chest', [-0.115, 0.07, 0]],
  elbowL: ['armL', [-0.005, -0.15, 0]],
  handL: ['elbowL', [0, -0.13, 0]],
  armR: ['chest', [0.115, 0.07, 0]],
  elbowR: ['armR', [0.005, -0.15, 0]],
  handR: ['elbowR', [0, -0.13, 0]],
  legL: ['hips', [-0.085, -0.03, 0]],
  kneeL: ['legL', [0, -0.095, 0]],
  footL: ['kneeL', [0, -0.095, 0]],
  legR: ['hips', [0.085, -0.03, 0]],
  kneeR: ['legR', [0, -0.095, 0]],
  footR: ['kneeR', [0, -0.095, 0]],
  tail1: ['hips', [0, -0.01, 0.14]],
  tail2: ['tail1', [0, 0, LINK]],
  tail3: ['tail2', [0, 0, LINK]],
} as const satisfies Bones;

const HEAD = [0.158, 0.15, 0.165] as const;
const MIDDLE = [0, 0.13, 0] as const;

function parts(): Part[] {
  const list: Part[] = [];
  const add = (bone: keyof typeof BONES, colour: Colour, ...shapes: THREE.BufferGeometry[]) => { for (const geometry of shapes) list.push({ bone, colour, geometry }); };

  // The long body, all of it jumper but the seat, ribbed in two greens; each length overlaps the next, to bend.
  add('hips', 'fur', turnedBody([[0, -0.1], [0.1, -0.09], [0.15, -0.03], [0.155, 0.04]], 12));
  bandsOf([[0.162, 0], [0.17, 0.09], [0.156, 0.23]], 4).forEach((band, i) => add('hips', i % 2 ? 'greenDark' : 'green', band));
  bandsOf([[0.158, -0.02], [0.142, 0.15], [0.14, 0.32]], 6).forEach((band, i) => add('spine', i % 2 ? 'greenDark' : 'green', band));
  bandsOf([[0.142, -0.02], [0.138, 0.06], [0.115, 0.14], [0.08, 0.2]], 5).forEach((band, i) => add('chest', i % 2 ? 'greenDark' : 'green', band));
  add('chest', 'green', new THREE.TorusGeometry(0.082, 0.036, 4, 10).rotateX(Math.PI / 2).translate(0, 0.205, 0));
  // A belt, low, with one pouch behind the hip.
  add('hips', 'leather', new THREE.CylinderGeometry(0.176, 0.176, 0.034, 12).translate(0, 0.06, 0));
  add('hips', 'brass', new THREE.BoxGeometry(0.046, 0.042, 0.014).translate(0, 0.06, -0.175));
  add('hips', 'leather', new THREE.BoxGeometry(0.095, 0.085, 0.05).translate(0, 0, 0.19).rotateY(0.75).translate(0, 0.035, 0));
  add('hips', 'brass', blob(0.011, 0.011, 0.008, 0, 0.03, 0.217, 5, 4).rotateY(0.75));

  add('neck', 'fur', new THREE.CylinderGeometry(0.075, 0.085, 0.14, 9).translate(0, 0.05, 0));
  // The head: a low skull, a long muzzle tan below, tan eyebrows, and a big nose.
  add('head', 'fur', blob(...HEAD, ...MIDDLE, 12, 8));
  add('head', 'fur', new THREE.CylinderGeometry(0.05, 0.1, 0.2, 10).rotateX(-Math.PI / 2).scale(1, 0.8, 1).translate(0, 0.105, -0.2));
  add('head', 'tan', new THREE.CylinderGeometry(0.052, 0.1, 0.204, 9).rotateX(-Math.PI / 2).scale(1.02, 0.62, 1).translate(0, 0.078, -0.2));
  add('head', 'tan', blob(0.053, 0.044, 0.04, 0, 0.087, -0.298, 8, 5));
  add('head', 'nose', blob(0.036, 0.029, 0.03, 0, 0.126, -0.315, 7, 5));
  for (const side of [-1, 1]) {
    for (const { colour, geometry } of eye(0.046)) add('head', colour, onBall(geometry, 0.153, -side * 0.55, 0.14, MIDDLE));
    add('head', 'tan', onBall(blob(0.027, 0.016, 0.014, 0, 0, 0, 7, 5).rotateZ(-side * 0.25), 0.158, -side * 0.42, 0.53, MIDDLE));
    add('head', 'tan', onBall(blob(0.05, 0.045, 0.02, 0, 0, 0, 8, 5), 0.145, -side * 0.75, -0.25, MIDDLE));
  }
  // The flat cap, wide and soft, pulled forward to a short peak, with a button.
  const worn = (geometry: THREE.BufferGeometry) => geometry.rotateX(0.24).rotateZ(-0.07).translate(0, 0.25, 0.035);
  add('head', 'cap', worn(blob(0.156, 0.06, 0.162, 0, 0.02, 0.005, 10, 5)));
  add('head', 'capDark', worn(new THREE.CylinderGeometry(0.138, 0.136, 0.044, 12)));
  add('head', 'capDark', worn(blob(0.1, 0.014, 0.075, 0, 0.002, -0.14, 9, 4)));
  add('head', 'capDark', worn(blob(0.018, 0.012, 0.018, 0, 0.081, 0.005, 6, 4)));
  // The ears hang from high on the head, wide at the foot.
  for (const [ear, side] of [['earL', -1], ['earR', 1]] as const) {
    // Turned a little to the back, for their breadth to be seen from there.
    add(ear, 'ear', blob(0.026, 0.165, 0.098, 0, -0.145, 0, 8, 7).rotateY(side * 0.55), blob(0.034, 0.06, 0.055, 0, -0.03, 0, 6, 4));
  }
  for (const [arm, elbow, hand] of [['armL', 'elbowL', 'handL'], ['armR', 'elbowR', 'handR']] as const) {
    add(arm, 'green', hanging(0.056, 0.052, 0.17, 8, 0.02));
    add(elbow, 'green', hanging(0.052, 0.048, 0.08, 8, 0.01));
    add(elbow, 'greenDark', hanging(0.056, 0.056, 0.035, 8, -0.06));
    add(elbow, 'tan', hanging(0.042, 0.04, 0.05, 7, -0.085));
    add(hand, 'tan', blob(0.05, 0.048, 0.05, 0, -0.015, -0.005, 7, 5));
  }
  for (const [leg, knee, foot] of [['legL', 'kneeL', 'footL'], ['legR', 'kneeR', 'footR']] as const) {
    add(leg, 'fur', hanging(0.08, 0.062, 0.12, 8, 0.02));
    add(knee, 'tan', hanging(0.06, 0.054, 0.1, 8, 0.015));
    add(foot, 'tan', blob(0.062, 0.042, 0.1, 0, 0.014, -0.03, 7, 5));
  }
  list.push({ bone: 'tail1', colour: 'fur', ...bending(TAIL, LINK, [0.046, 0.042, 0.038, 0.033, 0.027, 0.02, 0.013, 0.003], 7) });
  return list;
}

export const DACHSHUND: Animal = {
  name: 'dachshund', label: 'Dachshund',
  bones: BONES, colours: COLOURS, parts,
  sizes: { head: BIG, earL: BIG, earR: BIG },
  earTilt: 0, tailDroop: 0.1,
  crownAt: [0, 0.3 * BIG, 0.01],
  backAt: [0, 0, 0.2],
  shadow: 0.65,
  reach: {
    wall: { ahead: -0.026, stretch: 1.5, raise: -0.3, out: 0.3, bend: 0.8, nod: 0.3 },
    ceiling: { up: 0.485, stretch: 2, raise: 0.25, out: 0.36, bend: 0.2, duck: 0.12 },
    rope: { up: 0.5, ahead: -0.2, stretch: 1.6, raise: -0.45, out: -0.25, bend: 0.4, look: 0.6 },
  },
  habits: {
    stride: 0.35, swing: 1.25,
    own(pose, { time, move, jog, rest, angle, falling }) {
      // Its wag is quick, and quicker by turns; the seat goes with it.
      const wag = Math.sin(time * 11) * (0.75 + 0.25 * Math.sin(time * 0.9));
      const flap = move * (0.16 + 0.3 * jog) * Math.sin(angle * 2);
      const out = 0.24 + 0.05 * rest * Math.sin(time * 1.2) + move * 0.12 + 0.35 * jog * (0.5 + 0.5 * Math.cos(angle * 2)) + 1.35 * falling;
      const [left, right] = pose.arms;
      return {
        ...pose,
        fidget: wag,
        bob: pose.bob + 0.01 * move * (1 - falling) * Math.abs(Math.cos(angle)),
        // It waddles.
        roll: pose.roll + move * 0.085 * Math.sin(angle),
        head: { ...pose.head, roll: rest * 0.16 * Math.max(0, Math.sin(time * 0.6)) },
        arms: [{ ...left, spread: left.spread + 0.14 }, { ...right, spread: right.spread + 0.14 }],
        tail: { sway: wag * (0.55 - 0.25 * move), lift: 0.85 + 0.2 * move + 0.4 * falling, curl: 0.28 },
        ears: [{ back: flap, turn: out }, { back: flap, turn: out }],
      };
    },
  },
  drive({ earL, earR }, { ears }) {
    // Hung, not pricked: laid back they trail behind, and they swing out from the head.
    earL.rotation.set(-0.5 * ears[0].back, 0, -ears[0].turn);
    earR.rotation.set(-0.5 * ears[1].back, 0, ears[1].turn);
  },
};
