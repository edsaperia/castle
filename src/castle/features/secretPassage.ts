// The secret passage out under the walls, where the castle has one (docs/UNDERGROUND.md). It is laid with the land, for the
// land says where it can come up.
import * as THREE from 'three';
import { heightAt, positionOf } from '../../terrain/heightfield';
import type { Point } from '../../grid/grid';
import { onRoad } from '../approach';
import { feature } from '../feature';
import { entrancesOf, inFrame } from '../entrances';
import type { CastleGround } from '../ground';
import { mownAt, PATH_WIDTH } from '../grounds';
import type { FloorPlan } from '../../floorplan/floorPlan';
import { buildPassage, layPassage, passageLight, passagePits, type PassageLand, type SecretPassage } from '../secretPassage';

declare module '../feature' {
  interface MadeOnLand { 'secret passage': SecretPassage | null }
}

/** This far from the road's middle the land is wild, and the passage keeps this far from the paths round a garden's plots. */
const OFF_ROAD = 4;
const OFF_PLOTS = 0.8;

/** The land as the passage finds it. */
export function passageLand({ terrain: { field, lakes, lakeOf, riverDepth, trees }, toPlan, approach, grounds }: Pick<CastleGround, 'terrain' | 'toPlan' | 'approach' | 'grounds'>, plan: FloorPlan): PassageLand {
  const [front] = entrancesOf(plan);
  const toMap = toPlan.clone().invert();
  const at = new THREE.Vector3();
  const onMap = (x: number, y: number): [number, number] => { at.set(x, 0, -y).applyMatrix4(toMap); return [at.x, -at.z]; };
  return {
    heightAt(x, y) {
      const [mx, my] = onMap(x, y);
      return at.set(mx, heightAt(field, mx, my), -my).applyMatrix4(toPlan).y;
    },
    isWet(x, y) {
      const [column, row] = onMap(x, y).map((v) => Math.min(field.size - 1, Math.max(0, Math.round((v - positionOf(field, 0)) / field.spacing))));
      const i = row * field.size + column;
      return lakeOf[i] >= 0 ? lakes[lakeOf[i]].level > field.heights[i] : riverDepth[i] > 0;
    },
    isPlanted(x, y) {
      const [u, v] = inFrame(front, x, y);
      return !!grounds && grounds.plots.some(({ at: [cu, cv], half }) => Math.abs(u - cu) < half[0] + PATH_WIDTH + OFF_PLOTS && Math.abs(v - cv) < half[1] + PATH_WIDTH + OFF_PLOTS);
    },
    isWild: (x, y) => (!approach || onRoad(approach, x, y).away > OFF_ROAD) && (!grounds || mownAt(grounds, ...inFrame(front, x, y)) < 0.05),
    trees: trees.map((tree): Point => { at.set(tree.x, 0, -tree.y).applyMatrix4(toPlan); return [at.x, -at.z]; }),
  };
}

export const secretPassage = feature({
  name: 'secret passage',

  land: {
    make: ({ plan, ground, chance }) => layPassage(plan, passageLand(ground, plan), (name) => chance(`secret passage ${name}`)),
    stone(maker, passage) { if (passage) buildPassage(maker, passage, chanceIn(passage)); },
    pits: (passage) => (passage ? passagePits(passage) : []),
    skyAt: (passage, x, y, z) => (passage ? passageLight(passage, x, y, z) : undefined),
  },
});

/** Its own small chances, which need no more than its place. */
const chanceIn = ({ from: [x, y] }: SecretPassage) => (name: string) => {
  let hash = Math.round(x * 97 + y * 389) | 0;
  for (let i = 0; i < name.length; i++) hash = Math.imul(hash ^ name.charCodeAt(i), 0x5bd1e995) ^ (hash >>> 13);
  return ((hash ^ (hash >>> 15)) >>> 0) / 2 ** 32;
};
