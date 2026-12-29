// The castle's lamps: chandeliers, candelabra, torches and fires.
import * as THREE from 'three';
import { plantOf } from '../../materials/housePlants';
import { livingOf } from '../means';
import { feature } from '../feature';
import { wallByGate } from '../housePlants';
import { CANDELABRUM_RADIUS, FIREPLACE_BLOCK, placeLamps, type Lamp } from '../lamps';
import { createLampShapes, createLampsView } from '../lampsView';
import { isOnGround, outerWalls } from '../outerWalls';
import { isRoom } from '../storeys';

declare module '../feature' {
  interface Made { lamps: readonly Lamp[] }
}

/** What the player meets of a lamp: a post for a candelabrum, and a block for a fireplace. Others are over the player's head. */
export function lampSolid({ kind, at: [x, y, z], facing }: Lamp): THREE.BufferGeometry[] {
  if (kind === 'Floor candelabrum') return [new THREE.CylinderGeometry(CANDELABRUM_RADIUS, CANDELABRUM_RADIUS, 0.8, 8).translate(x, z + 0.4, -y)];
  if (kind !== 'Fireplace') return [];
  const { width, depth, height } = FIREPLACE_BLOCK;
  return [new THREE.BoxGeometry(depth, height, width).translate(depth / 2, height / 2, 0).rotateY(facing).translate(x, z, -y)];
}

export const lamps = feature({
  name: 'lamps',

  make(castle) {
    const { plan } = castle;
    if (plantOf(plan.recipe.house) !== 'vine') return placeLamps(castle);
    const { edge: [p, q] } = plan.gates[0];
    const plantWall = wallByGate(outerWalls(castle), [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], (wall) => wall.holes.length === 0 && isOnGround(wall, castle) && !isRoom(castle.storeys.at(1, wall.cell)));
    return placeLamps({ ...castle, plantWall });
  },
  lights: (own) => own,
  solids: (own) => own.flatMap(lampSolid),

  view({ materials: { library, light } }) {
    const shapes = createLampShapes(library, light);
    return ({ castle: { dressed, snuffed }, rooms }) => {
      const { object, showFor, burn, dispose } = createLampsView([...dressed.lamps, ...dressed.candlelit], dressed.roomNumbers, shapes, library, light, rooms, dressed.dentils.mantels, snuffed, livingOf(dressed.plan.recipe.means).ware);
      return { object, showFor, move: burn, dispose };
    };
  },
});
