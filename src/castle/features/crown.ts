// The great prize on its stand, in the middle of the top room, or in the strongroom of a castle that has one.
import { playStage } from '../../play/stage';
import { lightInRoom } from '../castleLight';
import { prizeOf } from '../../heist/loot';
import { prizeStand, standingPrize, turnPrize } from '../crown';
import { feature } from '../feature';
import { FLOOR } from '../measures';
import { prizeRoomOf, prizeVaultOf } from '../../floorplan/strongroom';
import { standIn } from '../strongroom';
import type { Place } from '../meshData';

declare module '../feature' {
  interface Made {
    /** The great prize's middle, on its floor, in plan coordinates. */
    crown: Place;
  }
}

export const crown = feature({
  name: 'crown',

  make: ({ plan, storeys }) => (prizeVaultOf(plan) && standIn(storeys)) ?? [...plan.crown.at, (plan.crown.floor - 1) * FLOOR],
  solids: (place) => [prizeStand(place)],

  view: ({ materials: { library, light } }) => ({ castle: { plan, dressed }, rooms }) => {
    const room = prizeRoomOf(plan)!;
    const object = standingPrize(library, dressed.crown, prizeOf(plan));
    lightInRoom(object, light, dressed.roomNumbers.get(room)!, 0.2);
    rooms.get(room)!.add(object);
    // The prototypes can take it off its stand (docs/PROTOTYPES.md).
    const prize = object.getObjectByName('Great prize')!;
    playStage.standPrize(prize);
    return prizeOf(plan) === 'Orrery' ? { move: (seconds) => turnPrize(prize, seconds) } : {};
  },
});
