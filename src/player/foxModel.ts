// The fox as it is drawn: one skinned mesh of rigid, low-poly parts on a skeleton of a couple of dozen bones, so that
// the whole fox is a single draw. Its colours are in its corners, with each face a little lighter or darker than the
// next, for a painted look; faces are flat-shaded. Sizes are in metres here, and the whole is scaled to grid units.
//
// It faces -z, its right hand is +x, and its feet are at its origin. `apply` puts it in a pose from `foxMotion.ts`.
import * as THREE from 'three';
import { createRng } from '../rng';
import { crossbowShape } from '../props/playThings';
import { METRES_PER_UNIT } from '../scale';
import type { FoxPose, Limb } from './foxMotion';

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

/** Where each bone is at rest, in metres from its parent, and its parent. The feet's `root` is the fox's own place. */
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
} as const satisfies Record<string, readonly [string | undefined, readonly [number, number, number]]>;
type BoneName = keyof typeof BONES;
const NAMES = Object.keys(BONES) as BoneName[];

/** Places to hang things on: a crossbow in a hand, a pack on the back, a crown on the head. */
export type Attachment = 'handL' | 'handR' | 'back' | 'head';
/** Scaled to nothing, a bone's part is not seen: one geometry, so still one draw. */
const HIDDEN = 1e-4;

/** A part: its shape, in the bone's own space, the bone, and its colour, or `own` for a shape with colours of its own. */
interface Part { geometry: THREE.BufferGeometry; bone: BoneName; colour: Colour | 'own' }

/** A squashed ball. */
const blob = (rx: number, ry: number, rz: number, x: number, y: number, z: number, across = 7, down = 5) =>
  new THREE.SphereGeometry(1, across, down).scale(rx, ry, rz).translate(x, y, z);
/** A tapering post hanging down from its bone, `top` and `bottom` its widths. */
const hanging = (top: number, bottom: number, length: number, sides = 6, from = 0) =>
  new THREE.CylinderGeometry(top, bottom, length, sides).translate(0, from - length / 2, 0);
/** A tapering post standing up from its bone. */
const standing = (bottom: number, top: number, length: number, sides = 7, from = 0) =>
  new THREE.CylinderGeometry(top, bottom, length, sides).translate(0, from + length / 2, 0);

function parts(): Part[] {
  const list: Part[] = [];
  const add = (bone: BoneName, colour: Colour | 'own', geometry: THREE.BufferGeometry) => list.push({ bone, colour, geometry });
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
const BIG_HEAD = new Set<BoneName>(['head', 'earL', 'earR']);

/** Where each bone is at rest, from the root. */
function restPlaces(): Record<BoneName, THREE.Vector3> {
  const places = {} as Record<BoneName, THREE.Vector3>;
  for (const name of NAMES) {
    const [parent, [x, y, z]] = BONES[name];
    places[name] = new THREE.Vector3(x, y, z).add(parent ? places[parent as BoneName] : new THREE.Vector3());
  }
  return places;
}

/** All the parts as one geometry, in place over the rest skeleton, each corner tied wholly to its part's bone. */
export function foxGeometry(seed = 7): THREE.BufferGeometry {
  const rng = createRng(seed);
  const places = restPlaces();
  const pieces = parts().map(({ geometry, bone, colour }) => {
    if (BIG_HEAD.has(bone)) geometry.scale(HEAD_SIZE, HEAD_SIZE, HEAD_SIZE);
    const flat = (geometry.index ? geometry.toNonIndexed() : geometry).translate(places[bone].x, places[bone].y, places[bone].z);
    if (flat !== geometry) geometry.dispose();
    const count = flat.getAttribute('position').count;
    const colours = new Float32Array(count * 3);
    const own = colour === 'own' ? flat.getAttribute('color') : undefined;
    const base = new THREE.Color(colour === 'own' ? 0 : COLOURS[colour]);
    const tone = new THREE.Color();
    for (let face = 0; face < count / 3; face++) {
      // Each face its own stroke: a little lighter or darker, and a touch warmer or cooler.
      const light = 0.9 + rng() * 0.2;
      const warm = (rng() - 0.5) * 0.06;
      if (own) base.fromBufferAttribute(own, face * 3);
      tone.setRGB(base.r * light * (1 + warm), base.g * light, base.b * light * (1 - warm));
      for (let k = 0; k < 3; k++) tone.toArray(colours, (face * 3 + k) * 3);
    }
    flat.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    const index = NAMES.indexOf(bone);
    flat.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(count * 4).map((_, i) => (i % 4 === 0 ? index : 0)), 4));
    flat.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(count * 4).map((_, i) => (i % 4 === 0 ? 1 : 0)), 4));
    flat.deleteAttribute('uv');
    return flat;
  });
  const geometry = mergeAll(pieces);
  for (const piece of pieces) piece.dispose();
  geometry.computeVertexNormals();
  return geometry;
}

function mergeAll(pieces: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'skinIndex', 'skinWeight']) {
    const first = pieces[0].getAttribute(name);
    const total = pieces.reduce((sum, piece) => sum + piece.getAttribute(name).array.length, 0);
    const array = first instanceof THREE.Uint16BufferAttribute ? new Uint16Array(total) : new Float32Array(total);
    let at = 0;
    for (const piece of pieces) {
      array.set(piece.getAttribute(name).array as ArrayLike<number>, at);
      at += piece.getAttribute(name).array.length;
    }
    merged.setAttribute(name, new THREE.BufferAttribute(array, first.itemSize));
  }
  return merged;
}

