// The dungeon's bars, its doors and its loose wall (docs/UNDERGROUND.md). The furniture in it is placed with the castle's
// other furniture, and `dungeon.ts` says where everything is.
import * as THREE from 'three';
import { distance } from '../../architecture/plan';
import { bundleShape, COLOURS_OF, CELL_DOOR, cellDoorShape, IRON, keyRingShape } from '../../props/dungeon';
import { metres } from '../../scale';
import { lightInRoom } from '../castleLight';
import type { RoomLamp } from '../daylight';
import { leavesOf } from '../doors';
import { placeDungeon, type DungeonPlaces } from '../dungeon';
import { feature } from '../feature';
import type { Block, Furnishings } from '../furnish';
import type { ShutWay } from '../dungeon';
import { HALF_WALL, wayThrough } from '../measures';

declare module '../feature' {
  interface Made { dungeon: { places: DungeonPlaces; bars: Furnishings } | null }
}

/** What comes in to a cell through its bars from the gaoler's lamp. */
const THROUGH_BARS = { strength: 0.5, reach: 3.6 };
/** A door swings this far open, out of its cell. */
/** The loose stones of the wall: so many in a row, each about so high, and within the wall's own thickness. */
const STONES = { across: 3, high: metres(0.3), thick: HALF_WALL * 1.8, joint: metres(0.012), rough: metres(0.025), letIn: metres(0.04) };
const PALE = [0xa39a8a, 0x8f8778, 0xb3a994, 0x9b9484];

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
      if (model < 0) model = bars.models.push({ kind: 'Cell bars', width, length: top, version: 0 }) - 1;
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
    const shape = cellDoorShape();
    const iron = new THREE.MeshStandardMaterial({ color: IRON, roughness: 0.8 });
    const shown: { object: THREE.Object3D; rooms: readonly string[] }[] = [];
    /** The castle's objects stay where they were built, so what does move is put in its place by hand. */
    const turned = (leaf: THREE.Mesh, turn: number) => {
      leaf.matrix.makeRotationY(turn);
      leaf.matrixWorld.multiplyMatrices(leaf.parent!.matrixWorld, leaf.matrix);
    };
    const doors = places.cells.map(({ room, door: { at: [x, y, z], out } }, i) => {
      const hinge = new THREE.Group();
      const leaf = new THREE.Mesh(shape, iron);
      leaf.receiveShadow = true;
      hinge.add(leaf);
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
      ring.visible = !keys.isTaken && inSight.has(places.room);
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
        shape.dispose();
        object.traverse((one) => { if (one instanceof THREE.Mesh) { one.geometry.dispose(); (one.material as THREE.Material).dispose(); } });
      },
    };
  },
});

/** A number from 0 to 1 for each of the loose stones' choices: the same in every castle. */
const roll = (k: number): number => (((Math.sin(k * 91.7) * 43758.5) % 1) + 1) % 1;

/** Rough blocks that fill a way, and tumble out of it to both sides. All are one shape, which is worked out again as they fall. */
function looseWall({ half, high }: ShutWay, picture: THREE.Texture, span: number): { mesh: THREE.Mesh; fall(share: number): void } {
  const rows = Math.round(high / STONES.high);
  const [edge, tall] = [half + STONES.letIn, high / rows];
  const wide = (edge * 2) / STONES.across;
  const block = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const corners = block.getAttribute('position');
  const stones = Array.from({ length: rows }, (_, row) => Array.from({ length: STONES.across + (row % 2) }, (_, k) => {
    const from = -edge + (k - (row % 2) / 2) * wide;
    return { row, left: Math.max(-edge, from), right: Math.min(edge, from + wide) };
  })).flat().map(({ row, left, right }, n) => ({
    size: [right - left - STONES.joint, tall - STONES.joint, STONES.thick * (0.8 + 0.2 * roll(n))] as const,
    from: new THREE.Vector3((left + right) / 2, (row + 0.5) * tall, 0),
    // To either side, and beside the way, for one to walk through it.
    to: new THREE.Vector3((n % 2 ? 1 : -1) * (half * 0.95 + roll(n + 3) * 0.22), tall * 0.35, (n % 3 ? -1 : 1) * (HALF_WALL + 0.12 + 0.3 * roll(n + 5))),
    turn: new THREE.Euler(roll(n + 11) - 0.5, roll(n + 13) * 3, roll(n + 17) - 0.5),
    // The highest go first.
    delay: ((rows - 1 - row) / rows) * 0.45,
  }));
  const shape = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(stones.length * corners.count * 3), 3);
  shape.setAttribute('position', positions);
  shape.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(stones.flatMap((_, n) => { const { r, g, b } = new THREE.Color(PALE[n % PALE.length]); return Array.from({ length: corners.count }, () => [r, g, b]).flat(); })), 3));
  // Each stone shows its own piece of the castle's smooth stone, face by face.
  const ways = block.getAttribute('normal');
  shape.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(stones.flatMap(({ size }, n) => Array.from({ length: corners.count }, (_, i) => {
    const at = [corners.getX(i) * size[0], corners.getY(i) * size[1], corners.getZ(i) * size[2]];
    const [u, v] = Math.abs(ways.getX(i)) > 0.5 ? [at[2], at[1]] : Math.abs(ways.getY(i)) > 0.5 ? [at[0], at[2]] : [at[0], at[1]];
    return [u / span + roll(n + 21), v / span + roll(n + 23)];
  }).flat())), 2));
  const place = new THREE.Vector3();
  const lie = new THREE.Matrix4();
  const fall = (share: number) => {
    stones.forEach(({ size, from, to, turn, delay }, n) => {
      const own = Math.min(1, Math.max(0, (share - delay) / 0.55));
      lie.makeRotationFromEuler(new THREE.Euler(turn.x * own, turn.y * own, turn.z * own));
      lie.setPosition(from.x + (to.x - from.x) * own, from.y + (to.y - from.y) * own * own, from.z + (to.z - from.z) * own);
      for (let i = 0; i < corners.count; i++) {
        // Each corner of a block is a little in from where it would be, the same for the faces that meet there.
        const corner = [corners.getX(i), corners.getY(i), corners.getZ(i)];
        const which = n * 8 + corner.reduce((sum, v, k) => sum + (v > 0 ? 1 << k : 0), 0);
        place.fromArray(corner.map((v, k) => v * size[k] - Math.sign(v) * STONES.rough * roll(which * 3 + k))).applyMatrix4(lie);
        positions.setXYZ(n * corners.count + i, place.x, place.y, place.z);
      }
    });
    positions.needsUpdate = true;
    shape.computeVertexNormals();
    shape.computeBoundingSphere();
  };
  fall(0);
  block.dispose();
  const mesh = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ map: picture, vertexColors: true, roughness: 0.95 }));
  mesh.receiveShadow = true;
  return { mesh, fall };
}
