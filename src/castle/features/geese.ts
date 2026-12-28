// The geese of the house, out on the lake in a line until breakfast (src/castle/geese.ts, docs/HEIST.md, *Who is at home*):
// put on the water with the land, and drawn all together in a few draws, on the water and on their way home.
import * as THREE from 'three';
import { gooseWake, gooseWing, SHOULDER, whiteGoose } from '../../props/goose';
import { feature } from '../feature';
import { createFlock, GEESE, geeseInPlay, geeseOut, setGeeseInPlay, type GeeseOut } from '../geese';

declare module '../feature' {
  interface MadeOnLand { geese: GeeseOut | null }
}

/** How far a wing beats up and down, in radians, and how long a wake is beside its goose, at rest and at full speed. */
const BEATS = 0.75;
const WAKE = { least: 1.6, most: 5 };
/** This far over the lake, for the two never to show through each other. */
const ON_WATER = 0.03;

export const geese = feature({
  name: 'geese',

  land: {
    make({ plan, storeys, ground }) {
      if (plan.recipe.household !== 'on the lake') return null;
      const reach = Math.max(...plan.rooms.flatMap(({ cells }) => cells.map((id) => Math.hypot(...storeys.cells.get(id)!.centre))));
      return geeseOut(plan, ground, reach);
    },
  },

  view: () => ({ castle: { dressed, onLand: { geese: out } } }) => {
    if (!out) return {};
    setGeeseInPlay(dressed, createFlock(out, dressed.plan.seed));
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const water = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
    const count = GEESE.tall.length;
    const object = new THREE.Group();
    object.name = 'Geese';
    const many = (shape: THREE.BufferGeometry, each: number, of: THREE.Material = material) => {
      const mesh = new THREE.InstancedMesh(shape, of, each);
      // They are all over the sky before they are home: no one ball is round them.
      mesh.frustumCulled = false;
      mesh.count = 0;
      object.add(mesh);
      return mesh;
    };
    const [swimming, flying, wings, wakes] = [many(whiteGoose(false), count), many(whiteGoose(true), count), many(gooseWing(), count * 2), many(gooseWake(), count, water)];
    wakes.renderOrder = 2;
    const [place, wing, wake, one] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Object3D()];
    let isSeen = true;
    return {
      outside: object,
      showFor({ outside }) { isSeen = outside; },
      move() {
        const flock = geeseInPlay(dressed);
        if (!isSeen || !flock) return;
        const placed = new Map<THREE.InstancedMesh, number>([swimming, flying, wings, wakes].map((mesh) => [mesh, 0]));
        const put = (mesh: THREE.InstancedMesh, matrix: THREE.Matrix4) => { mesh.setMatrixAt(placed.get(mesh)!, matrix); placed.set(mesh, placed.get(mesh)! + 1); };
        for (const { x, y, z, yaw, tall, spread, beat, wake: speed } of flock.geese) {
          one.position.set(x, y, z);
          one.rotation.set(0, yaw, 0);
          one.scale.setScalar(tall);
          one.updateMatrix();
          place.copy(one.matrix);
          put(spread > 0.5 && speed === undefined ? flying : swimming, place);
          if (spread > 0.01) for (const side of [1, -1]) {
            one.position.set(side * SHOULDER.aside, SHOULDER.up, 0);
            one.rotation.set(0, 0, side * (0.15 + BEATS * Math.sin(beat)));
            one.scale.set(side * spread, 1, 1);
            one.updateMatrix();
            put(wings, wing.multiplyMatrices(place, one.matrix));
          }
          if (speed !== undefined) {
            one.position.set(x, y + ON_WATER, z);
            one.rotation.set(0, yaw, 0);
            const long = tall * (WAKE.least + (WAKE.most - WAKE.least) * speed);
            one.scale.set(tall, 1, long);
            one.updateMatrix();
            put(wakes, wake.copy(one.matrix));
          }
        }
        for (const [mesh, own] of placed) [mesh.count, mesh.instanceMatrix.needsUpdate] = [own, true];
      },
      dispose() {
        setGeeseInPlay(dressed, undefined);
        for (const mesh of [swimming, flying, wings, wakes]) { mesh.geometry.dispose(); mesh.dispose(); }
        for (const own of [material, water]) own.dispose();
      },
    };
  },
});
