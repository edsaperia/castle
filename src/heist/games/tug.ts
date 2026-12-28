// Dog's tug in a heist: in a room she goes through, with a portcullis down in the doorway that her way goes on by, and a guard on its chain.
import { TUG } from '../../minigames/tug/measures';
import { tugOnTheWay } from '../../minigames/tug/onPage';
import { TASK } from '../../minigames/tug/words';
import type { HeistGame } from './game';

export const tug: HeistGame = {
  name: 'tug',
  who: 'dachshund',
  isRough: true,
  isInTheWay: true,
  harder: [[1], [2, 1], [3, 2, 1]],
  *place({ dressed, level }, { room, round, seed, beat: { route, where } }) {
    const way = [...route.through, where.room];
    const i = way.indexOf(room);
    // Where the way ends, there is no doorway for him to be in.
    if (i < 0 || i === way.length - 1) return undefined;
    const laid = yield* tugOnTheWay(dressed, level, round, seed, room, { from: way[i - 1], to: way[i + 1] });
    return laid && { par: TUG[round].par, task: TASK, laid };
  },
};