export interface FoxModel {
  /** The fox and its shadow on the ground; put in the scene, and moved with `place`. */
  readonly object: THREE.Group;
  /** The fox's own material, for the castle to light as it lights its land. */
  readonly material: THREE.MeshLambertMaterial;
  /** Its feet at (x, y, z), facing a yaw. `ground`, if given, is where its shadow lies. */
  place(x: number, y: number, z: number, facing: number, ground?: number): void;
  apply(pose: FoxPose): void;
  /** Something to hang a thing on, which moves with the fox. */
  attach(at: Attachment): THREE.Object3D;
  /** Between the paws, in the drawing's coordinates, as the last pose and place have them: where a carried thing is held. */
  pawsAt(): { x: number; y: number; z: number };
  dispose(): void;
}

/** A soft dark round under the feet, so that the fox stands on the ground and does not float over it. */
function shadowDisc(): THREE.Mesh {
  const size = 32;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      pixels.set([0, 0, 0, Math.round(255 * 0.45 * Math.max(0, 1 - r * r) ** 1.5)], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.needsUpdate = true;
  const disc = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.75).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  disc.renderOrder = 2;
  return disc;
}

export function createFoxModel(): FoxModel {
  const geometry = foxGeometry();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  const bones = Object.fromEntries(NAMES.map((name) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.fromArray(BONES[name][1]);
    return [name, bone];
  })) as Record<BoneName, THREE.Bone>;
  for (const name of NAMES) {
    const parent = BONES[name][0] as BoneName | undefined;
    if (parent) bones[parent].add(bones[name]);
  }
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.add(bones.root);
  mesh.bind(new THREE.Skeleton(NAMES.map((name) => bones[name])));
  mesh.frustumCulled = false;
  mesh.scale.setScalar(1 / METRES_PER_UNIT);
  const back = new THREE.Object3D();
  back.position.set(0, 0.05, 0.17);
  bones.chest.add(back);
  // On top of the hood, between the ears.
  const crown = new THREE.Object3D();
  crown.position.set(0, 0.2, 0.03);
  bones.head.add(crown);
  const attachments: Record<Attachment, THREE.Object3D> = { handL: bones.handL, handR: bones.handR, back, head: crown };

  const fox = new THREE.Group();
  fox.add(mesh);
  const shadow = shadowDisc();
  const object = new THREE.Group();
  object.add(fox, shadow);

  const swingArm = (arm: THREE.Bone, elbow: THREE.Bone, { swing, spread, bend }: Limb, side: number) => {
    arm.rotation.set(swing, 0, side * spread);
    elbow.rotation.set(bend, 0, 0);
  };
  const swingLeg = (leg: THREE.Bone, knee: THREE.Bone, foot: THREE.Bone, { swing, spread, bend }: Limb, side: number) => {
    leg.rotation.set(swing, 0, side * spread);
    knee.rotation.set(-bend, 0, 0);
    // The sole kept near level.
    foot.rotation.set(bend - swing, 0, 0);
  };

  return {
    object, material,
    place(x, y, z, facing, ground = y) {
      fox.position.set(x, y, z);
      fox.rotation.set(0, facing, 0);
      const height = y - ground;
      shadow.position.set(x, ground + 0.004, z);
      shadow.scale.setScalar(1 / (1 + height));
      shadow.visible = height < 3;
    },
    apply(pose) {
      const { hips, spine, chest, neck, head } = bones;
      hips.position.y = BONES.hips[1][1] + pose.bob * METRES_PER_UNIT;
      hips.rotation.set(-pose.lean * 0.6, 0, pose.roll);
      spine.rotation.set(-pose.lean * 0.4, pose.twist * 0.5, 0);
      chest.rotation.set(0, pose.twist * 0.5, 0);
      chest.scale.set(1 + 0.015 * pose.breath, 1 + 0.01 * pose.breath, 1 + 0.025 * pose.breath);
      neck.rotation.set(pose.lean * 0.5, 0, 0);
      head.rotation.set(pose.head.pitch + pose.lean * 0.4, pose.head.yaw - pose.twist, pose.head.roll - pose.roll * 0.5);
      swingArm(bones.armL, bones.elbowL, pose.arms[0], -1);
      swingArm(bones.armR, bones.elbowR, pose.arms[1], 1);
      swingLeg(bones.legL, bones.kneeL, bones.footL, pose.legs[0], -1);
      swingLeg(bones.legR, bones.kneeR, bones.footR, pose.legs[1], 1);
      const { sway, lift, curl } = pose.tail;
      // The brush hangs back and down from the hips, and rises from there.
      bones.tail1.rotation.set(0.95 - lift, sway, 0);
      bones.tail2.rotation.set(-curl, sway * 0.6, 0);
      bones.tail3.rotation.set(-curl * 1.2, sway * 0.5, 0);
      for (const [bone, ear, side] of [[bones.earL, pose.ears[0], -1], [bones.earR, pose.ears[1], 1]] as const) {
        bone.rotation.set(ear.back, -side * ear.turn, side * 0.12);
      }
      bones.cloak.rotation.set(-pose.cloak, 0, 0);
      const isRaised = pose.bow >= 0.5;
      bones.slung.scale.setScalar(isRaised ? HIDDEN : 1);
      bones.raised.scale.setScalar(isRaised ? 1 : HIDDEN);
      bones.raised.position.y = BONES.raised[1][1] + pose.bob * METRES_PER_UNIT;
      bones.raised.rotation.set(pose.bowPitch, 0, 0);
    },
    attach: (at) => attachments[at],
    pawsAt() {
      object.updateMatrixWorld(true);
      const [left, right] = [bones.handL.getWorldPosition(new THREE.Vector3()), bones.handR.getWorldPosition(new THREE.Vector3())];
      return { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2, z: (left.z + right.z) / 2 };
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      (shadow.material as THREE.MeshBasicMaterial).map?.dispose();
      (shadow.material as THREE.MeshBasicMaterial).dispose();
      shadow.geometry.dispose();
    },
  };
}
