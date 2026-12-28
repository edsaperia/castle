// The levers on the walls of rooms with false stones in their floors (`src/castle/floorLevers.ts`), drawn as any machine's lever.
import * as THREE from 'three';
import type { Part } from '../../machines/machine';
import { lightInRoom } from '../castleLight';
import { feature } from '../feature';
import { floorLeverOver, makeFloorLevers } from '../floorLevers';
import { DRAWN } from '../machines/drawn';
import { placeByHand } from './machines';

declare module '../feature' {
  interface Made { floorLevers: readonly Part[] }
}

/** The share of the sky's light on what stands in a room. */
const SKY_SHARE = 0.35;

export const floorLevers = feature({
  name: 'floorLevers',
  make: makeFloorLevers,

  view: ({ materials }) => ({ castle: { dressed }, rooms }) => {
    const drawn = dressed.floorLevers.map((part) => {
      const own = DRAWN.lever!(part, materials, dressed.storeys.plan)!;
      own.object.position.set(part.at.x, part.at.y, part.at.z);
      own.object.rotation.y = part.yaw;
      lightInRoom(own.object, materials.light, dressed.roomNumbers.get(part.room!)!, SKY_SHARE);
      rooms.get(part.room!)!.add(own.object);
      return { room: part.room!, shown: undefined as number | undefined, ...own };
    });
    return {
      move() {
        for (const one of drawn) {
          const over = floorLeverOver(dressed, one.room);
          if (over === one.shown) continue;
          one.shown = over;
          one.show!(over, undefined as never);
          placeByHand(one.object);
        }
      },
      dispose() {
        for (const { object } of drawn) object.traverse((part) => { if (part instanceof THREE.Mesh) part.geometry.dispose(); });
      },
    };
  },
});
