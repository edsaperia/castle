// Draws what is on the castle's outside walls: one mesh for each material, with only the parts that are in view, and fewer
// leaves on those far off.
import * as THREE from 'three';
import type { Point } from '../grid/grid';
import { castleGeometry, type CastleMaterials } from './castleMaterials';
import { showsAt, type OnWalls } from './wallPlants';

export interface OnWallsView {
  readonly object: THREE.Object3D;
  /** Leaves out the parts of which nothing may be seen, until it is asked again. */
  hide(sees: (ball: THREE.Sphere) => boolean): void;
  /** Chooses what to draw for a camera, whose matrices are up to date. */
  showFor(camera: THREE.PerspectiveCamera): void;
  /** Draws all of it, for its shadows, until `showFor` chooses again. */
  showAll(): void;
  dispose(): void;
}

/** Nearer than this every cluster of ivy is drawn, and further off every other one. */
const FAR = 26;
/** A card is two triangles. */
const CARD = 6;

export function createOnWallsView({ meshes, parts }: OnWalls, materials: CastleMaterials, north: Point): OnWallsView {
  const object = new THREE.Group();
  object.name = 'On the walls';
  const shown = parts.filter((part) => showsAt(part, north)).map(({ kind, ball: [x, y, z, radius], parts: stretches }) => ({ isIvy: kind === 'ivy', ball: new THREE.Sphere(new THREE.Vector3(x, y, z), radius), stretches, isHidden: false }));
  const drawn = meshes.map((data) => {
    const geometry = castleGeometry(data);
    const index = new THREE.BufferAttribute(data.index.slice(), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, materials.get(data.material as Parameters<CastleMaterials['get']>[0]));
    const isStreaks = data.material === 'Rain streaks';
    mesh.name = data.material;
    mesh.castShadow = mesh.receiveShadow = !isStreaks;
    // Each part is looked at by itself.
    mesh.frustumCulled = false;
    object.add(mesh);
    return { mesh, index, all: data.index };
  });
  /** `every` is one in so many cards of each part that is shown, or 0 for none of them. */
  function draw(every: readonly number[]) {
    drawn.forEach(({ mesh, index, all }, k) => {
      const into = index.array as Uint32Array;
      let count = 0;
      shown.forEach(({ stretches, isIvy }, i) => {
        const part = every[i] ? stretches.find((one) => one.mesh === k) : undefined;
        if (!part) return;
        const step = CARD * (isIvy ? every[i] : 1);
        for (let j = part.from; j < part.to; j += step) for (let n = 0; n < CARD; n++) into[count++] = all[j + n];
      });
      mesh.visible = count > 0;
      mesh.geometry.setDrawRange(0, count);
      index.clearUpdateRanges();
      index.addUpdateRange(0, count);
      index.needsUpdate = true;
    });
  }
  const frustum = new THREE.Frustum();
  const matrix = new THREE.Matrix4();
  let last = '';
  function showAll() {
    draw(shown.map(() => 1));
    last = '';
  }
  // At first, for its shadows, which are drawn once.
  showAll();
  return {
    object,
    hide(sees) { for (const part of shown) part.isHidden = !sees(part.ball); },
    showFor(camera) {
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const every = shown.map(({ ball, isHidden }) => (isHidden || !frustum.intersectsSphere(ball) ? 0 : ball.distanceToPoint(camera.position) < FAR ? 1 : 2));
      const now = every.join('');
      if (now === last) return;
      last = now;
      draw(every);
    },
    showAll,
    dispose() { for (const { mesh } of drawn) mesh.geometry.dispose(); },
  };
}
