// The puzzle box in a heist: Mouse's, in any room with a metre of clear floor.
import { TASK } from '../../minigames/box/words';
import { lidFor } from '../../minigames/box/chosen';
import { PAR } from '../../minigames/box/measures';
import { boxPlaceIn } from '../../minigames/box/place';
import type { HeistGame } from './game';
import { inProperRoom } from './properRoom';

export const box: HeistGame = {
  name: 'box', who: 'mouse', isRough: true,
  // Its own first round is for whoever has never slid a bolt: fresh players found the first three easy.
  harder: [[2], [3], [4]],
  *place(castle, asked) {
    const { round, seed } = asked;
    const place = inProperRoom(castle, asked, (room) => boxPlaceIn(castle, seed, room));
    yield;
    return place && { par: PAR[round], task: TASK, laid: { place, lid: lidFor(round, seed), round, seed } };
  },
};
