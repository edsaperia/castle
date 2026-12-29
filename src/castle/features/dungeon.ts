// The dungeon's bars, its doors and its loose wall (docs/UNDERGROUND.md). The furniture in it is placed with the castle's
// other furniture, and `dungeon.ts` says where everything is.
import * as THREE from 'three';
import { distance } from '../../architecture/plan';
import { bundleShape, COLOURS_OF, CELL_DOOR, cellDoorShape, IRON, keyRingShape, roomDoor } from '../../props/dungeon';
import { metres } from '../../scale';
import { lightInRoom } from '../castleLight';
import type { RoomLamp } from '../daylight';
import { leavesOf } from '../doors';
import { placeDungeon, type DungeonPlaces } from '../dungeon';
import { feature } from '../feature';
import { gaolersHook } from '../gaolersHook';
import { HOOK_UP, OUT } from '../../minigames/paw/measures';
import { facing, placeAt } from '../../minigames/paw/place';
import { bentWire } from '../../minigames/paw/wire';
import { BELT_WIRE, beltHook, crookedWire, EDGE } from '../../props/crookedHook';
import type { Block, Furnishings } from '../furnish';
import { looseWall } from '../looseWall';
import { wayThrough } from '../measures';

declare module '../feature' {
  interface Made { dungeon: { places: DungeonPlaces; bars: Furnishings } | null }
}

