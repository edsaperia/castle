// Dog's barge in a heist: in a room she goes through, with the barricade in the doorway that her way goes on by.
import { BARGE } from '../../minigames/barge/measures';
import { bargeOnTheWay } from '../../minigames/barge/onPage';
import type { HeistGame } from './game';

export const barge: HeistGame = {
  name: 'barge',
  who: 'dachshund',
  isRough: true,
  isInTheWay: true,
  harder: [[1], [2, 1], [3, 2, 1]],
  *place({ dressed, level }, { room, round, seed, beat: { route, where } }) {
    const way = [...route.through, where.room];
    const i = way.indexOf(room);
    // Where the way ends, there is nothing to burst out by.
    if (i < 0 || i === way.length - 1) return undefined;
    const laid = yield* bargeOnTheWay(dressed, level, round, seed, room, { from: way[i - 1], to: way[i + 1] });
    return laid && { par: BARGE[round].par, task: 'The way on is barricaded. Barge through it.', laid };
  },
};
