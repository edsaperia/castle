// Any animal of the crew as it is drawn: one skinned mesh of low-poly parts on its skeleton, so that the whole animal is a
// single draw. Its colours are in its corners, with each face a little lighter or darker than the next, for a painted
// look; faces are flat-shaded. Sizes are in metres here, and the whole is scaled to grid units.
//
// It faces -z, its right hand is +x, and its feet are at its origin. `apply` puts it in a pose from `motion.ts`.
import * as THREE from 'three';
import { createRng } from '../rng';
import { METRES_PER_UNIT } from '../scale';
import type { Animal, CoreBone, Reach } from './animal';
import { SHIN, THIGH, type Limb, type Pose } from './motion';
import { createModelFigure, dressFor } from './storybook/modelFigure';

/** Places to hang things on: a crossbow in a hand, a pack on the back, a crown on the head. `grip` is in the right paw, turned as what it grips is: +y is up out of the fist, by the thumb. */
/** `belt` is at the right hip, out beyond what is worn there, where something can hang and be seen from behind. */
export type Attachment = 'handL' | 'handR' | 'grip' | 'back' | 'head' | 'belt';

/** Where each bone is at rest, from the root. */
function restPlaces({ bones }: Animal): Record<string, THREE.Vector3> {
  const places: Record<string, THREE.Vector3> = {};
  for (const [name, [parent, [x, y, z]]] of Object.entries(bones)) {
    places[name] = new THREE.Vector3(x, y, z).add(parent ? places[parent] : new THREE.Vector3());
  }
  return places;
}

/** All the parts as one geometry, in place over the rest skeleton, each corner tied to its part's bone, or to two where it bends. */
export function figureGeometry(animal: Animal, seed = 7): THREE.BufferGeometry {
  const rng = createRng(seed);
  const names = Object.keys(animal.bones);
  const places = restPlaces(animal);
  const pieces = animal.parts().map(({ geometry, bone, colour, bend }) => {
    const size = animal.sizes?.[bone];
    if (size !== undefined) geometry.scale(size, size, size);
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    const corners = flat.getAttribute('position');
    const { count } = corners;
    const colours = new Float32Array(count * 3);
    const own = colour === 'own' ? flat.getAttribute('color') : undefined;
    const base = new THREE.Color(colour === 'own' ? 0 : animal.colours[colour]);
    const tone = new THREE.Color();
    for (let face = 0; face < count / 3; face++) {
      // Each face its own stroke: a little lighter or darker, and a touch warmer or cooler.
      const light = 0.9 + rng() * 0.2;
      const warm = (rng() - 0.5) * 0.06;
      if (own) base.fromBufferAttribute(own, face * 3);
      tone.setRGB(base.r * light * (1 + warm), base.g * light, base.b * light * (1 - warm));
      for (let k = 0; k < 3; k++) tone.toArray(colours, (face * 3 + k) * 3);
    }
    const [index, weight] = [new Uint16Array(count * 4), new Float32Array(count * 4)];
    const corner = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const [first, second, share] = bend?.(corner.fromBufferAttribute(corners, i)) ?? [bone, bone, 0];
      index.set([names.indexOf(first), share > 0 ? names.indexOf(second) : 0], i * 4);
      weight.set([1 - share, share], i * 4);
    }
    flat.translate(places[bone].x, places[bone].y, places[bone].z);
    flat.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    flat.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
    flat.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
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

export interface Figure {
  /** The animal and its shadow on the ground; put in the scene, and moved with `place`. */
  readonly object: THREE.Group;
  /** Its own material, for the castle to light as it lights its land. */
  readonly material: THREE.MeshLambertMaterial;
  /** Its feet at (x, y, z), facing a yaw. `ground`, if given, is where its shadow lies. */
  place(x: number, y: number, z: number, facing: number, ground?: number): void;
  apply(pose: Pose): void;
  /** Something to hang a thing on, which moves with the animal. */
  attach(at: Attachment): THREE.Object3D;
  /** Between the paws, in the drawing's coordinates, as the last pose and place have them: where a carried thing is held. */
  pawsAt(): { x: number; y: number; z: number };
  /** Likewise between the feet, under the soles: where the top is of what it carries there as it flies. */
  feetAt(): { x: number; y: number; z: number };
  /** And at the belt, at the right hip: where a key hangs from. */
  beltAt(): { x: number; y: number; z: number };
  dispose(): void;
}

/** A soft dark round under the feet, so that the animal stands on the ground and does not float over it. */
export function shadowDisc(across: number): THREE.Mesh {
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
    new THREE.PlaneGeometry(across, across).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  disc.renderOrder = 2;
  return disc;
}

const figureMaterial = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });

