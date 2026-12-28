// Dog's topple in a heist: in a room she goes through, with the barricade in the doorway that her way goes on by.
import { TOPPLE } from '../../minigames/topple/measures';
import { toppleOnTheWay } from '../../minigames/topple/onPage';
import { taskFor } from '../../minigames/topple/words';
import type { HeistGame } from './game';

export const topple: HeistGame = {
  name: 'topple',
  who: 'dachshund',
  isRough: true,
  isInTheWay: true,
  harder: [[1], [2, 1], [3, 2, 1]],
  *place({ dressed, level }, { room, round, seed, beat: { route, where } }) {
    const way = [...route.through, where.room];
    const i = way.indexOf(room);
    // Where the way ends, there is nothing to break out by.
    if (i < 0 || i === way.length - 1) return undefined;
    const laid = yield* toppleOnTheWay(dressed, level, round, seed, room, { from: way[i - 1], to: way[i + 1] });
    return laid && { par: TOPPLE[round].par, task: taskFor(laid.laid.hall.door.weight), laid };
  },
};
