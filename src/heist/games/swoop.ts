// One swoop in a heist: Bat's, in a hall or a chamber with free air at the height of candle flames.
import { findHall } from '../../minigames/swoop/hall';
import { parFor } from '../../minigames/swoop/swoop';
import type { HeistGame } from './game';

export const swoop: HeistGame = {
  name: 'swoop',
  who: 'bat',
  isRough: true,
  harder: [[1], [2, 1], [3, 2, 1]],
  *place({ dressed, level }, { round, seed, room }) {
    const hall = yield* findHall({ dressed, level }, round, seed, room);
    return hall && { par: parFor(hall), task: 'Put out every candle in one swoop.', laid: hall };
  },
};
