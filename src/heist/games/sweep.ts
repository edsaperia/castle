// The sweep in a heist: Fox's, on a long bare floor with a ceiling.
import { findGallery } from '../../minigames/sweep/place';
import { parOf } from '../../minigames/sweep/sweep';
import { TASK } from '../../minigames/sweep/words';
import type { HeistGame } from './game';

export const sweep: HeistGame = {
  name: 'sweep',
  who: 'fox',
  isRough: true,
  harder: [[1], [2, 1], [3, 2, 1]],
  *place({ dressed: { storeys }, level }, { round, seed, room }) {
    const laid = yield* findGallery(storeys, level, round, seed, room);
    return laid && { par: parOf(laid.lanes), task: TASK, laid };
  },
};
