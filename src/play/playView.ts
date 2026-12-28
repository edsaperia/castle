// The drawing of the prototypes on the castle's stage: the bolts, many at once; the rope and its hook; the things that
// can be carried; and the crossbow, or the thing in the hands, before the eye.
import * as THREE from 'three';
import { lightByCarried } from '../castle/carriedLight';
import type { View } from '../player/walk';
import { CROWN } from '../castle/crown';
import { crown as crownShape } from '../props/crown';
import { boltShape, crossbowShape, hookShape, ropeShape, thingShape } from '../props/playThings';
import { metres } from '../scale';
import type { Abilities } from './abilities';
import { isAtHome, isGreatPrize, THING_SIZES, type Thing, type ThingKind } from './carry';
import { chestOf } from './grapple';
import { MOST_BOLTS, RELOAD } from './measures';
import { playStage, type PlayStage } from './stage';

export interface PlayView {
  /**
   * Puts everything where the abilities have it, seen from `eye`. With `body`, the eye of a body that is drawn (in third
   * person), the rope and what is held are before that instead, and the crossbow is the body's own. `paws`, if given,
   * is where the body holds what it carries, and `head` is where a crown sits on it. Aiming in first person, the bow is
   * raised to the middle of the view.
   */
  draw(abilities: Abilities, eye: View, seconds: number, body?: View, how?: { paws?: { x: number; y: number; z: number }; head?: THREE.Object3D; isAiming?: boolean }): void;
  dispose(): void;
}

const Y = new THREE.Vector3(0, 1, 0);
/** The crossbow is drawn smaller than it is, held as it would be, or it would fill the view. */
const BOW_SCALE = 0.55;
/** Things further than this from the eye, 30 m, are not drawn. */
const THINGS_SEEN = metres(30);
const Z = new THREE.Vector3(0, 0, 1);
/** On the fox's head the crown is drawn smaller than on its stand: 18 cm across, between the ears. */
const ON_THE_FOX = 0.4;
/**
 * Worn in first person it is where a crown is on a head: round the eye, its band 22 cm over it. Only a sliver of the
 * band's front shows at the top of the view, wherever the eye looks.
 */
const RIM = { ahead: 0, up: metres(0.11), scale: 1 };

