// The crown on its stand, in the middle of the top room.
import { playStage } from '../../play/stage';
import { lightInRoom } from '../castleLight';
import { crownStand, standingCrown } from '../crown';
import { feature } from '../feature';
import { FLOOR } from '../measures';
import type { Place } from '../meshData';

declare module '../feature' {
  interface Made {
    /** The crown's middle, on its floor, in plan coordinates. */
    crown: Place;
  }
}

export const crown = feature({
  name: 'crown',

  make: ({ plan }) => [...plan.crown.at, (plan.crown.floor - 1) * FLOOR],
  solids: (place) => [crownStand(place)],

  view: ({ materials: { library, light } }) => ({ castle: { plan, dressed }, rooms }) => {
    const topRoom = plan.rooms.find(({ kind }) => kind === 'topRoom')!.id;
    const object = standingCrown(library, dressed.crown);
    lightInRoom(object, light, dressed.roomNumbers.get(topRoom)!, 0.2);
    rooms.get(topRoom)!.add(object);
    // The prototypes can take the crown off its stand (docs/PROTOTYPES.md).
    playStage.standCrown(object.getObjectByName('Crown'));
    return {};
  },
});
