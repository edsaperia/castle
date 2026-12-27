// The bat: tall ears, a snub nose, a furry ruff, and wings folded round it like a cloak, that swing as it walks and open
// when it falls. In a mustard waistcoat, with a mask to match. From a ceiling it hangs as a bat does, by its feet.
import * as THREE from 'three';
import { blob, eye, hanging, knot, maskBand, onBall, turnedBody, type Animal, type Bones, type Part } from './animal';

const COLOURS = {
  fur: 0x5b4358,
  ruff: 0xb79fb4,
  ruffPale: 0xd8c6cf,
  inner: 0xd99aa6,
  nose: 0xe0909a,
  eye: 0x120d12,
  shine: 0xffffff,
  fang: 0xfffaf0,
  wing: 0x4a3154,
  wingInside: 0x7a4f78,
  finger: 0x8a6490,
  /** A mustard waistcoat and mask, and dark breeches. */
  mustard: 0xc9962f,
  breeches: 0x3d3a44,
  button: 0xf0e2b8,
} as const;
type Colour = keyof typeof COLOURS;

/**
 * A wing is three panels, folded round the body from the middle of the back to the front: their edges, as angles from
 * straight behind. Each hangs on a bone at its nearer edge, so that the wing opens as a screen does.
 */
const EDGES = [-0.05, 0.9, 1.75, 2.5] as const;
/** From the chest's bone, the heights of the wing's top and its hem's points, and its distances from the body's middle there. */
const TOP = { y: 0.12, r: 0.13 } as const;
const HEM = { y: -0.325, r: 0.24 } as const;
const edgeAt = (side: number, angle: number, { y, r }: { y: number; r: number }) => new THREE.Vector3(side * r * Math.sin(angle), y, r * Math.cos(angle) + 0.01);
const hinge = (side: number, k: number) => edgeAt(side, EDGES[k], TOP);
const from = (side: number, k: number): [number, number, number] => {
  const at = hinge(side, k);
  if (k > 0) at.sub(hinge(side, k - 1));
  return [at.x, at.y, at.z];
};

/** The head, and all on it, is drawn this much larger than its numbers here. */
const BIG = 1.16;
const BONES = {
  root: [undefined, [0, 0, 0]],
  hips: ['root', [0, 0.27, 0]],
  spine: ['hips', [0, 0.07, 0]],
  chest: ['spine', [0, 0.12, 0]],
  neck: ['chest', [0, 0.12, 0]],
  head: ['neck', [0, 0.05, 0]],
  earL: ['head', [-0.115 * BIG, 0.265 * BIG, 0.01]],
  earR: ['head', [0.115 * BIG, 0.265 * BIG, 0.01]],
  armL: ['chest', [-0.11, 0.06, -0.02]],
  elbowL: ['armL', [0, -0.13, 0]],
  handL: ['elbowL', [0, -0.12, 0]],
  armR: ['chest', [0.11, 0.06, -0.02]],
  elbowR: ['armR', [0, -0.13, 0]],
  handR: ['elbowR', [0, -0.12, 0]],
  legL: ['hips', [-0.07, -0.04, 0]],
  kneeL: ['legL', [0, -0.1, 0]],
  footL: ['kneeL', [0, -0.1, 0]],
  legR: ['hips', [0.07, -0.04, 0]],
  kneeR: ['legR', [0, -0.1, 0]],
  footR: ['kneeR', [0, -0.1, 0]],
  tail1: ['hips', [0, -0.05, 0.12]],
  tail2: ['tail1', [0, 0, 0.04]],
  tail3: ['tail2', [0, 0, 0.03]],
  wingL1: ['chest', from(-1, 0)],
  wingL2: ['wingL1', from(-1, 1)],
  wingL3: ['wingL2', from(-1, 2)],
  wingR1: ['chest', from(1, 0)],
  wingR2: ['wingR1', from(1, 1)],
  wingR3: ['wingR2', from(1, 2)],
} as const satisfies Bones;