/** The strap that the gaoler's hook hangs by, as his belt is. */
const LEATHER = 0x4a2f20;
/** What comes in to a cell through its bars from the gaoler's lamp. */
const THROUGH_BARS = { strength: 0.5, reach: 3.6 };
export const dungeon = feature({
  name: 'dungeon',

  make({ plan, storeys, made: { furnishings, doors } }) {
    const places = placeDungeon({ plan }, storeys, furnishings, plan.dungeon ? leavesOf(doors)(plan.dungeon.room) : []);
    if (!places) return null;
    const bars: Furnishings = { models: [], pieces: [] };
    plan.dungeon!.cells.forEach(({ edge }, i) => {
      const { at, out } = places.cells[i].door;
      const long = distance(...edge);
      const { width, top } = wayThrough(long < 1.5 ? 'grille' : 'greatGrille', long);
      let model = bars.models.findIndex((one) => one.width === width);
      if (model < 0) model = bars.models.push({ kind: places.isOwnRoom ? 'Room boards' : 'Cell bars', width, length: top, version: 0 }) - 1;
      // Beside the door they are solid. What is over it is over everybody's head.
      const beside = (width - CELL_DOOR.width) / 2;
      const [block, other] = [-1, 1].map((side): Block => ({ width: beside, from: -metres(0.03), to: metres(0.03), height: top, aside: (side * (CELL_DOOR.width + beside)) / 2 }));
      bars.pieces.push({ model, room: places.room, at, facing: Math.atan2(out[1], out[0]), block, more: [other] });
    });
    return { places, bars };
  },
  props: (own) => own?.bars ?? { models: [], pieces: [] },
  lights: (own) => own?.places.cells.map(({ room, door: { at: [x, y, z], out } }): RoomLamp => ({ room, light: [x - out[0] * 0.25, y - out[1] * 0.25, z + 0.8], ...THROUGH_BARS })) ?? [],

  view: ({ materials: { library, light } }) => ({ castle: { dressed, dungeon: play } }) => {
    const made = dressed.dungeon;
    if (!made || !play) return {};
    const { places } = made;
    const object = new THREE.Group();
    object.name = 'Dungeon';
    const iron = new THREE.MeshStandardMaterial({ color: IRON, roughness: 0.8 });
    const shape = places.isOwnRoom ? undefined : cellDoorShape();
    /** The door in the bars, or that of a room of boards. */
    const leafOf = (): THREE.Mesh[] => (shape ? [new THREE.Mesh(shape, iron)]
      : (roomDoor(library).children as THREE.Mesh[]).map((part) => new THREE.Mesh(part.geometry, (part.material as THREE.Material).clone())));
    const shown: { object: THREE.Object3D; rooms: readonly string[] }[] = [];
    /** The castle's objects stay where they were built, so what does move is put in its place by hand. */
    const turned = (leaf: readonly THREE.Mesh[], turn: number) => {
      for (const part of leaf) {
        part.matrix.makeRotationY(turn);
        part.matrixWorld.multiplyMatrices(part.parent!.matrixWorld, part.matrix);
      }
    };
    const doors = places.cells.map(({ room, door: { at: [x, y, z], out } }, i) => {
      const hinge = new THREE.Group();
      const leaf = leafOf();
      for (const part of leaf) part.receiveShadow = true;
      hinge.add(...leaf);
      // Its lock faces the gaoler, who has its hinges on their left.
      const turn = Math.atan2(out[1], out[0]) + Math.PI / 2;
      const along = [Math.cos(turn), Math.sin(turn)];
      hinge.position.set(x - (along[0] * CELL_DOOR.width) / 2, z, -(y - (along[1] * CELL_DOOR.width) / 2));
      hinge.rotation.y = turn;
      lightInRoom(hinge, light, dressed.roomNumbers.get(places.room)!, 0.1);
      object.add(hinge);
      shown.push({ object: hinge, rooms: [places.room, room] });
      return { leaf, state: play.cells[i].door, share: 0 };
    });
    const { keys } = play;
    const ring = new THREE.Mesh(keyRingShape(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    ring.receiveShadow = true;
    ring.position.set(keys.x, keys.y, keys.z);
    ring.rotation.y = keys.yaw + Math.PI;
    lightInRoom(ring, light, dressed.roomNumbers.get(places.room)!, 0.1);
    object.add(ring);
    // Where they hang on the gaoler's belt: the bent hook, which stays when they are gone.
    const hook = gaolersHook(dressed.plan, places);
    const hanger = hook && new THREE.Group();
    if (hook && hanger) {
      const brass = new THREE.MeshStandardMaterial({ color: 0xa8864e, roughness: 0.45, metalness: 0.6 });
      const { points } = bentWire(hook.round, hook.seed);
      const { x, y, z } = placeAt(hook, OUT.hook, 0, HOOK_UP);
      hanger.position.set(x, y, z);
      hanger.rotation.y = facing(hook);
      const { strap, plates } = beltHook(points[0]);
      hanger.add(new THREE.Mesh(crookedWire(points, BELT_WIRE), brass), new THREE.Mesh(plates, brass), new THREE.Mesh(strap, new THREE.MeshStandardMaterial({ color: LEATHER, roughness: 0.9 })),
        new THREE.Mesh(crookedWire(points, BELT_WIRE + EDGE * 2), new THREE.MeshStandardMaterial({ color: 0x1c130c, roughness: 1, side: THREE.BackSide })));
      lightInRoom(hanger, light, dressed.roomNumbers.get(places.room)!, 0.1);
      object.add(hanger);
    }
    // The things of whoever is to be sprung from here, in their own colour, on the gaoler's table.
    const { frees } = dressed.storeys.plan.recipe;
    const bundle = frees && places.hasTable ? new THREE.Mesh(bundleShape(COLOURS_OF[frees]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true })) : undefined;
    if (bundle) {
      bundle.receiveShadow = true;
      bundle.position.set(play.table.x, play.table.y, play.table.z);
      bundle.rotation.y = play.gaoler.yaw + 0.5;
      lightInRoom(bundle, light, dressed.roomNumbers.get(places.room)!, 0.1);
      object.add(bundle);
    }
    let inSight: ReadonlySet<string> = new Set();
    const showKeys = () => {
      ring.visible = !keys.isTaken && !keys.isInPlay && inSight.has(places.room);
      if (hanger) hanger.visible = !keys.isInPlay && inSight.has(places.room);
      if (bundle) bundle.visible = !play.things.isGone && inSight.has(places.room);
    };
    const loose = play.cells.find(({ breach }) => breach)?.breach;
    const wall = places.breach && loose && looseWall(places.breach.way, library.get('Carved stone').map!, library.span('Carved stone'));
    let fallen = 0;
    if (wall) {
      const { at: [x, y, z], out } = places.breach!.way;
      const own = places.cells.find(({ hasBreach }) => hasBreach)!.room;
      wall.mesh.position.set(x, z, -y);
      wall.mesh.rotation.y = Math.atan2(out[1], out[0]) + Math.PI / 2;
      lightInRoom(wall.mesh, light, dressed.roomNumbers.get(own)!, 0.1);
      object.add(wall.mesh);
      shown.push({ object: wall.mesh, rooms: [places.breach!.room, own] });
    }
    return {
      object,
      showFor({ rooms }) {
        inSight = rooms;
        for (const one of shown) one.object.visible = one.rooms.some((room) => rooms.has(room));
        showKeys();
      },
      move() {
        showKeys();
        for (const door of doors) if (door.share !== door.state.share) turned(door.leaf, -CELL_DOOR.swing * (door.share = door.state.share));
        if (wall && loose && fallen !== loose.share) wall.fall(fallen = loose.share);
      },
      dispose() {
        shape?.dispose();
        iron.dispose();
        object.traverse((one) => { if (one instanceof THREE.Mesh) { one.geometry.dispose(); (one.material as THREE.Material).dispose(); } });
      },
    };
  },
});
