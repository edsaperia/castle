// The fox, the first of the crew: an assassin, upright, in muted clothes (docs/FOX.md). It is this file's to change;
// `test/foxUnchanged.test.ts` holds it to how it was drawn before it shared its skeleton.
import * as THREE from 'three';
import { crossbowShape } from '../props/playThings';
import { METRES_PER_UNIT } from '../scale';
import { blob, hanging, standing, type Animal, type Bones, type Part } from './animal';

const COLOURS = {
  fur: 0xc65f28,
  white: 0xf0e9dc,
  dark: 0x2b221d,
  nose: 0x161210,
  eye: 0x1e1712,
  earInside: 0xe3d3c0,
  /** The assassin's clothes, muted so that the fur and the white tail tip still read. */
  cloak: 0x363d3a,
  leather: 0x5a3d2b,
  leatherDark: 0x3a2a20,
  cloth: 0x333d36,
  scarf: 0x6a2a33,
  wrap: 0x786e5e,
  iron: 0x8a8478,
} as const;
type Colour = keyof typeof COLOURS;

const BONES = {
  root: [undefined, [0, 0, 0]],
  hips: ['root', [0, 0.9, 0]],
  spine: ['hips', [0, 0.1, 0]],
  chest: ['spine', [0, 0.2, 0]],
  neck: ['chest', [0, 0.19, 0]],
  head: ['neck', [0, 0.1, -0.01]],
  earL: ['head', [-0.078, 0.155, 0.012]],
  earR: ['head', [0.078, 0.155, 0.012]],
  armL: ['chest', [-0.195, 0.15, 0]],
  elbowL: ['armL', [-0.01, -0.27, 0]],
  handL: ['elbowL', [0, -0.24, 0]],
  armR: ['chest', [0.195, 0.15, 0]],
  elbowR: ['armR', [0.01, -0.27, 0]],
  handR: ['elbowR', [0, -0.24, 0]],
  cloak: ['chest', [0, 0.15, 0.1]],
  legL: ['hips', [-0.09, -0.02, 0]],
  kneeL: ['legL', [0, -0.4, 0]],
  footL: ['kneeL', [0, -0.42, 0]],
  legR: ['hips', [0.09, -0.02, 0]],
  kneeR: ['legR', [0, -0.4, 0]],
  footR: ['kneeR', [0, -0.42, 0]],
  tail1: ['hips', [0, -0.04, 0.13]],
  tail2: ['tail1', [0, 0, 0.22]],
  tail3: ['tail2', [0, 0, 0.24]],
  /** The crossbow slung on the back, and the one raised in the paws: only one of them is shown at a time. */
  slung: ['chest', [0, 0, 0]],
  raised: ['root', [0.1, 1.38, -0.12]],
} as const satisfies Bones;

/** Scaled to nothing, a bone's part is not seen: one geometry, so still one draw. */
const HIDDEN = 1e-4;