/** One panel of a wing, in its own bone's space: bowed out from the body, its hem cut in an arch between two points. */
function panel(side: number, k: number, inside: number): THREE.BufferGeometry {
  const [across, down] = [4, 4];
  const corners: number[] = [];
  const at = (i: number, j: number) => {
    const u = i / across;
    const angle = EDGES[k] + (EDGES[k + 1] - EDGES[k]) * u;
    const arch = Math.sin(u * Math.PI);
    const v = (j / down) * (1 - 0.2 * arch);
    const place = edgeAt(side, angle, { y: TOP.y + (HEM.y - TOP.y) * v, r: TOP.r + (HEM.r - TOP.r) * v - inside });
    return place.sub(hinge(side, k));
  };
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < down; j++) {
      const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      for (const corner of [a, b, c, a, c, d]) corners.push(...corner.toArray());
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  geometry.computeVertexNormals();
  return geometry;
}
/** A finger down the far edge of a panel, and past its hem. */
function finger(side: number, k: number): THREE.BufferGeometry {
  const [top, foot] = [edgeAt(side, EDGES[k + 1], TOP), edgeAt(side, EDGES[k + 1], HEM)].map((one) => one.sub(hinge(side, k)));
  const way = foot.clone().sub(top);
  return new THREE.CylinderGeometry(0.005, 0.013, way.length() * 1.03, 5)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()))
    .translate(...top.clone().addScaledVector(way, 0.5).toArray());
}

const HEAD = [0.195, 0.175, 0.18] as const;
const MIDDLE = [0, 0.15, 0] as const;

