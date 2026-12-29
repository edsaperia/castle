// The great prize on its stand, in the middle of the top room, or in the strongroom of a castle that has one.
import { playStage } from '../../play/stage';
import { lightInRoom } from '../castleLight';
import { prizeOf } from '../../heist/loot';
import { hungPrize, prizeStand, standingPrize, turnPrize, type PrizePlace } from '../crown';
import { crownPlace, isCrownPlayed } from '../crownHook';
import { prizeHookIn } from '../bellHook';
import { feature } from '../feature';
import { FLOOR } from '../measures';
import { prizeRoomOf, prizeVaultOf } from '../../floorplan/strongroom';
import { standIn } from '../strongroom';

/** The part of it that the steady paw draws itself. */
export const HOOK = 'Crooked hook';

declare module '../feature' {
  interface Made {
    /** The great prize's middle, on its floor, in plan coordinates; and whether it hangs there, and has no stand. */
    crown: PrizePlace;
  }
}

export const crown = feature({
  name: 'crown',

  make: ({ plan, storeys }) => {
    const vault = prizeVaultOf(plan);
    const hook = prizeHookIn(storeys);
    const how = vault ? 'hung' : 'from a bar';
    if (hook) return [...crownPlace(hook, plan.seed, how), hook.base, how];
    return (vault && standIn(storeys)) ?? [...plan.crown.at, (plan.crown.floor - 1) * FLOOR];
  },
  // What it hangs behind is in the way there, and not it.
  solids: (place) => (place[3] ? [] : [prizeStand(place)]),

  view: ({ materials: { library, light } }) => ({ castle: { plan, dressed }, rooms }) => {
    const room = prizeRoomOf(plan)!;
    const hook = dressed.crown[3] && prizeHookIn(dressed.storeys);
    const object = hook ? hungPrize(library, hook, plan.seed, dressed.crown[3]) : standingPrize(library, dressed.crown, prizeOf(plan));
    lightInRoom(object, light, dressed.roomNumbers.get(room)!, 0.2);
    rooms.get(room)!.add(object);
    // The prototypes can take it off its stand (docs/PROTOTYPES.md).
    const prize = object.getObjectByName('Great prize')!;
    playStage.standPrize(prize);
    const played = object.getObjectByName(HOOK);
    if (played) return { move() { played.visible = !isCrownPlayed(dressed); } };
    return prizeOf(plan) === 'Orrery' ? { move: (seconds) => turnPrize(prize, seconds) } : {};
  },
});
