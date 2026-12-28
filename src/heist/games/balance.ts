// The beam and the ledge in a heist: Fox's own way over a tall hall, or from one of a room's windows to another. Until a
// castle is laid out with such ways (docs/WAYS.md, `balanced`), it is placed as the games are, in a room on Fox's way.
import { parOf } from '../../minigames/balance/balance';
import { findCourse } from '../../minigames/balance/place';
import { TASKS } from '../../minigames/balance/words';
import type { HeistGame } from './game';

export const balance: HeistGame = {
  name: 'balance',
  who: 'fox',
  isRough: true,
  harder: [[1], [2, 1], [3, 2, 1]],
  *place({ dressed, level }, { round, seed, room }) {
    const laid = yield* findCourse(dressed, level, round, seed, room);
    return laid && { par: parOf(laid), task: TASKS[laid.stretches[0].kind], laid };
  },
};