function parts(): Part[] {
  const list: Part[] = [];
  const add = (bone: keyof typeof BONES, colour: Colour, ...shapes: THREE.BufferGeometry[]) => { for (const geometry of shapes) list.push({ bone, colour, geometry }); };

  // A round little body: breeches, and the waistcoat with its buttons.
  add('hips', 'breeches', turnedBody([[0, -0.1], [0.09, -0.09], [0.13, -0.03], [0.137, 0.03]], 11));
  add('hips', 'mustard', turnedBody([[0.143, 0], [0.147, 0.06], [0.14, 0.13]], 11));
  add('chest', 'mustard', turnedBody([[0.142, -0.07], [0.128, 0.02], [0.09, 0.09]], 11));
  for (const [bone, y, z] of [['hips', 0.035, -0.146], ['hips', 0.1, -0.146], ['chest', -0.02, -0.138]] as const) add(bone, 'button', blob(0.013, 0.013, 0.008, 0, y, z, 6, 4));
  // The ruff: a thick roll of fur all round the neck, with tufts in rows over it, each row between the tufts of the last.
  add('chest', 'ruff', new THREE.TorusGeometry(0.115, 0.062, 5, 11).rotateX(Math.PI / 2).scale(1, 0.85, 1).translate(0, 0.125, 0));
  for (const [row, out, y, length] of [[0, 0.155, 0.105, 0.14], [1, 0.145, 0.135, 0.13], [2, 0.12, 0.165, 0.1]] as const) {
    for (let i = 0; i < 13; i++) {
      const long = length * (1 + 0.25 * Math.sin(i * 5 + row));
      add('chest', row === 1 ? 'ruffPale' : 'ruff', new THREE.ConeGeometry(0.044, long, 4).rotateX(Math.PI).translate(0, -long * 0.32, 0).rotateX(-0.5).translate(0, 0, out).rotateY(((i + row / 2) / 13) * Math.PI * 2).translate(0, y, 0));
    }
  }

  add('head', 'fur', blob(...HEAD, ...MIDDLE, 12, 8));
  // The snub nose, turned up, over a small smile with two teeth.
  add('head', 'ruffPale', blob(0.075, 0.052, 0.045, 0, 0.1, -0.155, 8, 5));
  add('head', 'nose', blob(0.036, 0.029, 0.022, 0, 0.128, -0.194, 7, 5));
  add('head', 'eye', blob(0.007, 0.009, 0.005, -0.012, 0.124, -0.214, 5, 3), blob(0.007, 0.009, 0.005, 0.012, 0.124, -0.214, 5, 3));
  for (const side of [-1, 1]) {
    add('head', 'fang', new THREE.ConeGeometry(0.0095, 0.028, 5).rotateX(Math.PI).translate(side * 0.026, 0.052, -0.176));
    for (const { colour, geometry } of eye(0.057)) add('head', colour, onBall(geometry, 0.186, -side * 0.48, 0.14, MIDDLE));
  }
  add('head', 'mustard', maskBand([0.205, 0.185, 0.19], MIDDLE, -0.1, 0.42));
  add('head', 'mustard', ...knot(0.05).map((geometry) => geometry.translate(0, 0.17, 0.195)));
  // A tuft on top, and the ears, tall and broad, each a pointed leaf.
  add('head', 'fur', ...[-0.35, 0, 0.35].map((lean) => new THREE.ConeGeometry(0.022, 0.085, 5).translate(0, 0.03, 0).rotateZ(lean).translate(0, 0.325, -0.03)));
  for (const [ear, side] of [['earL', -1], ['earR', 1]] as const) {
    const leaf = (r: number, height: number, thick: number) => new THREE.LatheGeometry([[0.55, 0], [0.95, 0.22], [1, 0.4], [0.72, 0.68], [0, 1]].map(([x, y]) => new THREE.Vector2(x * r, y * height)), 9).scale(1, 1, thick);
    add(ear, 'fur', leaf(0.1, 0.33, 0.3).translate(0, -0.03, 0).rotateY(-side * 0.2));
    add(ear, 'inner', leaf(0.072, 0.26, 0.16).translate(0, -0.012, -0.024).rotateY(-side * 0.2));
  }
  for (const [arm, elbow, hand] of [['armL', 'elbowL', 'handL'], ['armR', 'elbowR', 'handR']] as const) {
    add(arm, 'fur', hanging(0.04, 0.034, 0.14, 7, 0.015));
    add(elbow, 'fur', hanging(0.034, 0.03, 0.13, 7, 0.01));
    add(hand, 'inner', blob(0.034, 0.038, 0.032, 0, -0.012, 0, 7, 5));
  }
  for (const [leg, knee, foot] of [['legL', 'kneeL', 'footL'], ['legR', 'kneeR', 'footR']] as const) {
    add(leg, 'breeches', hanging(0.07, 0.058, 0.12, 8, 0.02));
    add(knee, 'fur', hanging(0.038, 0.032, 0.1, 7, 0.01));
    add(foot, 'inner', blob(0.048, 0.03, 0.075, 0, 0, -0.025, 7, 5));
  }
  add('tail1', 'fur', blob(0.04, 0.036, 0.05, 0, 0, 0.015, 6, 5));
  // The wings.
  for (const [name, side] of [['wingL', -1], ['wingR', 1]] as const) {
    for (const k of [0, 1, 2] as const) {
      const bone = `${name}${(k + 1) as 1 | 2 | 3}` as const;
      add(bone, 'wing', panel(side, k, 0));
      add(bone, 'wingInside', panel(side, k, 0.012));
      add(bone, 'finger', finger(side, k));
    }
    // The hook of the thumb, over the shoulder.
    const thumb = hinge(side, 2).sub(hinge(side, 1));
    add(`${name}2`, 'button', new THREE.ConeGeometry(0.017, 0.065, 5).rotateX(-0.4).translate(thumb.x, thumb.y + 0.018, thumb.z));
  }
  return list;
}

/** The way each hinge runs, up a wing's edge, for it to turn about. */
const AXES = ([-1, 1] as const).map((side) => [0, 1, 2].map((k) => edgeAt(side, EDGES[k], TOP).sub(edgeAt(side, EDGES[k], HEM)).normalize()));
const turn = new THREE.Quaternion();
const lift = new THREE.Quaternion();
const Z = new THREE.Vector3(0, 0, 1);
const X = new THREE.Vector3(1, 0, 0);
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
/** Metres over the feet of the ceiling it holds: the player's 1.75, and the 0.1 its head keeps clear. */
const CEILING = 1.85;