function parts(): Part[] {
  const list: Part[] = [];
  const add = (bone: keyof typeof BONES, colour: Colour | 'own', geometry: THREE.BufferGeometry) => list.push({ bone, colour, geometry });
  /** A thin band round a limb, `from` down its bone. */
  const band = (radius: number, from: number) => new THREE.CylinderGeometry(radius, radius * 0.96, 0.046, 6).rotateX(0.12).translate(0, -from, 0);

  // A fitted leather jerkin, short-skirted, and a belt with pouches and a dagger at the left hip.
  add('hips', 'leather', hanging(0.155, 0.195, 0.17, 8, 0.02).translate(0, 0, 0.01));
  add('hips', 'leatherDark', standing(0.16, 0.16, 0.045, 8, 0));
  add('hips', 'iron', new THREE.BoxGeometry(0.04, 0.035, 0.02).translate(0, 0.022, -0.16));
  add('hips', 'leatherDark', new THREE.BoxGeometry(0.07, 0.075, 0.04).translate(0.11, -0.03, -0.12).rotateY(-0.6));
  add('hips', 'leatherDark', new THREE.BoxGeometry(0.06, 0.065, 0.035).translate(0.155, -0.025, 0.04).rotateY(-1.4));
  const dagger = (geometry: THREE.BufferGeometry) => geometry.rotateZ(-0.35).rotateX(-0.25).translate(-0.17, -0.06, -0.02);
  add('hips', 'leatherDark', dagger(new THREE.BoxGeometry(0.035, 0.22, 0.02).translate(0, -0.11, 0)));
  add('hips', 'iron', dagger(new THREE.BoxGeometry(0.085, 0.014, 0.022).translate(0, 0.005, 0)));
  add('hips', 'leather', dagger(new THREE.CylinderGeometry(0.011, 0.011, 0.08, 5).translate(0, 0.05, 0)));
  add('hips', 'iron', dagger(blob(0.017, 0.017, 0.017, 0, 0.098, 0, 5, 3)));
  add('spine', 'leather', standing(0.15, 0.158, 0.22, 8, -0.02));
  add('chest', 'leather', standing(0.16, 0.18, 0.2, 8, -0.02));
  add('chest', 'leather', blob(0.2, 0.06, 0.13, 0, 0.17, 0, 8, 4));
  // The crossbow's strap, across the chest from the right shoulder, and the crossbow (#72's own shape) on the back.
  add('chest', 'leatherDark', new THREE.BoxGeometry(0.04, 0.46, 0.012).rotateZ(-0.62).translate(0, 0.06, -0.176));
  add('slung', 'leatherDark', new THREE.BoxGeometry(0.04, 0.46, 0.012).rotateZ(0.62).translate(0, 0.06, 0.29));
  add('slung', 'own', crossbowShape().scale(METRES_PER_UNIT, METRES_PER_UNIT, METRES_PER_UNIT).rotateX(Math.PI / 2).translate(0, -0.05, 0.31));
  // Raised to the right shoulder, the butt at the shoulder and the bow ahead, aimed along the bone.
  add('raised', 'own', crossbowShape().scale(METRES_PER_UNIT, METRES_PER_UNIT, METRES_PER_UNIT).translate(0, -0.02, -0.17));
  // A scarf round the neck, and drawn up over the muzzle, which leaves the eyes, the nose's tip and the ears free.
  add('neck', 'scarf', new THREE.TorusGeometry(0.075, 0.04, 4, 8).rotateX(Math.PI / 2).translate(0, 0.02, -0.005));
  add('chest', 'scarf', new THREE.BoxGeometry(0.06, 0.2, 0.015).rotateZ(0.15).translate(0.05, 0.1, 0.2));
  // A dark cloak from the shoulders to the hips, its hood up, with the ears through it.
  add('chest', 'cloak', new THREE.TorusGeometry(0.11, 0.045, 4, 8).rotateX(Math.PI / 2).scale(1.3, 1, 1.05).translate(0, 0.205, 0.02));
  add('cloak', 'cloak', new THREE.CylinderGeometry(0.2, 0.29, 0.55, 9, 1, true, -Math.PI / 2 - 0.2, Math.PI + 0.4).translate(0, -0.27, -0.08));
  add('neck', 'cloak', new THREE.ConeGeometry(0.13, 0.17, 7, 1, true, -Math.PI / 2 - 0.4, Math.PI + 0.8).rotateX(0.25).translate(0, 0.07, 0.05));
  add('head', 'cloak', blob(0.125, 0.115, 0.125, 0, 0.07, 0.045, 8, 6));
  add('head', 'cloak', new THREE.ConeGeometry(0.07, 0.12, 6).rotateX(-0.9).translate(0, 0.12, 0.14));
  // The head: a round skull, a long muzzle, white cheeks, dark nose and eyes.
  add('neck', 'fur', standing(0.07, 0.06, 0.13, 6, -0.02));
  add('head', 'fur', blob(0.105, 0.095, 0.11, 0, 0.06, 0, 8, 6));
  add('head', 'fur', new THREE.ConeGeometry(0.052, 0.17, 6).rotateX(-Math.PI / 2).scale(1, 0.85, 1).translate(0, 0.035, -0.15));
  add('head', 'scarf', new THREE.ConeGeometry(0.068, 0.13, 7).rotateX(-Math.PI / 2).scale(1, 0.85, 1).translate(0, 0.005, -0.11));
  add('head', 'white', blob(0.05, 0.04, 0.05, -0.065, 0.035, -0.04, 6, 4));
  add('head', 'white', blob(0.05, 0.04, 0.05, 0.065, 0.035, -0.04, 6, 4));
  add('head', 'nose', blob(0.021, 0.018, 0.02, 0, 0.04, -0.235, 5, 3));
  add('head', 'eye', blob(0.017, 0.021, 0.01, -0.048, 0.085, -0.093, 5, 3).rotateY(0.35));
  add('head', 'eye', blob(0.017, 0.021, 0.01, 0.048, 0.085, -0.093, 5, 3).rotateY(-0.35));
  for (const [ear, side] of [['earL', -1], ['earR', 1]] as const) {
    add(ear, 'fur', new THREE.ConeGeometry(0.055, 0.19, 4).scale(1, 1, 0.5).rotateY(Math.PI / 4).translate(0, 0.08, 0));
    add(ear, 'dark', new THREE.ConeGeometry(0.022, 0.06, 4).scale(1, 1, 0.55).rotateY(Math.PI / 4).translate(0, 0.155, 0));
    add(ear, 'earInside', new THREE.ConeGeometry(0.035, 0.13, 3).scale(1, 1, 0.3).translate(side * 0.002, 0.06, -0.016));
  }
  // Arms: cloth sleeves to the elbow, then dark fur wrapped in bands, and paws.
  for (const [arm, elbow, hand] of [['armL', 'elbowL', 'handL'], ['armR', 'elbowR', 'handR']] as const) {
    add(arm, 'cloth', hanging(0.07, 0.06, 0.29, 6, 0.03));
    add(elbow, 'dark', hanging(0.055, 0.042, 0.25, 6, 0.01));
    for (const [radius, from] of [[0.056, 0.05], [0.053, 0.1], [0.05, 0.15], [0.047, 0.2]] as const) add(elbow, 'wrap', band(radius, from));
    add(hand, 'dark', blob(0.047, 0.06, 0.04, 0, -0.035, 0, 5, 4));
  }
  // Legs: dark cloth above, dark fur wrapped below the knee, and soft boots.
  for (const [leg, knee, foot] of [['legL', 'kneeL', 'footL'], ['legR', 'kneeR', 'footR']] as const) {
    add(leg, 'cloth', hanging(0.09, 0.065, 0.42, 6, 0.02));
    add(knee, 'dark', hanging(0.062, 0.042, 0.4, 6, 0.01));
    for (const [radius, from] of [[0.063, 0.07], [0.06, 0.12], [0.057, 0.17], [0.054, 0.22], [0.051, 0.27], [0.048, 0.32]] as const) add(knee, 'wrap', band(radius, from));
    add(foot, 'leatherDark', blob(0.062, 0.048, 0.125, 0, -0.012, -0.05, 6, 4));
  }
  // The brush: three widening, then narrowing, lengths, the last ending white.
  add('tail1', 'fur', blob(0.08, 0.08, 0.17, 0, 0, 0.11, 6, 5));
  add('tail2', 'fur', blob(0.13, 0.125, 0.2, 0, 0, 0.1, 8, 6));
  add('tail3', 'fur', blob(0.115, 0.11, 0.15, 0, 0, 0.05, 8, 6));
  add('tail3', 'white', blob(0.085, 0.08, 0.1, 0, 0, 0.17, 7, 5));
  return list;
}

/** The head is drawn larger than life, as a fox's is in a picture book. */
const HEAD_SIZE = 1.2;

export const FOX: Animal = {
  name: 'fox', label: 'Fox',
  bones: BONES, colours: COLOURS, parts,
  sizes: { head: HEAD_SIZE, earL: HEAD_SIZE, earR: HEAD_SIZE },
  earTilt: 0.12, tailDroop: 0.95,
  // On top of the hood, between the ears.
  crownAt: [0, 0.2, 0.03],
  backAt: [0, 0.05, 0.17],
  shadow: 0.75,
  habits: { stride: 1, swing: 1 },
  drive({ cloak, slung, raised }, pose) {
    cloak.rotation.set(-pose.cloak, 0, 0);
    const isRaised = pose.bow >= 0.5;
    slung.scale.setScalar(isRaised ? HIDDEN : 1);
    raised.scale.setScalar(isRaised ? 1 : HIDDEN);
    raised.position.y = BONES.raised[1][1] + pose.bob * METRES_PER_UNIT;
    raised.rotation.set(pose.bowPitch, 0, 0);
  },
};
