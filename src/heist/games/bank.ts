// The bank shot in a heist: Fox's, in a room with a corner, or a pillar, to hang a rope behind and walls for the shields.
import { parOf } from '../../minigames/bank/bank';
import { takenIn } from '../../minigames/bank/hung';
import { findBank } from '../../minigames/bank/place';
import type { HeistGame } from './game';

export const bank: HeistGame = {
  name: 'bank',
  who: 'fox',
  isRough: true,
  harder: [[1], [2, 1], [3, 2, 1]],
  *place({ dressed, level }, { round, seed, room }) {
    const laid = yield* findBank(dressed.storeys, level, round, seed, room, takenIn(dressed));
    return laid && { par: parOf(laid), task: 'Cut the ropes round the corner, off the shields.', laid };
  },
};