/** An animal to put in a scene. Several can share a `material`, which then outlives them. */
export function createFigure(animal: Animal, shared?: THREE.MeshLambertMaterial): Figure {
  const material = shared ?? figureMaterial();
  if (!animal.model) dressFor(material, undefined);
  return animal.model ? createComingFigure(animal, animal.model, material, !shared) : createPartsFigure(animal, material, !shared);
}

const ATTACHMENTS: readonly Attachment[] = ['handL', 'handR', 'grip', 'back', 'head', 'belt'];

/** An animal with a model file, drawn from its plain parts until its file has come: then it changes, wherever it is and whatever it has on. */
function createComingFigure(animal: Animal, source: NonNullable<Animal['model']>, material: THREE.MeshLambertMaterial, isOwn: boolean): Figure {
  const object = new THREE.Group();
  let where: Parameters<Figure['place']> | undefined;
  let posed: Pose | undefined;
  let isGone = false;
  const made = (model: NonNullable<typeof source.model>) => createModelFigure(animal, model, material, shadowDisc(animal.shadow));
  let figure: Figure = source.model ? made(source.model) : createPartsFigure(animal, material, false);
  if (!source.model) {
    dressFor(material, undefined);
    void source.load().then((model) => {
      if (!model || isGone) return;
      const [before, next] = [figure, made(model)];
      for (const at of ATTACHMENTS) {
        const [old, now] = [before.attach(at), next.attach(at)];
        // Its bones are its own; what was hung on it goes over.
        for (const thing of [...old.children]) if (!(thing instanceof THREE.Bone)) now.add(thing);
      }
      object.remove(before.object);
      before.dispose();
      figure = next;
      object.add(figure.object);
      if (where) figure.place(...where);
      if (posed) figure.apply(posed);
    });
  }
  object.add(figure.object);
  return {
    object, material,
    place: (...at) => figure.place(...(where = at)),
    apply: (pose) => figure.apply(posed = pose),
    attach: (at) => figure.attach(at),
    pawsAt: () => figure.pawsAt(),
    feetAt: () => figure.feetAt(),
    beltAt: () => figure.beltAt(),
    dispose() {
      isGone = true;
      figure.dispose();
      if (isOwn) material.dispose();
    },
  };
}

