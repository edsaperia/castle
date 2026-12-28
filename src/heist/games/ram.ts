// Dog's ram in a heist: in a room she goes through, at the doorway her way goes on by, which is walled up or has a jammed door. Once she is through, it is a way for whoever comes after.
import { RAM } from '../../minigames/ram/measures';
import { ramOnTheWay } from '../../minigames/ram/onPage';
import { TASKS } from '../../minigames/ram/words';
import type { HeistGame } from './game';

export const ram: HeistGame = {
  name: 'ram',
  who: 'dachshund',
  isRough: true,
  isInTheWay: true,
  goesBy: 'forced',
  harder: [[1], [2, 1], [3, 2, 1]],
  *place({ dressed, level }, { room, round, seed, beat: { route, where }, onInto }) {
    const way = [...route.through, where.room];
    const i = way.indexOf(room);
    // Where the way ends, there is no doorway for it to go on by.
    const to = onInto ?? (i < 0 ? undefined : way[i + 1]);
    if (to === undefined) return undefined;
    const laid = yield* ramOnTheWay(dressed, level, round, seed, room, { from: way[i - 1], to }, dressed.storeys.plan.walledUp);
    return laid && { par: RAM[round].par, task: TASKS[laid.shut], laid };
  },
};
