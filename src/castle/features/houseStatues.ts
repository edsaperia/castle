// Who stands on the plinths of a house's large statues, in its courts, before its gates and in its grounds (docs/GARDENS.md):
// its own animal in stone, carved from its guards' model file once that is here, and until then a queen, pilgrim or angel.
// The plinths are the garden's and the grounds' (`OF_THE_HOUSE`), and so is what the player meets.
import * as THREE from 'three';
import { OF_THE_HOUSE, PLINTH_SHARE } from '../../gardenFitting';
import { GUARD_MODELS } from '../../guards/storybook/houses';
import type { Model } from '../../crew/storybook/readModel';
import type { HouseName } from '../../houses';
import { atHisHabit, carvedGuard, proud, weathered } from '../../props/carved';
import { figureInTwo, SMALL_FIGURES } from '../../props/garden';
import { lightByCorner } from '../castleLight';
import { feature } from '../feature';
import type { GardenPiece } from '../garden';

/** Which of them is at his habit, for somebody to find: one in the grounds or in a court before one of an avenue. */
export const findOf = (inCourts: readonly GardenPiece[], onLand: readonly GardenPiece[]): GardenPiece | undefined => onLand[0] ?? inCourts.find(({ model }) => model.width > 0.7) ?? inCourts.at(-1);

const boxOf = (shapes: readonly THREE.BufferGeometry[]) => { const box = new THREE.Box3(); for (const shape of shapes) { shape.computeBoundingBox(); box.union(shape.boundingBox!); } return box; };

/** One shape 1 high as he stands at rest, its lowest on the ground, its front to z. */
function figureOf({ body, head }: ReturnType<typeof carvedGuard>, high: number): THREE.BufferGeometry[] {
  const low = boxOf([body, head]).min.y;
  return [body, head].map((shape) => shape.translate(0, -low, 0).scale(1 / high, 1 / high, 1 / high).rotateY(Math.PI));
}

export const houseStatues = feature({
  name: 'houseStatues',

  view: ({ materials: { light } }) => ({ castle: { dressed, onLand }, sky: { season } }) => {
    const { house } = dressed.plan.recipe;
    const isOwn = ({ model }: GardenPiece) => model.kind === 'Statue' && model.design === OF_THE_HOUSE;
    const [inCourts, planted] = [dressed.garden.pieces.filter(isOwn), (onLand.planting?.pieces ?? []).filter(isOwn)];
    const pieces = [...inCourts, ...planted];
    const source = GUARD_MODELS[house as HouseName];
    if (!pieces.length || !source) return {};
    const find = findOf(inCourts, planted);
    const outside = new THREE.Group();
    outside.name = 'Statues of the house';
    const material = lightByCorner(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), light);
    let shapes: THREE.BufferGeometry[] = [];
    let isGone = false;
    const show = (proudOnes: readonly THREE.BufferGeometry[], habit: readonly THREE.BufferGeometry[]) => {
      outside.clear();
      for (const shape of shapes) shape.dispose();
      shapes = [...new Set([...proudOnes, ...habit])];
      for (const shape of shapes) {
        weathered(shape, season, 1);
        // Under the sky: no room's lamps, and all of the sky's light.
        shape.setAttribute('cornerLight', new THREE.BufferAttribute(Float32Array.from({ length: shape.getAttribute('position').count * 4 }, (_, i) => (i % 4 === 3 ? 1 : 0)), 4));
      }
      for (const piece of pieces) {
        const { model: { height }, at: [x, y], facing, fall = 0 } = piece;
        const top = height * PLINTH_SHARE;
        for (const shape of piece === find ? habit : proudOnes) {
          const mesh = new THREE.Mesh(shape, material);
          mesh.castShadow = mesh.receiveShadow = true;
          mesh.scale.setScalar(height - top);
          mesh.rotation.y = facing + Math.PI / 2;
          mesh.position.set(x, top - fall, -y);
          outside.add(mesh);
        }
      }
    };
    const carve = (model: Model) => {
      const standing = carvedGuard(model, proud(house as HouseName));
      const high = boxOf([standing.body, standing.head]).max.y;
      show(figureOf(standing, high), figureOf(carvedGuard(model, atHisHabit), high));
    };
    if (source.model) carve(source.model);
    else {
      const { body, head } = figureInTwo(SMALL_FIGURES[dressed.plan.seed % SMALL_FIGURES.length]);
      show([body, head], [body, head]);
      void source.load().then((model) => { if (model && !isGone) carve(model); });
    }
    return {
      outside,
      dispose() {
        isGone = true;
        for (const shape of shapes) shape.dispose();
        material.dispose();
      },
    };
  },
});
