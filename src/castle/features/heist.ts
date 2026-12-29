// The things a heist's plan asks the player to pick up (src/heist/), drawn where the plan says they are while a heist is
// on, with their glow (lootGlow.ts), and gone once taken; and the shields that are its signs, by the ways out where the words need them (signs.ts). The great prize is the castle's own, on its stand, and is hidden there once taken.
import * as THREE from 'three';
import type { ChestAt } from '../../heist/chestBy';
import { heistInPlay } from '../../heist/live';
import { prizeOf } from '../../heist/loot';
import { SIGN_PAINTS } from '../../heist/signColours';
import type { Sign } from '../../heist/signs';
import { isGreatPrize, type ThingKind } from '../../play/carry';
import { playStage } from '../../play/stage';
import { openChest } from '../../props/cart';
import { crown as crownShape } from '../../props/crown';
import { thingShape } from '../../props/playThings';
import { signShield } from '../../props/signShield';
import { metres } from '../../scale';
import { lightInRoom } from '../castleLight';
import { AFTER_GLOW, createLootGlow, lootMaterial } from '../lootGlow';
import { isRoom } from '../storeys';
import { CROWN } from '../crown';
import { isCrownPlayed } from '../crownHook';
import { feature } from '../feature';

const MOST = 8;
const MOST_SIGNS = 256;
/** How much of its own colour a sign gives, where no light falls on it. */
const SHINES = 0.55;
const NONE: readonly Sign[] = [];

