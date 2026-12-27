// The steady paw in a heist: Fox's, in a room with a piece of bare wall for a table and somebody asleep at it.
import { parOf } from '../../minigames/paw/paw';
import { findTable } from '../../minigames/paw/place';
import { TASK } from '../../minigames/paw/words';
import type { HeistGame } from './game';

export const paw: HeistGame = {
  name: 'paw',
  who: 'fox',
  isRough: true,
  harder: [[1], [2, 1], [3, 2, 1]],
  *place({ dressed: { storeys }, level }, { round, seed, room }) {
    const laid = yield* findTable(storeys, level, round, seed, room);
    return laid && { par: parOf(round), task: TASK, laid };
  },
};
