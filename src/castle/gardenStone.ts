// Puts the shapes of the garden's pieces in their places, among the castle's own stone.
import * as THREE from 'three';
import type { Point } from '../grid/grid';
import { footingUnder, gardenShapes, type GardenShapes } from '../props/garden';
import type { GardenPiece } from './garden';
import type { MeshMaker } from './meshData';

/**
 * Adds pieces to what is outside. What is of the castle's own stone goes in with the stone near it (`stoneNear`), and so
 * costs no more draws; the rest goes to `others`, one shape for each material.
 */
export function buildGarden(pieces: readonly GardenPiece[], stoneNear: (at: Point) => MeshMaker, others: MeshMaker) {
  const known = new Map<string, GardenShapes>();
  const up = new THREE.Vector3(0, 1, 0);
  for (const { model, at, facing, fall = 0, footing = 0, isFed } of pieces) {
    const key = JSON.stringify(model);
    if (!known.has(key)) known.set(key, gardenShapes(model));
    const matrix = new THREE.Matrix4().makeRotationAxis(up, facing + Math.PI / 2).setPosition(at[0], -fall, -at[1]);
    for (const [material, geometry] of known.get(key)!) {
      // The machine that feeds it draws its water.
      if (material === 'Water' && isFed) continue;
      const isStone = material === 'Carved stone' || material === 'Flagstone floor';
      (isStone ? stoneNear(at) : others).shape(material, geometry, matrix, material === 'Water' || material === 'Flowers');
    }
    if (footing > 0) stoneNear(at).shape('Carved stone', footingUnder(known.get(key)!, footing), matrix);
  }
}
