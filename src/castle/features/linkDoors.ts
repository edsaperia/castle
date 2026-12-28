// The doors that a heist's links keep shut (src/heist/links.ts): a planked door in the doorway, with a bar across it on
// the side it is opened from, until one of the crew comes up to it there. Then the bar is lifted off and the door swings
// open, out of the way, and stays open. Its solid part is the castle's level (linkWays.ts); this only draws it.
import * as THREE from 'three';
import { archedWay, DOOR, fitLeaves, fitMouseDoor } from '../../doorFitting';
import { heistInPlay, type DoorInPlay } from '../../heist/live';
import { doorLeaf, mouseFlap } from '../../props/doors';
import { metres } from '../../scale';
import { lightInRoom } from '../castleLight';
import { feature } from '../feature';

/** A door swings this far open, into the side it was opened from; the bar is lifted so high and falls away. */
const SWING = (95 * Math.PI) / 180;
/** And a mouse door so far. */
const FLAP = (100 * Math.PI) / 180;
const BAR = { high: metres(0.16), deep: metres(0.12), lift: metres(0.5), at: 0.42, colour: 0xc89a62 };

export const linkDoors = feature({
  name: 'linkDoors',

  view: ({ materials: { library, light } }) => ({ castle: { dressed } }) => {
    const object = new THREE.Group();
    object.name = 'Link doors';
    // The bar is pale new oak, to be seen at once against the dark door; it rests on two iron brackets.
    const timber = new THREE.MeshStandardMaterial({ map: library.get('Rough timber').map, color: BAR.colour, roughness: 0.85 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x2e2a26, roughness: 0.6, metalness: 0.4 });
    let made: { doors: readonly DoorInPlay[]; parts: { one: DoorInPlay; hinge: THREE.Group; bar: THREE.Mesh; brackets: THREE.Group; flap?: THREE.Group; rooms: readonly string[]; share: number }[] } | undefined;
    let inSight: ReadonlySet<string> = new Set();

    /** Builds the doors anew whenever the heist in play has other doors: a new plan, or none. */
    function build(doors: readonly DoorInPlay[]) {
      clear();
      made = { doors, parts: [] };
      for (const one of doors) {
        const { at: [x, y, z], out, half, high, room, other } = one.door;
        const way = archedWay({ width: half * 2, height: high });
        const leaf = doorLeaf(library, way, { leaves: 1, ...(one.door.isMouses && { mouseDoor: 'open' as const }) });
        if (!leaf) continue;
        // Hinged at one side of the way; its front faces into the barred side.
        const turn = Math.atan2(out[1], out[0]) + Math.PI / 2;
        const along = [Math.cos(turn), Math.sin(turn)];
        const hinge = new THREE.Group();
        hinge.position.set(x - along[0] * half, z, -(y - along[1] * half));
        hinge.rotation.y = turn;
        hinge.add(leaf);
        // Mouse's own, in the hole at its foot.
        const hole = one.door.isMouses ? fitMouseDoor(fitLeaves(way, 1)!) : undefined;
        const flap = hole && mouseFlap(library);
        if (hole && flap) {
          flap.position.set(DOOR.gap + hole.from, DOOR.gap + hole.step, 0);
          leaf.add(flap);
        }
        // The bar across it, on the barred side, in the drawing's coordinates.
        const bar = new THREE.Mesh(new THREE.BoxGeometry(half * 2.2, BAR.high, BAR.deep), timber);
        const front = BAR.deep / 2 + metres(0.08);
        bar.position.set(x + out[0] * front, z + high * BAR.at, -(y + out[1] * front));
        bar.rotation.y = turn;
        // The brackets stay on the wall either side when the bar is lifted off.
        const brackets = new THREE.Group();
        for (const side of [-1, 1]) {
          const bracket = new THREE.Mesh(new THREE.BoxGeometry(metres(0.05), BAR.high * 1.6, BAR.deep * 1.5), iron);
          bracket.position.set(side * half * 1.02, -BAR.high * 0.3, 0);
          brackets.add(bracket);
        }
        brackets.position.copy(bar.position);
        brackets.rotation.y = turn;
        const number = dressed.roomNumbers.get(room);
        if (number !== undefined) {
          lightInRoom(hinge, light, number, 0.1);
          lightInRoom(bar, light, number, 0.1);
          lightInRoom(brackets, light, number, 0.1);
        }
        // These move, as the castle's own objects do not.
        for (const moving of [hinge, leaf, bar, ...(flap ? [flap] : [])]) moving.matrixAutoUpdate = true;
        object.add(hinge, bar, brackets);
        made.parts.push({ one, hinge, bar, brackets, flap, rooms: [room, other], share: -1 });
      }
      show();
    }

    function show() {
      for (const part of made?.parts ?? []) {
        const isSeen = part.rooms.some((room) => inSight.has(room));
        part.hinge.visible = part.brackets.visible = isSeen;
        part.bar.visible = isSeen && part.one.share < 1 / 3;
      }
    }

    function clear() {
      for (const part of made?.parts ?? []) {
        object.remove(part.hinge, part.bar, part.brackets);
        for (const own of [part.hinge, part.brackets]) own.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
        part.bar.geometry.dispose();
      }
      made = undefined;
    }

    return {
      object,
      showFor({ rooms }) {
        inSight = rooms;
        show();
      },
      move() {
        const doors = heistInPlay(dressed)?.doors ?? [];
        if (doors !== made?.doors) build(doors);
        for (const part of made?.parts ?? []) {
          if (part.flap) {
            // Pushed away from the side she comes from.
            const turned = -(part.one.flap ?? 0) * FLAP;
            if (part.flap.rotation.y !== turned) { part.flap.rotation.y = turned; part.hinge.updateMatrixWorld(true); }
          }
          if (part.share === part.one.share) continue;
          part.share = part.one.share;
          // The bar goes up first, then the door swings, out of the way into the side it was opened from.
          const lift = Math.min(1, part.share * 3);
          const swing = Math.max(0, (part.share - 1 / 3) * 1.5);
          part.bar.position.y = part.one.door.at[2] + part.one.door.high * BAR.at + lift * BAR.lift;
          part.bar.visible = lift < 1 && part.rooms.some((room) => inSight.has(room));
          part.hinge.children[0].rotation.y = -SWING * Math.min(1, swing);
          part.hinge.updateMatrixWorld(true);
          part.bar.updateMatrixWorld(true);
        }
      },
      dispose() {
        clear();
        timber.dispose();
        iron.dispose();
      },
    };
  },
});
