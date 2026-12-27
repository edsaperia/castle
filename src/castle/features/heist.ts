// The things a heist's plan asks the player to pick up (src/heist/), drawn where the plan says they are while a heist is
// on, and gone once taken; and the shields that are its signs, by the ways out where the words need them (signs.ts). The crown is the castle's own, on its stand, and is hidden there once taken.
import * as THREE from 'three';
import { dogsInPlay, heistInPlay, type DogsThings } from '../../heist/live';
import { crateShape, plateShape, sackShape } from '../../props/pushThings';
import { portcullis } from '../../props/doors';
import { LOOT } from '../../heist/loot';
import { SIGN_PAINTS } from '../../heist/signColours';
import type { Sign } from '../../heist/signs';
import type { ThingKind } from '../../play/carry';
import { playStage } from '../../play/stage';
import { crown as crownShape } from '../../props/crown';
import { thingShape } from '../../props/playThings';
import { signShield } from '../../props/signShield';
import { lightInRoom } from '../castleLight';
import { CROWN } from '../crown';
import { feature } from '../feature';

const KINDS = (Object.keys(LOOT) as ThingKind[]).filter((kind) => kind !== 'Crown');
const MOST = 8;
const MOST_SIGNS = 64;
/** Dog's things (#94): at most so many of each, so wide in grid units as Dog's push draws them. */
const MOST_DOGS = 4;
const DOGS_THING = 0.95;
const NONE: readonly Sign[] = [];

