// Draws what is planted in the grounds: one mesh for each material, with only the plots that are in view, and fewer flowers
// the further off they are.
import * as THREE from 'three';
import { castleGeometry, type CastleMaterials } from './castleMaterials';
import type { Planting } from './planting';

export interface PlantingView {
  readonly object: THREE.Object3D;
  /** Leaves out the plots of which nothing may be seen, until it is asked again. */
  hide(sees: (ball: THREE.Sphere) => boolean): void;
  /** Chooses what to draw for a camera, whose matrices are up to date. */
  showFor(camera: THREE.PerspectiveCamera): void;
  /** Draws all of it, for its shadows, until `showFor` chooses again. */
  showAll(): void;
  dispose(): void;
}

/** Nearer than the first, every flower is drawn; then every other card, up to the second; then one in four. */
const FLOWERS = [8, 18];
/** A card is two triangles. */
const CARD = 6;

export function createPlantingView({ meshes, plots }: Planting, materials: CastleMaterials): PlantingView {
  const object = new THREE.Group();
  object.name = 'Planting';
  const drawn = meshes.map((data) => {
    const geometry = castleGeometry(data);
    const all = data.index;
    geometry.setIndex(new THREE.BufferAttribute(all.slice(), 1).setUsage(THREE.DynamicDrawUsage));
    const mesh = new THREE.Mesh(geometry, materials.get(data.material as Parameters<CastleMaterials['get']>[0]));
    mesh.name = data.material;
    mesh.castShadow = data.material !== 'Water';
    mesh.receiveShadow = true;
    // Each plot is looked at by itself.
    mesh.frustumCulled = false;
    // Hedges hide much of what is behind them, which then need not be painted; water is seen through.
    mesh.renderOrder = data.material === 'Water' ? 1 : data.material === 'Box hedge' ? -1 : 0;
    object.add(mesh);
    return { material: data.material, mesh, all, index: geometry.index! };
  });
  const seen = plots.map(({ ball: [x, y, z, radius], parts }) => ({ ball: new THREE.Sphere(new THREE.Vector3(x, y, z), radius), parts, isHidden: false }));
  const frustum = new THREE.Frustum();
  const matrix = new THREE.Matrix4();
  /** How each plot was last drawn: 0 for not at all, or one card in so many. */
  let last = '';

  return {
    object,
    hide(sees) { for (const plot of seen) plot.isHidden = !sees(plot.ball); },
    showFor(camera) {
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const every = seen.map(({ ball, isHidden }) => {
        if (isHidden || !frustum.intersectsSphere(ball)) return 0;
        const away = ball.distanceToPoint(camera.position);
        return away < FLOWERS[0] ? 1 : away < FLOWERS[1] ? 2 : 4;
      });
      const now = every.join('');
      if (now === last) return;
      last = now;
      for (const { material, mesh, all, index } of drawn) {
        const into = index.array as Uint32Array;
        const isFlowers = material === 'Flowers';
        let count = 0;
        seen.forEach(({ parts }, i) => {
          const part = every[i] ? parts.find((one) => one.material === material) : undefined;
          if (!part) return;
          if (!isFlowers || every[i] === 1) {
            into.set(all.subarray(part.from, part.to), count);
            count += part.to - part.from;
          } else {
            for (let k = part.from; k < part.to; k += CARD * every[i]) {
              into.set(all.subarray(k, k + CARD), count);
              count += CARD;
            }
          }
        });
        mesh.visible = count > 0;
        mesh.geometry.setDrawRange(0, count);
        index.clearUpdateRanges();
        index.addUpdateRange(0, count);
        index.needsUpdate = true;
      }
    },
    showAll() {
      for (const { mesh, all, index } of drawn) {
        (index.array as Uint32Array).set(all);
        mesh.visible = true;
        mesh.geometry.setDrawRange(0, all.length);
        index.clearUpdateRanges();
        index.needsUpdate = true;
      }
      last = '';
    },
    dispose() {
      for (const { mesh } of drawn) mesh.geometry.dispose();
    },
  };
}
