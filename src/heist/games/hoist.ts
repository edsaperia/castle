// Dog stops the mill, and the guard in it goes up with the hoist: in a heist, in place of the sluice (sluice.ts), where there is
// room for both. It leaves `mill stopped` as that does, and is asked for by the same (millStop.ts).
import { PAR } from '../../minigames/hoist/hoist';
import type { LaidHoist } from '../../minigames/hoist/onPage';
import { findHoistPlace } from '../../minigames/hoist/place';
import { taskOf } from '../../minigames/hoist/words';
import { goesBehindWater } from '../behindWater';
import type { HeistGame } from './game';

export const hoist: HeistGame = {
  name: 'hoist',
  who: 'dachshund',
  isRough: true,
  harder: [[1], [2, 1], [3, 2, 1]],
  *place(castle, { room, round, seed, beats = [] }) {
    if (!goesBehindWater(beats, castle.dressed.plan)) return undefined;
    const place = yield* findHoistPlace(castle, room);
    return place && { par: PAR, task: taskOf(true), laid: { place, round, seed, isBeforeVault: true } satisfies LaidHoist };
  },
};