export const heist = feature({
  name: 'heist',

  view: ({ materials: { library, light } }) => ({ castle: { plan, dressed } }) => {
    const object = new THREE.Group();
    object.name = 'Heist things';
    // Drawn after their glow, so that nothing of it is over them.
    const material = lootMaterial();
    // Each kind is made as it is first to be seen: a castle has only its own.
    const meshes = new Map<ThingKind, THREE.InstancedMesh>();
    const meshOf = (kind: Exclude<ThingKind, 'Crown'>) => {
      const known = meshes.get(kind);
      if (known) return known;
      const mesh = new THREE.InstancedMesh(thingShape(kind), material, MOST);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.renderOrder = AFTER_GLOW;
      object.add(mesh);
      meshes.set(kind, mesh);
      return mesh;
    };
    // The crown once it is off its stand, for as long as it is seen in somebody's paws or on their head.
    const crown = prizeOf(plan) === 'Crown' ? crownShape(library, CROWN) : new THREE.Group();
    // Lit as it is on its stand, wherever it goes: gold with nothing to reflect is all but black.
    lightInRoom(crown, light, dressed.roomNumbers.get(plan.rooms.find(({ kind }) => kind === 'topRoom')!.id)!, 0.2);
    crown.visible = false;
    crown.traverse((one) => { one.frustumCulled = false; one.renderOrder = AFTER_GLOW; });
    object.add(crown);
    // The signs hang still, so they are placed once for each plan.
    const { face, steel } = signShield();
    const painted = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    // Its paint shines a little of itself, so that its colour is read from across a dark room.
    painted.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * ${SHINES.toFixed(2)};`); };
    // And so does its steel, by which a black one is seen at all.
    const rim = new THREE.MeshLambertMaterial({ color: 0xa4a8ae, emissive: 0xa4a8ae, emissiveIntensity: 0.35 });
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
      const size = new THREE.Vector3();
      signs.slice(0, MOST_SIGNS).forEach((sign, i) => {
        turned.makeRotationY(sign.turn).scale(size.setScalar(sign.share ?? 1)).setPosition(sign.at.x, sign.at.y, sign.at.z);
        for (const mesh of shields) mesh.setMatrixAt(i, turned);
        shields[0].setColorAt(i, colour.set(SIGN_PAINTS[sign.colour]));
      });
      for (const mesh of shields) {
        mesh.count = Math.min(signs.length, MOST_SIGNS);
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    };
    const glow = createLootGlow();
    object.add(glow.object);
    // The chest that the mouse came in, made as there first is one.
    const timber = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    let chest: THREE.InstancedMesh | undefined;
    let stands: ChestAt | undefined;
    const putChest = (at: ChestAt | undefined) => {
      stands = at;
      if (chest) chest.count = at ? 1 : 0;
      if (!at) return;
      if (!chest) {
        chest = new THREE.InstancedMesh(openChest(), timber, 1);
        chest.name = 'Chest';
        chest.frustumCulled = false;
        object.add(chest);
      }
      chest.setMatrixAt(0, new THREE.Matrix4().makeRotationY(at.turn).scale(new THREE.Vector3().setScalar(metres(1))).setPosition(at.x, at.y, at.z));
      chest.instanceMatrix.needsUpdate = true;
    };
    let rooms: ReadonlySet<string> | undefined;
    /** Not through a wall, nor for a room that is not drawn. */
    const roomAt = new WeakMap<object, string>();
    const isSeen = (at: { x: number; y: number; z: number }) => {
      if (!rooms) return true;
      if (!roomAt.has(at)) { const here = dressed.storeys.under(at.x, at.y, at.z); roomAt.set(at, isRoom(here) ? here.id : ''); }
      return roomAt.get(at) === '' || rooms.has(roomAt.get(at)!);
    };
    const place = new THREE.Matrix4();
    const grown = new THREE.Vector3();
    const leans = new THREE.Euler();
    // What the great prize lets be heard on its way out, as a ring that spreads over the floor (src/heist/jingle.ts).
    const spread = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    [spread.visible, spread.frustumCulled] = [false, false];
    object.add(spread);
    return {
      object,
      showFor(seen) { rooms = seen.rooms; },
      move(seconds) {
        for (const mesh of meshes.values()) mesh.count = 0;
        const play = heistInPlay(dressed);
        // The crown's would be all there is to see while it is lifted off its hook.
        // It goes with the thing into the paws that lift it, and out as they put it away.
        glow.show((play?.things ?? []).filter(({ kind }) => !isGreatPrize(kind) || !isCrownPlayed(dressed)).map(({ kind, at, isTaken, carried }) => ({ kind, at, isHung: kind === 'Crown' && dressed.crown[3] === 'hung' && !carried, isTaken: isTaken && !(carried && carried.size > 0.95), held: carried && Math.hypot(carried.x - at.x, carried.y - at.y, carried.z - at.z) > 0.02 ? carried : undefined })), isSeen, seconds);
        const spreads = play?.things.find(({ carried }) => carried?.spreads)?.carried?.spreads;
        spread.visible = spreads !== undefined;
        if (spreads) {
          spread.position.set(spreads.x, spreads.y + 0.02, spreads.z);
          spread.scale.setScalar(Math.max(0.05, spreads.reach * (1 - (1 - spreads.share) ** 2)));
          spread.material.opacity = 0.75 * (1 - spreads.share);
          // Nothing the castle has moves of itself.
          spread.updateMatrix();
          spread.matrixWorld.multiplyMatrices(object.matrixWorld, spread.matrix);
        }
        const signs = play?.signs ?? NONE;
        if (signs !== hung) hang(signs);
        if (play?.chest !== stands) putChest(play?.chest);
        if (chest) chest.visible = stands !== undefined && isSeen(stands);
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
          // Until somebody has it in their paws, the great prize is the castle's own.
          if (kind === 'Crown' || (isTaken || isGreatPrize(kind)) && !carried) continue;
          const mesh = meshOf(kind);
          if (mesh.count >= MOST) continue;
          // Taken, but still to be seen in the paws that take it.
          const { x, y, z, turn: turned = turn, size = 1, tips = 0 }: { x: number; y: number; z: number; turn?: number; size?: number; tips?: number } = carried ?? at;
          mesh.setMatrixAt(mesh.count++, (tips ? place.makeRotationFromEuler(leans.set(0, turned, tips, 'YXZ')) : place.makeRotationY(turned)).scale(grown.setScalar(size)).setPosition(x, y, z));
        }
        for (const mesh of meshes.values()) mesh.instanceMatrix.needsUpdate = true;
        // The great prize is the castle's own, on its stand: gone from it once the heist has taken it. This feature comes after
        // the prototypes' in the list, so this holds over their putting it back each picture.
        if (play?.things.some(({ kind, isTaken }) => isGreatPrize(kind) && isTaken) && playStage.prizeOnStand) {
          playStage.prizeOnStand.visible = false;
          // The bell's hook goes with it: its wire was across the face of whoever has just had it, as they are seen to.
          const hook = dressed.crown[3] === 'from a bar' && (playStage.prizeOnStand as THREE.Object3D).parent;
          if (hook) hook.visible = false;
        }
      },
      dispose() {
        spread.geometry.dispose();
        spread.material.dispose();
        for (const mesh of meshes.values()) {
          mesh.geometry.dispose();
          mesh.dispose();
        }
        material.dispose();
        crown.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
        for (const mesh of shields) {
          mesh.geometry.dispose();
          mesh.dispose();
        }
        chest?.geometry.dispose();
        chest?.dispose();
        timber.dispose();
        glow.dispose();
        painted.dispose();
        rim.dispose();
      },
    };
  },
});