function createPartsFigure(animal: Animal, material: THREE.MeshLambertMaterial, isOwn: boolean): Figure {
  const geometry = figureGeometry(animal);
  const bones: Record<string, THREE.Bone> = {};
  for (const [name, [parent, at]] of Object.entries(animal.bones)) {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.fromArray(at);
    bones[name] = bone;
    if (parent) bones[parent].add(bone);
  }
  const core = bones as Record<CoreBone, THREE.Bone>;
  const tail = Object.keys(bones).filter((name) => /^tail\d+$/.test(name)).map((name) => bones[name]);
  const hipsUp = animal.bones.hips[1][1];
  // The poses are made for the fox's legs: a shorter-legged animal's hips go up and down as much less.
  const legs = -(animal.bones.kneeL[1][1] + animal.bones.footL[1][1]) / ((THIGH + SHIN) * METRES_PER_UNIT);
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.add(core.root);
  mesh.bind(new THREE.Skeleton(Object.values(bones)));
  mesh.frustumCulled = false;
  mesh.scale.setScalar(1 / METRES_PER_UNIT);
  const hung = (bone: THREE.Bone, at: readonly [number, number, number]) => {
    const place = new THREE.Object3D();
    place.position.fromArray(at);
    bone.add(place);
    return place;
  };
  const attachments: Record<Attachment, THREE.Object3D> = {
    handL: core.handL, handR: core.handR, grip: core.handR, back: hung(core.chest, animal.backAt), head: hung(core.head, animal.crownAt), belt: hung(core.hips, [0.19, 0, -0.03]),
  };

  const body = new THREE.Group();
  body.add(mesh);
  const shadow = shadowDisc(animal.shadow);
  const object = new THREE.Group();
  object.add(body, shadow);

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

  const neckUp = animal.bones.neck[1][1];
  /** Brings the paws to what they hold, by how much they hold it, 0 to 1. */
  function reachFor({ up = 0, ahead = 0, stretch = 1, raise = 0, out = 0, bend = 1, nod = 0, look = 0, duck = 0 }: Reach, held: number) {
    if (held <= 0) return;
    core.root.position.y += up * held;
    core.root.position.z -= ahead * held;
    core.head.rotation.x += nod * held;
    core.head.rotation.y += look * held;
    core.neck.position.y = neckUp - duck * held;
    const long = 1 + (stretch - 1) * held;
    for (const [arm, elbow, hand, side] of [[core.armL, core.elbowL, core.handL, -1], [core.armR, core.elbowR, core.handR, 1]] as const) {
      arm.rotation.x += raise * held;
      arm.rotation.z += side * out * held;
      elbow.rotation.x *= 1 - (1 - bend) * held;
      arm.scale.y = long;
      // The paw keeps its size.
      hand.scale.y = 1 / long;
    }
  }

  return {
    object, material,
    place(x, y, z, facing, ground = y) {
      body.position.set(x, y, z);
      body.rotation.set(0, facing, 0);
      const height = y - ground;
      shadow.position.set(x, ground + 0.004, z);
      shadow.scale.setScalar(1 / (1 + height));
      shadow.visible = height < 3;
    },
    apply(pose) {
      const { root, hips, spine, chest, neck, head } = core;
      root.position.set(0, 0, 0);
      if (animal.reach) {
        for (const bone of [core.armL, core.armR, core.handL, core.handR]) bone.scale.y = 1;
        neck.position.y = neckUp;
      }
      hips.position.y = hipsUp + pose.bob * METRES_PER_UNIT * legs;
      hips.rotation.set(-pose.lean * 0.6, 0, pose.roll);
      spine.rotation.set(-pose.lean * 0.4, pose.twist * 0.5, 0);
      chest.rotation.set(0, pose.twist * 0.5, 0);
      chest.scale.set(1 + 0.015 * pose.breath, 1 + 0.01 * pose.breath, 1 + 0.025 * pose.breath);
      neck.rotation.set(pose.lean * 0.5, 0, 0);
      head.rotation.set(pose.head.pitch + pose.lean * 0.4, pose.head.yaw - pose.twist, pose.head.roll - pose.roll * 0.5);
      swingArm(core.armL, core.elbowL, pose.arms[0], -1);
      swingArm(core.armR, core.elbowR, pose.arms[1], 1);
      swingLeg(core.legL, core.kneeL, core.footL, pose.legs[0], -1);
      swingLeg(core.legR, core.kneeR, core.footR, pose.legs[1], 1);
      const { sway, lift, curl } = pose.tail;
      // The tail hangs back and down from the hips, and rises from there.
      tail.forEach((bone, i) => {
        if (i === 0) bone.rotation.set(animal.tailDroop - lift, sway, 0);
        else if (i === 1) bone.rotation.set(-curl, sway * 0.6, 0);
        else bone.rotation.set(-curl * 1.2, sway * 0.5, 0);
      });
      for (const [bone, ear, side] of [[core.earL, pose.ears[0], -1], [core.earR, pose.ears[1], 1]] as const) {
        bone.rotation.set(ear.back, -side * ear.turn, side * animal.earTilt);
      }
      if (animal.reach) for (const on of ['wall', 'ceiling', 'rope'] as const) reachFor(animal.reach[on], pose.grip[on]);
      animal.drive?.(bones, pose);
    },
    attach: (at) => attachments[at],
    pawsAt() {
      object.updateMatrixWorld(true);
      const [left, right] = [core.handL.getWorldPosition(new THREE.Vector3()), core.handR.getWorldPosition(new THREE.Vector3())];
      return { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2, z: (left.z + right.z) / 2 };
    },
    feetAt() {
      object.updateMatrixWorld(true);
      const [left, right] = [core.footL.getWorldPosition(new THREE.Vector3()), core.footR.getWorldPosition(new THREE.Vector3())];
      return left.lerp(right, 0.5);
    },
    beltAt() {
      object.updateMatrixWorld(true);
      return attachments.belt.getWorldPosition(new THREE.Vector3());
    },
    dispose() {
      geometry.dispose();
      if (isOwn) material.dispose();
      (shadow.material as THREE.MeshBasicMaterial).map?.dispose();
      (shadow.material as THREE.MeshBasicMaterial).dispose();
      shadow.geometry.dispose();
    },
  };
}

