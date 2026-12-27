// The puzzle box in a heist: Mouse's, in any room with a metre of clear floor; in a corridor only if its beat has no
// better room for it.
import { TASK } from '../../minigames/box/words';
import { lidFor } from '../../minigames/box/chosen';
import { PAR } from '../../minigames/box/measures';
import { boxPlaceIn } from '../../minigames/box/place';
import type { GameCastle, HeistGame } from './game';

const isCorridor = ({ dressed }: GameCastle, id: string) => dressed.storeys.plan.rooms.find((room) => room.id === id)?.kind === 'corridor';

export const box: HeistGame = {
  name: 'box', who: 'mouse', isRough: true,
  harder: [[1], [2], [3]],
  *place(castle, { round, seed, room, beat }) {
    const place = boxPlaceIn(castle, seed, room);
    yield;
    if (isCorridor(castle, room) && [...beat.route.through, beat.where.room].some((other) => !isCorridor(castle, other) && boxPlaceIn(castle, seed, other))) return undefined;
    return place && { par: PAR[round], task: TASK, laid: { place, lid: lidFor(round, seed), round, seed } };
  },
};
