// The castle's lamps: chandeliers, candelabra, torches and fires.
import * as THREE from 'three';
import { feature } from '../feature';
import { CANDELABRUM_RADIUS, placeLamps, type Lamp } from '../lamps';
import { createLampShapes, createLampsView } from '../lampsView';

declare module '../feature' {
  interface Made { lamps: readonly Lamp[] }
}

/** A fireplace as the player meets it, with its hearth stone. */
const FIREPLACE_BLOCK = { width: 0.86, depth: 0.4, height: 1.2 };

/** What the player meets of a lamp: a post for a candelabrum, and a block for a fireplace. Others are over the player's head. */
function lampSolid({ kind, at: [x, y, z], facing }: Lamp): THREE.BufferGeometry[] {
  if (kind === 'Floor candelabrum') return [new THREE.CylinderGeometry(CANDELABRUM_RADIUS, CANDELABRUM_RADIUS, 0.8, 8).translate(x, z + 0.4, -y)];
  if (kind !== 'Fireplace') return [];
  const { width, depth, height } = FIREPLACE_BLOCK;
  return [new THREE.BoxGeometry(depth, height, width).translate(depth / 2, height / 2, 0).rotateY(facing).translate(x, z, -y)];
}

export const lamps = feature({
  name: 'lamps',

  make: placeLamps,
  lights: (own) => own,
  solids: (own) => own.flatMap(lampSolid),

  view({ materials: { library, light } }) {
    const shapes = createLampShapes(library, light);
    return ({ castle: { dressed }, rooms }) => {
      const { object, showFor, burn, dispose } = createLampsView(dressed.lamps, dressed.roomNumbers, shapes, library, light, rooms);
      return { object, showFor: ({ rooms: inSight, outside, eye }) => showFor(inSight, outside, eye), move: burn, dispose };
    };
  },
});