export function createPlayView({ group, carried, library }: PlayStage): PlayView {
  const material = lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true }), carried);
  const bolts = new THREE.InstancedMesh(boltShape(), material, MOST_BOLTS);
  bolts.count = 0;
  // They move about: what is drawn is not to be judged by where they first were.
  bolts.frustumCulled = false;
  const rope = new THREE.Mesh(ropeShape(), material);
  const hook = new THREE.Mesh(hookShape(), material);
  const bow = new THREE.Mesh(crossbowShape(), material);
  /** The things, each kind drawn at once. */
  const kinds = new Map<ThingKind, THREE.InstancedMesh>();
  /** The crown, once it is off its stand. */
  const crown = crownShape(library, CROWN);
  crown.traverse((one) => { one.frustumCulled = false; });
  for (const one of [bolts, rope, hook, bow]) one.frustumCulled = false;
  group.add(bolts, rope, hook, bow, crown);
  const headPlace = new THREE.Vector3();
  const headTurn = new THREE.Quaternion();

  const matrix = new THREE.Matrix4();
  const [place, turn, size, way] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1), new THREE.Vector3()];
  const eyeTurn = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  /** A place before the eye, by how far to the right, up and ahead of it. */
  const beforeEye = (eye: View, right: number, up: number, ahead: number) =>
    place.set(right, up, -ahead).applyQuaternion(eyeTurn).add(new THREE.Vector3(eye.x, eye.y, eye.z));
  let kick = 0;
  /** How far the bow is raised to aim, 0 to 1. */
  let aimed = 0;
  let lastLoosed = 0;

  /** The drawing of a kind of thing, with room for at least `most` of them. */
  function kindOf(kind: Exclude<ThingKind, 'Crown'>, most: number): THREE.InstancedMesh {
    let mesh = kinds.get(kind);
    if (!mesh || mesh.instanceMatrix.count < most) {
      const shape = mesh?.geometry ?? thingShape(kind);
      if (mesh) {
        mesh.removeFromParent();
        mesh.dispose();
      }
      mesh = new THREE.InstancedMesh(shape, material, Math.max(8, most * 2));
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      kinds.set(kind, mesh);
      group.add(mesh);
    }
    return mesh;
  }

  return {
    draw(abilities, seen, seconds, body, { paws, head, isAiming = false } = {}) {
      const eye = body ?? seen;
      euler.set(eye.pitch, eye.yaw, 0);
      eyeTurn.setFromEuler(euler);

      // The bolts.
      const { bolts: all } = abilities.quarrels;
      bolts.count = all.length;
      all.forEach((bolt, i) => {
        // Flying, it points along its flight; still, its velocity is the way it points.
        const pointing = way.set(bolt.velocity.x, bolt.velocity.y, bolt.velocity.z);
        if (pointing.lengthSq() < 1e-12) pointing.set(0, 0, -1);
        turn.setFromUnitVectors(Z, pointing.normalize().negate());
        matrix.compose(place.set(bolt.at.x, bolt.at.y, bolt.at.z), turn, size.set(1, 1, 1));
        bolts.setMatrixAt(i, matrix);
      });
      bolts.instanceMatrix.needsUpdate = true;

      // The rope, from the hands to the hook.
      const { rope: line } = abilities;
      rope.visible = hook.visible = line !== undefined;
      if (line) {
        const from = new THREE.Vector3(eye.x, eye.y - metres(0.35), eye.z);
        if (line.phase === 'hang') {
          const chest = chestOf({ x: eye.x, y: eye.y - metres(1.6), z: eye.z });
          from.set(chest.x, chest.y + metres(0.35), chest.z);
        }
        const to = new THREE.Vector3(line.hold.anchor.x, line.hold.anchor.y, line.hold.anchor.z);
        const along = to.clone().sub(from);
        rope.position.copy(from);
        rope.quaternion.setFromUnitVectors(Y, along.clone().normalize());
        rope.scale.set(1, along.length(), 1);
        hook.position.copy(to);
        hook.quaternion.setFromUnitVectors(Y, along.clone().normalize().negate());
      }

      // The things, and the one held before the eye.
      const held = abilities.things.held;
      const byKind = new Map<ThingKind, Thing[]>();
      for (const thing of abilities.things.all) {
        // The great prize: on its stand the castle draws its own, and the crown has more to it than a shape.
        if (thing.kind === 'Crown' || (isGreatPrize(thing.kind) && isAtHome(thing))) continue;
        // Far off, they are too small to see.
        if (thing !== held && Math.hypot(thing.at.x - seen.x, thing.at.y - seen.y, thing.at.z - seen.z) > THINGS_SEEN) continue;
        byKind.set(thing.kind, [...(byKind.get(thing.kind) ?? []), thing]);
      }
      for (const [kind, mesh] of kinds) if (!byKind.has(kind)) mesh.count = 0;
      for (const [kind, all] of byKind) {
        const mesh = kindOf(kind as Exclude<ThingKind, 'Crown'>, all.length);
        mesh.count = all.length;
        all.forEach((thing, i) => {
          if (thing === held) {
            const { height } = THING_SIZES[thing.kind];
            if (paws) place.set(paws.x, paws.y - height / 2, paws.z);
            else place.copy(beforeEye(eye, metres(0.2), metres(-0.24) - height / 2, metres(0.6)));
            turn.setFromAxisAngle(Y, eye.yaw);
          } else {
            place.set(thing.at.x, thing.at.y, thing.at.z);
            turn.setFromAxisAngle(Y, thing.yaw);
          }
          mesh.setMatrixAt(i, matrix.compose(place, turn, size.set(1, 1, 1)));
        });
        mesh.instanceMatrix.needsUpdate = true;
      }

      // The crown, off its stand: it is held, worn, or wherever it was put.
      const prize = abilities.things.all.find(({ kind }) => isGreatPrize(kind));
      const isHome = !prize || isAtHome(prize);
      if (playStage.prizeOnStand) playStage.prizeOnStand.visible = isHome;
      const own = prize?.kind === 'Crown' ? prize : undefined;
      crown.visible = own !== undefined && !isHome;
      if (own && !isHome) {
        crown.scale.setScalar(1);
        if (own === held) {
          crown.position.copy(beforeEye(eye, metres(0.2), metres(-0.3) - CROWN.height / 2, metres(0.65)));
          crown.quaternion.setFromAxisAngle(Y, eye.yaw);
        } else if (own.state === 'worn' && head) {
          head.updateWorldMatrix(true, false);
          head.matrixWorld.decompose(headPlace, headTurn, size);
          crown.position.copy(headPlace);
          crown.quaternion.copy(headTurn);
          crown.scale.setScalar(ON_THE_FOX);
        } else if (own.state === 'worn') {
          crown.visible = !body;
          crown.position.copy(beforeEye(seen, 0, RIM.up, RIM.ahead));
          crown.quaternion.copy(eyeTurn);
          crown.scale.setScalar(RIM.scale);
        } else {
          crown.position.set(own.at.x, own.at.y, own.at.z);
          crown.quaternion.setFromAxisAngle(Y, own.yaw);
        }
      }

      // The crossbow, unless the hands are full: it kicks when loosed, and sinks while it is spanned again.
      bow.visible = !held && !abilities.grip && !body;
      if (abilities.reloading > 0 && lastLoosed === 0) kick = 1;
      lastLoosed = abilities.reloading;
      kick = Math.max(0, kick - seconds * 8);
      const spanning = abilities.reloading > 0 ? Math.sin((Math.PI * abilities.reloading) / RELOAD) : 0;
      // Aiming down the sights it comes up to the middle, under the eye, and closer.
      aimed += ((isAiming ? 1 : 0) - aimed) * (1 - Math.exp(-12 * seconds));
      bow.position.copy(beforeEye(eye, metres(0.17) * (1 - aimed), metres(-0.2) + aimed * metres(0.11) - spanning * metres(0.1), metres(0.5) - aimed * metres(0.12) - kick * metres(0.05)));
      bow.quaternion.copy(eyeTurn);
      bow.scale.setScalar(BOW_SCALE);

      group.updateMatrixWorld(true);
    },

    dispose() {
      for (const mesh of kinds.values()) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.dispose();
      }
      group.remove(bolts, rope, hook, bow, crown);
      if (playStage.prizeOnStand) playStage.prizeOnStand.visible = true;
      crown.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
      bolts.dispose();
      for (const one of [bolts, rope, hook, bow]) one.geometry.dispose();
      material.dispose();
    },
  };
}
