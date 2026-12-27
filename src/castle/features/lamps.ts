// The castle's lamps: chandeliers, candelabra, torches and fires.
import * as THREE from 'three';
import { heistInPlay } from '../../heist/live';
import { feature } from '../feature';
import { CANDELABRUM_RADIUS, FIREPLACE_BLOCK, placeLamps, type Lamp } from '../lamps';
import { createLampShapes, createLampsView } from '../lampsView';

declare module '../feature' {
  interface Made { lamps: readonly Lamp[] }
}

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
      const { object, showFor, burn, putOut, dispose } = createLampsView(dressed.lamps, dressed.roomNumbers, shapes, library, light, rooms, dressed.dentils.mantels);
      // The rooms a heist's link has left dark (src/heist/links.ts): their lamps out, all but their fires, flames and light.
      let dark = '';
      return {
        object, showFor, dispose,
        move(seconds: number) {
          burn(seconds);
          const rooms = heistInPlay(dressed)?.dark ?? new Set<string>();
          const now = [...rooms].sort().join(' ');
          if (now === dark) return;
          dark = now;
          putOut(rooms);
          light.putOut(rooms);
        },
      };
    };
  },
});
