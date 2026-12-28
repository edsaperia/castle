// Dog stops the mill, in a heist: where her way goes through a mill's room (docs/MACHINES.md). It leaves `mill stopped`. She is
// sent to it only where that does something for them: where the heist goes to the vault that its water stands before.
import { findSluicePlace } from '../../minigames/sluice/place';
import { TASK } from '../../minigames/sluice/words';
import type { LaidSluice } from '../../minigames/sluice/onPage';
import { TUG } from '../../minigames/tug/measures';
import { goesBehindWater } from '../behindWater';
import type { HeistGame } from './game';

export const sluice: HeistGame = {
  name: 'sluice',
  who: 'dachshund',
  isRough: true,
  harder: [[1], [2, 1], [3, 2, 1]],
  *place(castle, { room, round, seed, beats = [] }) {
    if (!goesBehindWater(beats, castle.dressed.plan)) return undefined;
    const place = yield* findSluicePlace(castle, room);
    return place && { par: TUG[round].par, task: TASK, laid: { place, round, seed, isBeforeVault: true } satisfies LaidSluice };
  },
};
