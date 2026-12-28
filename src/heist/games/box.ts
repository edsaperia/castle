// The puzzle box in a heist: Mouse's, in any room with a metre of clear floor; in a corridor or on
// a stair only if its beat has no better room for it.
import { TASK } from '../../minigames/box/words';
import { lidFor } from '../../minigames/box/chosen';
import { PAR } from '../../minigames/box/measures';
import { boxPlaceIn } from '../../minigames/box/place';
import type { GameCastle, HeistGame } from './game';

/** A corridor, a stair or a hall that is gone through, and no room that anybody would keep a box in. */
const isOnTheWay = ({ dressed }: GameCastle, id: string) => !['chamber', 'destinationRoom'].includes(dressed.storeys.plan.rooms.find((room) => room.id === id)?.kind ?? '');

export const box: HeistGame = {
  name: 'box', who: 'mouse', isRough: true,
  harder: [[1], [2], [3]],
  *place(castle, { round, seed, room, beat }) {
    const place = boxPlaceIn(castle, seed, room);
    yield;
    if (isOnTheWay(castle, room) && [...beat.route.through, beat.where.room].some((other) => !isOnTheWay(castle, other) && boxPlaceIn(castle, seed, other))) return undefined;
    return place && { par: PAR[round], task: TASK, laid: { place, lid: lidFor(round, seed), round, seed } };
  },
};
