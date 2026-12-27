// The recipe in a heist: Mouse's, on a bench in any room with some clear floor.
import { RECIPE } from '../../minigames/recipe/measures';
import { recipePlaceIn } from '../../minigames/recipe/onPage';
import { taskOf } from '../../minigames/recipe/words';
import type { HeistGame } from './game';

export const recipe: HeistGame = {
  name: 'recipe', who: 'mouse', isRough: true,
  harder: [[1], [2], [3]],
  *place(castle, { round, seed, room }) {
    const place = recipePlaceIn(castle, seed, room);
    yield;
    return place && { par: RECIPE[round].par, task: taskOf(round), laid: { place, round, seed } };
  },
};
