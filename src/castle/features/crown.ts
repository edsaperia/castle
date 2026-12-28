// The great prize on its stand, in the middle of the top room.
import { playStage } from '../../play/stage';
import { lightInRoom } from '../castleLight';
import { prizeOf } from '../../heist/loot';
import { prizeStand, standingPrize, turnPrize } from '../crown';
import { feature } from '../feature';
import { FLOOR } from '../measures';
import type { Place } from '../meshData';

declare module '../feature' {
  interface Made {
    /** The great prize's middle, on its floor, in plan coordinates. */
    crown: Place;
  }
}

export const crown = feature({
  name: 'crown',

  make: ({ plan }) => [...plan.crown.at, (plan.crown.floor - 1) * FLOOR],
  solids: (place) => [prizeStand(place)],

  view: ({ materials: { library, light } }) => ({ castle: { plan, dressed }, rooms }) => {
    const topRoom = plan.rooms.find(({ kind }) => kind === 'topRoom')!.id;
    const object = standingPrize(library, dressed.crown, prizeOf(plan));
    lightInRoom(object, light, dressed.roomNumbers.get(topRoom)!, 0.2);
    rooms.get(topRoom)!.add(object);
    // The prototypes can take it off its stand (docs/PROTOTYPES.md).
    const prize = object.getObjectByName('Great prize')!;
    playStage.standPrize(prize);
    return prizeOf(plan) === 'Orrery' ? { move: (seconds) => turnPrize(prize, seconds) } : {};
  },
});