export const BAT: Animal = {
  name: 'bat', label: 'Bat',
  bones: BONES, colours: COLOURS, parts,
  sizes: { head: BIG, earL: BIG, earR: BIG },
  earTilt: -0.22, tailDroop: 0.4,
  crownAt: [0, 0.33 * BIG, 0.01],
  backAt: [0, -0.05, 0.24],
  shadow: 0.65,
  reach: {
    wall: { ahead: -0.035, stretch: 1.6, raise: -0.25, out: 0.3, bend: 0.75, nod: 0.1 },
    ceiling: {},
    rope: { up: 0.75, ahead: -0.2, stretch: 1.7, raise: -0.45, out: -0.25, bend: 0.4 },
  },
  habits: {
    stride: 0.35, swing: 1.25,
    own(pose, { time, move, rest, angle, falling }) {
      const [left, right] = pose.arms;
      const held = 1 - falling;
      // Every five seconds or so it shrugs its wings closer.
      const into = time % 5.3;
      const shrug = into < 0.7 ? rest * Math.sin((into / 0.7) * Math.PI) : 0;
      const beat = falling * 0.4 * Math.sin(time * 16);
      return {
        ...pose,
        fidget: shrug,
        bob: pose.bob + 0.012 * move * held * Math.abs(Math.cos(angle)) + 0.006 * shrug,
        roll: pose.roll + move * 0.07 * Math.sin(angle),
        head: { ...pose.head, roll: rest * 0.12 * Math.sin(time * 0.5) },
        // Its paws are held before it, out of the way of its wings.
        arms: [
          { swing: left.swing * 0.4 + 0.5 * held, spread: left.spread - 0.35 * held, bend: left.bend * 0.5 + 1.1 * held },
          { swing: right.swing * 0.4 + 0.5 * held, spread: right.spread - 0.35 * held, bend: right.bend * 0.5 + 1.1 * held },
        ],
        cloak: pose.cloak + beat,
      };
    },
  },
  drive(bones, pose) {
    const { root } = bones;
    // The wings open with the arms, a little with the wind of its going, and swing from the shoulders in between.
    const spread = clamp(((pose.arms[0].spread + pose.arms[1].spread) / 2 - 0.35) / 0.7, 0, 1);
    for (const [s, side] of [[0, -1], [1, 1]] as const) {
      const sway = pose.twist * 0.9 * side;
      const open = clamp(spread + 0.16 * pose.cloak + 0.3 * sway - 0.12 * pose.fidget - 0.02, -0.15, 1);
      ['1', '2', '3'].forEach((k, i) => {
        const bone = bones[`wing${side < 0 ? 'L' : 'R'}${k}`];
        turn.setFromAxisAngle(AXES[s][i], -side * open * [0.45, 0.78, 0.72][i]);
        bone.quaternion.copy(turn);
        // The whole wing lifts at the shoulder as it opens, beats, and swings out behind.
        if (i === 0) {
          bone.quaternion.premultiply(lift.setFromAxisAngle(Z, side * spread * (0.42 + 0.6 * (pose.cloak - 0.9))));
          bone.quaternion.premultiply(lift.setFromAxisAngle(X, -0.35 * pose.cloak * (1 - spread)));
        }
      });
    }
    // Under a ceiling it goes over and hangs by its feet, its wings about it, stepping along.
    const over = pose.grip.ceiling;
    root.rotation.set(0, 0, 0);
    if (over > 0) {
      const middle = CEILING / 2;
      const angle = over * Math.PI;
      root.rotation.z = angle;
      root.position.set(middle * Math.sin(angle), middle * (1 - Math.cos(angle)), 0);
      const step = pose.arms[0].swing - pose.arms[1].swing;
      const legs = [[bones.legL, bones.kneeL, bones.footL, step], [bones.legR, bones.kneeR, bones.footR, -step]] as const;
      for (const [leg, knee, foot, forward] of legs) {
        leg.rotation.set(leg.rotation.x * (1 - over) + forward * 0.5 * over, 0, leg.rotation.z * (1 - over));
        knee.rotation.x *= 1 - over;
        foot.rotation.x = foot.rotation.x * (1 - over) - forward * 0.5 * over;
      }
      for (const [arm, elbow, side] of [[bones.armL, bones.elbowL, -1], [bones.armR, bones.elbowR, 1]] as const) {
        arm.rotation.set(arm.rotation.x * (1 - over) + 0.6 * over, 0, arm.rotation.z * (1 - over) - side * 0.35 * over);
        elbow.rotation.x = elbow.rotation.x * (1 - over) + 1.3 * over;
      }
      bones.head.rotation.x = bones.head.rotation.x * (1 - over) + 0.25 * over;
      for (const ear of [bones.earL, bones.earR]) ear.rotation.x *= 1 - over;
    }
  },
};
