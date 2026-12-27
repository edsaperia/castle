// The shot in a heist: anybody's, in a hall or a court with room for its marks.
import { findRange } from '../../minigames/shot/place';
import { parOf } from '../../minigames/shot/shot';
import { taskOf } from '../../minigames/shot/words';
import type { HeistGame } from './game';

export const shot: HeistGame = {
  name: 'shot',
  harder: [[2, 1], [3, 2, 1], [4, 3, 2, 1]],
  *place({ dressed: { storeys }, level }, { round, seed, room }) {
    const range = yield* findRange(storeys, level, round, seed, room);
    return range && { par: parOf(range), task: taskOf(range) };
  },
};
