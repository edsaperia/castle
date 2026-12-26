// Draws what is planted in the grounds: one mesh for each material, with only the plots that are near enough to matter, and
// fewer flowers the further off they are.
import * as THREE from 'three';
import { castleGeometry, type CastleMaterials } from './castleMaterials';
import type { Planting } from './planting';

export interface PlantingView {
  readonly object: THREE.Object3D;
  showFor(eye: { x: number; y: number; z: number }): void;
  dispose(): void;
}

/** Nearer than the first, every flower is drawn; then every other card, up to the second; then one in four. */
const FLOWERS = [11, 24];
/** Chosen again when the player has gone this far. */
const CHOOSE_AGAIN = 2;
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
    if (data.material === 'Water') mesh.renderOrder = 1;
    object.add(mesh);
    return { data, geometry, all };
  });
  const at = new THREE.Vector3(Infinity, 0, 0);

  return {
    object,
    showFor({ x, y, z }) {
      if (at.distanceToSquared({ x, y, z } as THREE.Vector3) < CHOOSE_AGAIN ** 2) return;
      at.set(x, y, z);
      for (const { data, geometry, all } of drawn) {
        if (data.material !== 'Flowers') continue;
        const into = geometry.index!.array as Uint32Array;
        let count = 0;
        for (const { ball: [px, py, pz, radius], parts } of plots) {
          const part = parts.find(({ material }) => material === data.material);
          if (!part) continue;
          const away = Math.hypot(px - x, py - y, pz - z) - radius;
          const every = away < FLOWERS[0] ? 1 : away < FLOWERS[1] ? 2 : 4;
          for (let i = part.from; i < part.to; i += CARD * every) {
            for (let k = 0; k < CARD; k++) into[count++] = all[i + k];
          }
        }
        geometry.setDrawRange(0, count);
        geometry.index!.clearUpdateRanges();
        geometry.index!.addUpdateRange(0, count);
        geometry.index!.needsUpdate = true;
      }
    },
    dispose() {
      for (const { geometry } of drawn) geometry.dispose();
    },
  };
}
