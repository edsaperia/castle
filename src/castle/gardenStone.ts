// Puts the shapes of the garden's pieces in their places, among the castle's own stone.
import * as THREE from 'three';
import type { Point } from '../grid/grid';
import { gardenShapes, type GardenShapes } from '../props/garden';
import type { GardenPiece } from './garden';
import type { MeshMaker } from './meshData';

/** A block as wide as the foot of a garden piece, from there down into the ground. */
function footingUnder(shapes: GardenShapes, deep: number): THREE.BufferGeometry {
  const position = shapes.get('Carved stone')!.getAttribute('position');
  let [wide, long] = [0, 0];
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < 0.01) [wide, long] = [Math.max(wide, Math.abs(position.getX(i))), Math.max(long, Math.abs(position.getZ(i)))];
  }
  return new THREE.BoxGeometry(wide * 2, deep, long * 2).translate(0, -deep / 2, 0).toNonIndexed();
}

/**
 * Adds pieces to what is outside. What is of the castle's own stone goes in with the stone near it (`stoneNear`), and so
 * costs no more draws; the rest goes to `others`, one shape for each material.
 */
export function buildGarden(pieces: readonly GardenPiece[], stoneNear: (at: Point) => MeshMaker, others: MeshMaker) {
  const known = new Map<string, GardenShapes>();
  const up = new THREE.Vector3(0, 1, 0);
  for (const { model, at, facing, fall = 0, footing = 0 } of pieces) {
    const key = JSON.stringify(model);
    if (!known.has(key)) known.set(key, gardenShapes(model));
    const matrix = new THREE.Matrix4().makeRotationAxis(up, facing + Math.PI / 2).setPosition(at[0], -fall, -at[1]);
    for (const [material, geometry] of known.get(key)!) {
      const isStone = material === 'Carved stone' || material === 'Flagstone floor';
      (isStone ? stoneNear(at) : others).shape(material, geometry, matrix, material === 'Water');
    }
    if (footing > 0) stoneNear(at).shape('Carved stone', footingUnder(known.get(key)!, footing), matrix);
  }
}
