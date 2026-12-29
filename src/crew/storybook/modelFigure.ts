// Draws an animal from its model file: one skinned mesh, so one draw, and its shadow, a second, as `figure.ts` draws the others.
//
// Its triangles have the look of folded felt: each is a flat facet with its own tone, whose edges are softened by turning
// its corners' normals part of the way to the smooth ones. That is worked out here from the file's few corners.
//
// It plays what a `Performance` says. A pose with joints changed by hand (`motion.pose(overrides)`), or one with no
// performance at all, moves its own bones as near to that as they go, so whatever poses the crew can pose it too.
import * as THREE from 'three';
import { METRES_PER_UNIT } from '../../scale';
import { paintedNow, readPainted } from './painted';
import type { Animal } from '../animal';
import type { Attachment, Figure } from '../figure';
import { SHIN, THIGH, type Limb, type Pose } from '../motion';
import type { Layer, Performance } from './performer';
import { mixStance, newStance, restStance, sampleClip, type Model, type Stance } from './readModel';

/** How much of each bone (a bat's wings are on its arms) a layer on the paws, or on the upper body, takes. */
const PAWS = /^(arm|fore|hand|fing|rib|web)|^bow$/;
const UPPER: Readonly<Record<string, number>> = { spine: 0.6, chest: 1, neck: 1, head: 1, tipL: 1, tipR: 1, hoodtip: 1, scarf1: 0.5, scarf2: 0.5 };
/** Metres over the feet that the paws hold the rope, about which the body leans with it. */
const ROPE_HOLD = 1.78;
/** What hangs from the shoulders. */
const HANGS_FROM_CHEST = /^(cape[LMR]|scarf)1$/;
const COLOUR = new THREE.Color();

/**
 * What one shape of the face does to each corner, worked out as it is asked for from the model's own short list. Few corners
 * are of the face, and written out for all of them the shapes of a few animals are megabytes (#267).
 */
class ShapeAttribute extends THREE.BufferAttribute {
  private readonly moves: ReadonlyMap<number, number>;
  constructor({ name, corners, by }: Model['shapes'][number], private readonly triangles: Model['triangles']) {
    super(by, 3);
    this.moves = new Map(Array.from(corners, (corner, i) => [corner, i]));
    this.name = name;
    // One for each corner that is drawn, not for each that moves.
    (this as { count: number }).count = triangles.length;
  }
  override getComponent(index: number, component: number) {
    const k = this.moves.get(this.triangles[index]);
    return k === undefined ? 0 : this.array[k * 3 + component];
  }
  override getX(index: number) { return this.getComponent(index, 0); }
  override getY(index: number) { return this.getComponent(index, 1); }
  override getZ(index: number) { return this.getComponent(index, 2); }
}

/** Every triangle with corners of its own: places, normals, colours, bones, and what each shape of the face does to them. */
export function modelGeometry(model: Model): THREE.BufferGeometry {
  const { places, triangles, faces, uvs, joints, weights, shapes } = model;
  const count = triangles.length;
  const at = (i: number) => new THREE.Vector3().fromArray(places, i * 3);
  // Corners at one place are smooth with one another, whatever part they are of.
  const same = new Map<string, number>();
  const place = Uint32Array.from({ length: places.length / 3 }, (_, i) => {
    const key = `${Math.round(places[i * 3] * 1e5)} ${Math.round(places[i * 3 + 1] * 1e5)} ${Math.round(places[i * 3 + 2] * 1e5)}`;
    if (!same.has(key)) same.set(key, i);
    return same.get(key)!;
  });
  const smooth = Array.from({ length: places.length / 3 }, () => new THREE.Vector3());
  const flat: THREE.Vector3[] = [];
  for (let t = 0; t < count; t += 3) {
    const [a, b, c] = [at(triangles[t]), at(triangles[t + 1]), at(triangles[t + 2])];
    const normal = b.sub(a).cross(c.sub(a));
    for (let k = 0; k < 3; k++) smooth[place[triangles[t + k]]].add(normal);
    flat.push(normal.clone().normalize());
  }
  for (const one of smooth) one.normalize();

  const [position, normal, colour, uv] = [3, 3, 3, 2].map((size) => new Float32Array(count * size));
  const [index, weight] = [new Uint16Array(count * 4), new Float32Array(count * 4)];
  const own = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const [corner, face] = [triangles[i], Math.floor(i / 3)];
    const softness = faces[face * 4 + 3] / 255;
    position.set(places.subarray(corner * 3, corner * 3 + 3), i * 3);
    own.copy(flat[face]).multiplyScalar(1 - softness).addScaledVector(smooth[place[corner]], softness).normalize().toArray(normal, i * 3);
    COLOUR.setRGB(faces[face * 4] / 255, faces[face * 4 + 1] / 255, faces[face * 4 + 2] / 255, THREE.SRGBColorSpace).toArray(colour, i * 3);
    uv.set(uvs.subarray(corner * 2, corner * 2 + 2), i * 2);
    index.set(joints.subarray(corner * 4, corner * 4 + 4), i * 4);
    for (let k = 0; k < 4; k++) weight[i * 4 + k] = weights[corner * 4 + k] / 255;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = shapes.map((shape) => new ShapeAttribute(shape, triangles));
  return geometry;
}

