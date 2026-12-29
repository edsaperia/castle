// What is planted in the garden plots of the castle's grounds: flower beds, knot gardens, roses, topiary and a hedge maze
// (docs/PLANTING.md). The plots are laid with the land (`ground.ts`).
import * as THREE from 'three';
import { heightAt } from '../../terrain/heightfield';
import { feature } from '../feature';
import { plantGrounds, type Planted } from '../planting';
import { createPlantingView } from '../plantingView';
import { gardenSolid } from './garden';

declare module '../feature' {
  interface MadeOnLand { planting: Planted | null }
}

export const planting = feature({
  name: 'planting',

  land: {
    make({ plan, chance, ground: { terrain, toPlan, grounds, approach } }) {
      if (!grounds) return null;
      const toMap = toPlan.clone().invert();
      const place = new THREE.Vector3();
      return plantGrounds({
        plan, grounds, approach, chance,
        heightAt(x, y) {
          place.set(x, 0, -y).applyMatrix4(toMap);
          place.y = heightAt(terrain.field, place.x, -place.z);
          return place.applyMatrix4(toPlan).y;
        },
      });
    },
    solids: (planted) => (planted ? [...planted.hedges.map((corners) => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(corners, 3))), ...planted.pieces.flatMap(gardenSolid)] : []),
  },

  view: ({ materials, camera }) => ({ castle: { onLand: { planting: planted } } }) => {
    if (!planted) return {};
    const view = createPlantingView(planted, materials);
    return { outside: view.object, showFor: ({ sees }) => view.hide((ball) => sees(null, ball)), showAll: view.showAll, move: () => view.showFor(camera), dispose: view.dispose };
  },
});
