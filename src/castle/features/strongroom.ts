// Draws the strongroom's great door (`src/castle/strongroom.ts`), in place of the leaf that hangs at its doorway: shut, or
// swung back to where that one stands open, which is clear of all that is in the room.
import * as THREE from 'three';
import { STRONG_DOOR, strongroomLeaf } from '../../props/strongroomDoor';
import { lightInRoom } from '../castleLight';
import { feature } from '../feature';
import { hungAt, opensInward, takeDown, type Pose } from '../ownLeaves';
import { strongroomIn, strongroomInPlay } from '../strongroom';
import { placeByHand } from './machines';

export const strongroom = feature({
  name: 'strongroom',

  view: ({ materials: { light } }) => ({ castle: { dressed } }) => {
    const place = strongroomIn(dressed);
    if (!place) return {};
    const object = new THREE.Group();
    object.name = 'Strongroom door';
    const iron = new THREE.MeshStandardMaterial({ color: STRONG_DOOR.colour, roughness: 0.55, metalness: 0.45 });
    const brass = new THREE.MeshStandardMaterial({ color: STRONG_DOOR.brass, roughness: 0.4, metalness: 0.7 });
    const { door } = place;
    const leaves = hungAt(door).map(({ way, hand, shut, open }): { hinge: THREE.Group; shut: Pose; open: Pose } => {
      const hinge = new THREE.Group();
      hinge.position.y = door.at[2];
      const own = strongroomLeaf(way, hand);
      hinge.add(new THREE.Mesh(own.iron, iron), new THREE.Mesh(own.brass, brass));
      hinge.traverse((part) => { part.receiveShadow = true; });
      lightInRoom(hinge, light, dressed.roomNumbers.get(opensInward(door) ? place.before : place.room)!, 0.15);
      object.add(hinge);
      return { hinge, shut, open };
    });
    takeDown('strongroom', dressed, (door.leaves ?? []).map(({ piece }) => piece));
    let shown = -1;
    let isSeen = false;
    return {
      object,
      showFor({ rooms }) { isSeen = rooms.has(place.before) || rooms.has(place.room); object.visible = isSeen; },
      move() {
        const share = strongroomInPlay(dressed)?.share ?? 0;
        if (!isSeen || share === shown) return;
        shown = share;
        const k = share * share * (3 - 2 * share);
        for (const { hinge, shut, open } of leaves) {
          hinge.position.set(shut.x + (open.x - shut.x) * k, hinge.position.y, -(shut.y + (open.y - shut.y) * k));
          hinge.rotation.y = shut.turn + (open.turn - shut.turn) * k;
          placeByHand(hinge);
        }
      },
      dispose() {
        takeDown('strongroom', undefined);
        object.traverse((part) => { if (part instanceof THREE.Mesh) part.geometry.dispose(); });
        iron.dispose();
        brass.dispose();
      },
    };
  },
});