export const heist = feature({
  name: 'heist',

  view: ({ materials: { library, light } }) => ({ castle: { plan, dressed } }) => {
    const object = new THREE.Group();
    object.name = 'Heist things';
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    const meshes = new Map(KINDS.map((kind) => {
      const mesh = new THREE.InstancedMesh(thingShape(kind), material, MOST);
      mesh.frustumCulled = false;
      mesh.count = 0;
      object.add(mesh);
      return [kind, mesh] as const;
    }));
    // The crown once it is off its stand, for as long as it is seen in somebody's paws or on their head.
    const crown = crownShape(library, CROWN);
    // Lit as it is on its stand, wherever it goes: gold with nothing to reflect is all but black.
    lightInRoom(crown, light, dressed.roomNumbers.get(plan.rooms.find(({ kind }) => kind === 'topRoom')!.id)!, 0.2);
    crown.visible = false;
    crown.traverse((one) => { one.frustumCulled = false; });
    object.add(crown);
    // The signs hang still, so they are placed once for each plan.
    const { face, steel } = signShield();
    const painted = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    const rim = new THREE.MeshLambertMaterial({ color: 0x8a8d92 });
    const shields = [new THREE.InstancedMesh(face, painted, MOST_SIGNS), new THREE.InstancedMesh(steel, rim, MOST_SIGNS)];
    for (const mesh of shields) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      object.add(mesh);
    }
    let hung: readonly Sign[] | undefined;
    const hang = (signs: readonly Sign[]) => {
      hung = signs;
      const turned = new THREE.Matrix4();
      const colour = new THREE.Color();
      signs.slice(0, MOST_SIGNS).forEach((sign, i) => {
        turned.makeRotationY(sign.turn).setPosition(sign.at.x, sign.at.y, sign.at.z);
        for (const mesh of shields) mesh.setMatrixAt(i, turned);
        shields[0].setColorAt(i, colour.set(SIGN_PAINTS[sign.colour]));
      });
      for (const mesh of shields) {
        mesh.count = Math.min(signs.length, MOST_SIGNS);
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    };
    // Dog's crates and sacks where they stand, the plates, and the grille the plate lifts.
    const dogs = [crateShape(DOGS_THING), sackShape(DOGS_THING), plateShape(DOGS_THING, false), plateShape(DOGS_THING, true)].map((shape) => {
      const mesh = new THREE.InstancedMesh(shape, material, MOST_DOGS);
      mesh.frustumCulled = false;
      mesh.count = 0;
      object.add(mesh);
      return mesh;
    });
    let grille: { of: DogsThings['grille']; group: THREE.Group } | undefined;
    const turned = new THREE.Matrix4();
    const layDogs = (things: DogsThings | undefined) => {
      for (const mesh of dogs) mesh.count = 0;
      const shown = things && !things.isHidden ? things : undefined;
      const put = (mesh: THREE.InstancedMesh, { x, y, z }: { x: number; y: number; z: number }) => {
        if (mesh.count < MOST_DOGS) mesh.setMatrixAt(mesh.count++, turned.makeRotationY(shown!.yaw).setPosition(x, y + 0.004, z));
      };
      if (shown) {
        for (const at of shown.crates) put(dogs[0], at);
        for (const at of shown.sacks) put(dogs[1], at);
        for (const { at, held } of shown.plates) put(dogs[held ? 3 : 2], at);
      }
      for (const mesh of dogs) mesh.instanceMatrix.needsUpdate = true;
      // The grille is the castle's own iron, made once for each heist's, and up once its plate is held.
      const want = shown?.grille;
      if (grille && grille.of?.at !== want?.at) {
        object.remove(grille.group);
        grille.group.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
        grille = undefined;
      }
      if (want && !grille) {
        const group = portcullis(library, want.way) ?? new THREE.Group();
        group.position.set(want.at.x, want.at.y, want.at.z);
        group.rotation.y = want.yaw;
        object.add(group);
        grille = { of: want, group };
      }
      if (grille && want) {
        grille.group.position.y = want.at.y + (want.isUp ? want.way.top : 0);
        // Nothing the castle has moves of itself, as with the crown.
        grille.group.updateMatrix();
        grille.group.updateMatrixWorld(true);
        grille.group.traverse((one) => { if (one !== grille!.group) { one.updateMatrix(); one.matrixWorld.multiplyMatrices(one.parent!.matrixWorld, one.matrix); } });
      }
    };
    const place = new THREE.Matrix4();
    const grown = new THREE.Vector3();
    return {
      object,
      move() {
        layDogs(dogsInPlay(dressed));
        for (const mesh of meshes.values()) mesh.count = 0;
        const play = heistInPlay(dressed);
        const signs = play?.signs ?? NONE;
        if (signs !== hung) hang(signs);
        crown.visible = false;
        for (const { kind, at, turn = 0, isTaken, carried } of play?.things ?? []) {
          if (kind === 'Crown' && carried) {
            crown.visible = true;
            crown.position.set(carried.x, carried.y, carried.z);
            crown.rotation.y = carried.turn;
            crown.scale.setScalar(carried.size);
            // Nothing the castle has moves of itself.
            crown.updateMatrix();
            crown.updateMatrixWorld(true);
            crown.traverse((one) => one.matrixWorld.multiplyMatrices(one.parent!.matrixWorld, one.matrix));
          }
          const mesh = kind === 'Crown' ? undefined : meshes.get(kind);
          if (!mesh || (isTaken && !carried) || mesh.count >= MOST) continue;
          // Taken, but still to be seen in the paws that take it.
          const { x, y, z, turn: turned = turn, size = 1 }: { x: number; y: number; z: number; turn?: number; size?: number } = carried ?? at;
          mesh.setMatrixAt(mesh.count++, place.makeRotationY(turned).scale(grown.setScalar(size)).setPosition(x, y, z));
        }
        for (const mesh of meshes.values()) mesh.instanceMatrix.needsUpdate = true;
        // The crown is the castle's own, on its stand: gone from it once the heist has taken it. This feature comes after
        // the prototypes' in the list, so this holds over their putting it back each picture.
        if (play?.things.some(({ kind, isTaken }) => kind === 'Crown' && isTaken) && playStage.crownOnStand) playStage.crownOnStand.visible = false;
      },
      dispose() {
        for (const mesh of meshes.values()) {
          mesh.geometry.dispose();
          mesh.dispose();
        }
        material.dispose();
        crown.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
        for (const mesh of [...shields, ...dogs]) {
          mesh.geometry.dispose();
          mesh.dispose();
        }
        grille?.group.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
        painted.dispose();
        rim.dispose();
      },
    };
  },
});