/** Whole, it is drawn before all else that can be seen through, as if it could not be; thinned, after them, so that lights and flames show through it. */
const ORDER = { whole: -1, outline: 6.5, thin: 7 } as const;

/** The player's own figure, which can become any animal at once, wherever it is. */
export interface PlayerFigure extends Figure {
  readonly animal: Animal;
  become(animal: Animal): void;
  /** Draws so much of it, from 1, whole, to 0: like a ghost of it, in one skin, through which all behind it shows. */
  thin(share: number): void;
}

export function createPlayerFigure(first: Animal): PlayerFigure {
  const material = figureMaterial();
  // Seen through from the start, or its shader would be made again as it is first thinned.
  material.transparent = true;
  // Thinned, its own nearest skin is found first, and only that is drawn: never an arm through a cloak.
  const nearest = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const outlines = new WeakMap<THREE.SkinnedMesh, THREE.SkinnedMesh>();
  function outlineOf(mesh: THREE.SkinnedMesh): THREE.SkinnedMesh {
    let own = outlines.get(mesh);
    if (!own) {
      own = new THREE.SkinnedMesh(mesh.geometry, nearest);
      own.name = 'Nearest skin';
      own.bind(mesh.skeleton, mesh.bindMatrix);
      own.morphTargetInfluences = mesh.morphTargetInfluences;
      own.morphTargetDictionary = mesh.morphTargetDictionary;
      own.frustumCulled = false;
      own.renderOrder = ORDER.outline;
      mesh.add(own);
      outlines.set(mesh, own);
    }
    return own;
  }
  const object = new THREE.Group();
  let [animal, figure] = [first, createFigure(first, material)];
  object.add(figure.object);
  return {
    object, material,
    get animal() { return animal; },
    become(next) {
      if (next === animal) return;
      object.remove(figure.object);
      figure.dispose();
      [animal, figure] = [next, createFigure(next, material)];
      object.add(figure.object);
    },
    thin(share) {
      material.opacity = share;
      const skins: THREE.SkinnedMesh[] = [];
      object.traverse((one) => { if (one instanceof THREE.SkinnedMesh && one.material === material) skins.push(one); });
      for (const skin of skins) {
        skin.renderOrder = share < 1 ? ORDER.thin : ORDER.whole;
        if (share < 1 || outlines.has(skin)) outlineOf(skin).visible = share < 1;
      }
    },
    place: (...where) => figure.place(...where),
    apply: (pose) => figure.apply(pose),
    attach: (at) => figure.attach(at),
    pawsAt: () => figure.pawsAt(),
    feetAt: () => figure.feetAt(),
    beltAt: () => figure.beltAt(),
    dispose() {
      figure.dispose();
      material.dispose();
      nearest.dispose();
    },
  };
}
