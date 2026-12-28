// The recipe in a heist: Mouse's, on a bench in any room with some clear floor.
import { BREW } from '../../minigames/brew/measures';
import { brewPlaceIn } from '../../minigames/brew/onPage';
import { taskOf } from '../../minigames/brew/words';
import type { HeistGame } from './game';
import { inProperRoom } from './properRoom';

export const brew: HeistGame = {
  name: 'brew', who: 'mouse', isRough: true,
  // Its own first round is very easy, as fresh players said.
  harder: [[2], [3], [4]],
  *place(castle, asked) {
    const { round, seed } = asked;
    const place = inProperRoom(castle, asked, (room) => brewPlaceIn(castle, seed, room));
    yield;
    return place && { par: BREW[round].par, task: taskOf(round), laid: { place, round, seed } };
  },
};