/** The geometry of each model that is drawn now, and by how many: everyone drawn from one model shares it. */
const inUse = new Map<Model, { geometry: THREE.BufferGeometry; by: number }>();
function takeGeometry(model: Model): { geometry: THREE.BufferGeometry; giveBack(): void } {
  const known = inUse.get(model) ?? { geometry: modelGeometry(model), by: 0 };
  inUse.set(model, known);
  known.by++;
  let isTaken = true;
  return {
    geometry: known.geometry,
    giveBack() {
      if (!isTaken) return;
      isTaken = false;
      if (--known.by > 0) return;
      inUse.delete(model);
      known.geometry.dispose();
    },
  };
}

/** The painted cloth, which its file's coming waits for (`source.ts`); where there is no browser, plain white. */
const pictures = new WeakMap<Model, THREE.Texture>();
function pictureOf(model: Model): THREE.Texture {
  const known = pictures.get(model);
  if (known) return known;
  const texture = new THREE.Texture();
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  texture.anisotropy = 4;
  const white = new Uint8Array([255, 255, 255, 255]);
  Object.assign(texture, { image: { data: white, width: 1, height: 1 }, isDataTexture: true, generateMipmaps: false, minFilter: THREE.LinearFilter });
  texture.needsUpdate = true;
  pictures.set(model, texture);
  const put = (image: ImageBitmap | undefined) => {
    if (!image) return;
    texture.dispose();
    Object.assign(texture, { image, isDataTexture: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    texture.needsUpdate = true;
  };
  const read = paintedNow(model.picture);
  if (read) put(read);
  else void readPainted(model.picture).then(put);
  return texture;
}

/** A material as this figure needs it: its corners' own normals, and its painted cloth. */
export function dressFor(material: THREE.MeshLambertMaterial, model: Model | undefined): void {
  const map = model ? pictureOf(model) : null;
  if (material.flatShading === !model && material.map === map) return;
  material.flatShading = !model;
  material.map = map;
  material.needsUpdate = true;
}

const turnOf = (x: number, y: number, z: number, order: THREE.EulerOrder = 'XYZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));
const DOWN = new THREE.Vector3(0, -1, 0);
const RADIANS = Math.PI / 180;

export function createModelFigure(animal: Animal, model: Model, material: THREE.MeshLambertMaterial, shadow: THREE.Mesh): Figure & { readonly bones: Readonly<Record<string, THREE.Bone>>; readonly mesh: THREE.SkinnedMesh } {
  const { geometry, giveBack } = takeGeometry(model);
  dressFor(material, model);
  const number: Record<string, number> = {};
  const all = model.bones.map(({ name, at }, i) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.fromArray(at);
    number[name] = i;
    return bone;
  });
  model.bones.forEach(({ parent }, i) => { if (parent >= 0) all[parent].add(all[i]); });
  const bones = Object.fromEntries(all.map((bone) => [bone.name, bone]));
  const mesh = new THREE.SkinnedMesh(geometry, material);
  // The whole leans about its hold on a rope, and comes over a ledge, above the clips' own moves.
  const leaning = new THREE.Group();
  mesh.add(leaning);
  leaning.add(bones.root);
  mesh.bind(new THREE.Skeleton(all));
  mesh.frustumCulled = false;
  mesh.scale.setScalar(1 / METRES_PER_UNIT);
  const influence = new Map(model.shapes.map(({ name }, i) => [name, i]));

  // Where every bone is at rest, from the feet, and so which way each limb points then.
  const rest = model.bones.map(() => new THREE.Vector3());
  model.bones.forEach(({ at, parent }, i) => rest[i].fromArray(at).add(parent >= 0 ? rest[parent] : new THREE.Vector3()));
  const from = (a: string, b: string) => rest[number[b]].clone().sub(rest[number[a]]).normalize();
  const straight = (a: string, b: string) => new THREE.Quaternion().setFromUnitVectors(from(a, b), DOWN);
  const limbs = (['L', 'R'] as const).map((s, i) => ({
    side: i === 0 ? -1 : 1,
    arm: [`arm${s}`, `fore${s}`, `hand${s}`], leg: [`thigh${s}`, `shin${s}`, `foot${s}`], ear: `ear${s}`,
    upperArm: straight(`arm${s}`, `fore${s}`), foreArm: straight(`fore${s}`, `hand${s}`), thigh: straight(`thigh${s}`, `shin${s}`), shin: straight(`shin${s}`, `foot${s}`),
  }));
  const legs = (rest[number.thighL].distanceTo(rest[number.shinL]) + rest[number.shinL].distanceTo(rest[number.footL])) / ((THIGH + SHIN) * METRES_PER_UNIT);

  const hung = (bone: string, x: number, y: number, z: number) => {
    const place = new THREE.Object3D();
    place.position.set(x, y, z).sub(rest[number[bone]]);
    bones[bone].add(place);
    return place;
  };
  const palm = (s: 'L' | 'R') => {
    const at = rest[number[`hand${s}`]].clone().addScaledVector(from(`fore${s}`, `hand${s}`), 0.075);
    return hung(`hand${s}`, at.x, at.y, at.z);
  };
  const gripped = () => {
    const place = palm('R');
    // Across the palm, which faces in and a little down at rest, as the paws are made (`paw` in art/storybook/crewkit.py).
    const fingers = from('foreR', 'handR');
    const faces = new THREE.Vector3(-0.8, -0.4, 0).projectOnPlane(fingers).normalize();
    place.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(faces, fingers.clone().cross(faces), fingers));
    // What hangs there is of the size it is in the scene: the bones are in metres.
    place.scale.setScalar(METRES_PER_UNIT);
    return place;
  };
  /** At the right hip, on whatever it wears there: a hair out from the furthest of it that way, as high as the hips are. */
  const hipAt = (): [number, number, number] => {
    const hips = rest[number.hips];
    const way = new THREE.Vector3(1, 0, -0.15).normalize();
    const places = geometry.getAttribute('position');
    const at = new THREE.Vector3();
    let out = 0.08;
    for (let i = 0; i < places.count; i++) {
      at.fromBufferAttribute(places, i).sub(hips);
      const aside = Math.abs(at.x * way.z - at.z * way.x);
      if (Math.abs(at.y) < 0.05 && aside < 0.04) out = Math.max(out, Math.min(0.24, at.dot(way)));
    }
    return [hips.x + way.x * (out + 0.03), hips.y + 0.02, hips.z + way.z * (out + 0.03)];
  };
  const attachments: Record<Attachment, THREE.Object3D> = { handL: palm('L'), handR: palm('R'), grip: gripped(), back: hung('chest', ...model.backAt), head: hung('head', ...model.crownAt), belt: hung('hips', ...hipAt()) };

  /** Under the ball of each foot. */
  const soles = (['L', 'R'] as const).map((s) => { const [x, , z] = rest[number[`foot${s}`]].toArray(); return hung(`foot${s}`, x, 0, z - 0.03); });

  const mouth = model.mouthAt && hung('head', ...model.mouthAt);
  let inMouth = 0;

  const body = new THREE.Group();
  body.add(mesh);
  const object = new THREE.Group();
  object.add(body, shadow);

  const [stance, layerStance, clipStance] = [newStance(model), newStance(model), newStance(model)];
  const masks: Record<Layer['on'], Float32Array | undefined> = {
    all: undefined,
    paws: Float32Array.from(model.bones, ({ name }) => (PAWS.test(name) ? 1 : 0)),
    upper: Float32Array.from(model.bones, ({ name }) => (PAWS.test(name) ? 1 : UPPER[name] ?? 0)),
  };

  function heap({ layers }: Performance, into: Stance) {
    restStance(into);
    layers.forEach(({ clips, weight, on }) => {
      clips.forEach(({ clip, at, weight: share }, i) => {
        if (share <= 0 && i > 0) return;
        sampleClip(model, model.clips[clip], at, i === 0 ? layerStance : clipStance);
        if (i > 0) mixStance(layerStance, clipStance, share);
      });
      mixStance(into, layerStance, weight, masks[on]);
    });
  }

  /** Its tail, from its root, of however many lengths it has. */
  const tailBones = Object.keys(number).filter((name) => /^tail\d/.test(name));
  const set = (name: string, turn: THREE.Quaternion) => turn.toArray(stance.turns, number[name] * 4);
  const own = new THREE.Quaternion();
  /** Turns a bone more, before its own turn or after it. */
  function add(name: string, turn: THREE.Quaternion, isBefore = false) {
    if (number[name] === undefined) return;
    own.fromArray(stance.turns, number[name] * 4);
    if (isBefore) own.premultiply(turn);
    else own.multiply(turn);
    own.toArray(stance.turns, number[name] * 4);
  }

  /** The joints of a pose, on this animal's own bones: all of them, or those that `isOwn` says are not the performance's. */
  function follow(pose: Pose, isOwn: (part: keyof Pose) => boolean) {
    const has = (...parts: (keyof Pose)[]) => parts.some((part) => !isOwn(part));
    const { lean, roll, twist } = pose;
    if (has('lean', 'roll', 'twist', 'bob')) {
      stance.move.set([0, pose.bob * METRES_PER_UNIT * legs, 0]);
      set('root', turnOf(0, 0, 0));
      set('hips', turnOf(-lean * 0.6, 0, roll));
      set('spine', turnOf(-lean * 0.4, twist * 0.5, 0));
      set('chest', turnOf(0, twist * 0.5, 0));
      set('neck', turnOf(lean * 0.5, 0, 0));
    }
    if (has('head', 'lean', 'roll', 'twist')) set('head', turnOf(pose.head.pitch + lean * 0.4, pose.head.yaw - twist, pose.head.roll - roll * 0.5));
    limbs.forEach(({ side, arm, leg, ear, upperArm, foreArm, thigh, shin }, i) => {
      if (has('arms')) {
        const { swing, spread, bend }: Limb = pose.arms[i];
        set(arm[0], turnOf(swing, 0, side * spread).multiply(upperArm));
        set(arm[1], upperArm.clone().invert().multiply(turnOf(bend, 0, 0)).multiply(foreArm));
        set(arm[2], turnOf(0, 0, 0));
      }
      if (has('legs')) {
        const { swing, spread, bend }: Limb = pose.legs[i];
        set(leg[0], turnOf(swing, 0, side * spread).multiply(thigh));
        set(leg[1], thigh.clone().invert().multiply(turnOf(-bend, 0, 0)).multiply(shin));
        // The sole kept near level.
        set(leg[2], shin.clone().invert().multiply(turnOf(bend - swing, 0, 0)));
      }
      if (has('ears')) set(ear, turnOf(pose.ears[i].back, -side * pose.ears[i].turn, 0));
    });
    if (has('tail')) {
      const { sway, lift, curl } = pose.tail;
      // The poses are made for a tail of eight lengths.
      const share = 8 / tailBones.length;
      tailBones.forEach((name, i) => set(name, i === 0 ? turnOf(animal.tailDroop - lift, sway, 0) : turnOf(-curl * 0.42 * share, sway * 0.21 * share, 0)));
    }
  }

  function trail({ tail, ears, cape, scarf, look, aimUp, face }: Performance) {
    const springs = { tail0: tail[0], tail1: tail[1], tail2: tail[2], cape, scarf };
    for (const [name, [spring, up, aside]] of Object.entries(model.trails)) {
      const { up: sways, left } = springs[spring];
      // A tail is turned about the upright; cloth swings from where it hangs, and leaning back to aim up, clear of the back.
      if (name.startsWith('tail')) add(name, turnOf(-sways * up, left * aside, 0), true);
      else add(name, turnOf(-sways * up - (HANGS_FROM_CHEST.test(name) ? Math.max(0, aimUp) : 0), 0, -left * aside), true);
    }
    // Feelings are in the ears as much as in the eyes.
    let [ahead, out, tip] = [0, 0, 0];
    for (const [name, much] of Object.entries(face)) {
      const [toAhead, toOut, toTip = 0] = model.ears[name] ?? [0, 0];
      [ahead, out, tip] = [ahead + toAhead * much * RADIANS, out + toOut * much * RADIANS, tip + toTip * much * RADIANS];
    }
    for (const { ear, side } of limbs) add(ear, turnOf(-ahead + ears.up, 0, side * out - ears.left * 0.6), true);
    if (tip !== 0) add('tipR', turnOf(-tip, 0, 0), true);
    add('neck', turnOf(look.up * 0.35, look.left * 0.35, 0), true);
    add('head', turnOf(look.up * 0.65, look.left * 0.65, 0, 'YXZ'), true);
    if (aimUp !== 0) {
      add('chest', turnOf(aimUp * 0.8, 0, 0), true);
      add('spine', turnOf(aimUp * 0.2, 0, 0), true);
      add('head', turnOf(-aimUp * 0.2, 0, 0), true);
    }
  }

  return {
    object, material, bones, mesh,
    place(x, y, z, facing, ground = y) {
      body.position.set(x, y, z);
      body.rotation.set(0, facing, 0);
      const height = y - ground;
      shadow.position.set(x, ground + 0.004, z);
      shadow.scale.setScalar(1 / (1 + height));
      shadow.visible = height < 3;
    },
    apply(pose) {
      const { performance } = pose;
      const made = performance?.of;
      inMouth = performance?.inMouth ?? 0;
      if (performance) {
        heap(performance, stance);
        follow(pose, (part) => pose[part] === made![part]);
        trail(performance);
      } else {
        restStance(stance);
        follow(pose, () => false);
      }
      const { turns, move } = stance;
      all.forEach((bone, i) => bone.quaternion.fromArray(turns, i * 4));
      for (const name of model.hangs) {
        // Against all that it hangs from, whichever way up that is.
        own.identity();
        for (let on = bones[name].parent; on instanceof THREE.Bone; on = on.parent) own.premultiply(on.quaternion);
        bones[name].quaternion.premultiply(own.invert());
      }
      const [x, y, z] = model.bones[number.root].at;
      bones.root.position.set(x + move[0], y + move[1], z + move[2]);
      bones.chest.scale.setScalar(1);
      const { ahead, left, about = ROPE_HOLD }: Performance['tilt'] = performance?.tilt ?? { ahead: 0, left: 0 };
      leaning.rotation.set(-ahead, 0, left);
      // It leans about its hold, which stays where it is.
      leaning.position.set(0, about, 0).applyQuaternion(leaning.quaternion).negate();
      leaning.position.y += about;
      const [right, up, back] = performance?.offset ?? [0, 0, 0];
      leaning.position.x += right;
      leaning.position.y += up;
      leaning.position.z += back;
      bones.bow?.scale.setScalar(Math.max(1e-4, performance?.bow ?? 0));
      // The bat's hood is on his head; what it is on his shoulders is folded away (the tavern lets it down).
      bones.cowl?.scale.setScalar(1e-4);
      // His shoes are off to hang by his feet, and are round his neck.
      if (bones.pair) {
        const off = Math.min(1, Math.max(0, pose.grip.ceiling * 2 - 0.5));
        for (const name of ['shoeL', 'shoeR', 'cuffL', 'cuffR']) bones[name].scale.setScalar(Math.max(1e-4, 1 - off));
        bones.pair.scale.setScalar(Math.max(1e-4, off));
      }
      const shown = mesh.morphTargetInfluences!;
      shown.fill(0);
      for (const [name, much] of Object.entries(performance?.face ?? {})) {
        const i = influence.get(name);
        if (i !== undefined) shown[i] = much;
      }
    },
    attach: (at) => attachments[at],
    pawsAt() {
      object.updateMatrixWorld(true);
      const [left, right] = [attachments.handL.getWorldPosition(new THREE.Vector3()), attachments.handR.getWorldPosition(new THREE.Vector3())];
      const between = left.lerp(right, 0.5);
      return mouth && inMouth > 0 ? between.lerp(mouth.getWorldPosition(right), inMouth) : between;
    },
    feetAt() {
      object.updateMatrixWorld(true);
      const [left, right] = soles.map((sole) => sole.getWorldPosition(new THREE.Vector3()));
      return left.lerp(right, 0.5);
    },
    beltAt() {
      object.updateMatrixWorld(true);
      return attachments.belt.getWorldPosition(new THREE.Vector3());
    },
    dispose() {
      giveBack();
      mesh.skeleton.dispose();
      const dark = shadow.material as THREE.MeshBasicMaterial;
      dark.map?.dispose();
      dark.dispose();
      shadow.geometry.dispose();
    },
  };
}
