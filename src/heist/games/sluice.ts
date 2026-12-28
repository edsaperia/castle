// Dog stops the mill, in a heist: where her way goes through a mill's room (docs/MACHINES.md). It leaves `mill stopped`.
import { isBeforeVault } from '../../castle/wetCellar';
import { findSluicePlace } from '../../minigames/sluice/place';
import { TASK } from '../../minigames/sluice/words';
import { TUG } from '../../minigames/tug/measures';
import type { HeistGame } from './game';

export const sluice: HeistGame = {
  name: 'sluice',
  who: 'dachshund',
  isRough: true,
  harder: [[1], [2, 1], [3, 2, 1]],
  *place(castle, { room, round, seed }) {
    const place = yield* findSluicePlace(castle, room);
    return place && { par: TUG[round].par, task: TASK, laid: { place, round, seed, isBeforeVault: isBeforeVault(castle.dressed.plan) } };
  },
};
