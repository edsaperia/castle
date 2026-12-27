// The clockwork in a heist: Mouse's, on a bench in any proper room with some clear floor.
import { COGS } from '../../minigames/cogs/measures';
import { cogsPlaceIn } from '../../minigames/cogs/onPage';
import { taskOf } from '../../minigames/cogs/words';
import { layWorks } from '../../minigames/cogs/works';
import type { HeistGame } from './game';

export const cogs: HeistGame = {
  name: 'cogs', who: 'mouse', isRough: true,
  harder: [[1], [2], [3]],
  *place(castle, { round, seed, room }) {
    const place = cogsPlaceIn(castle, seed, room);
    yield;
    if (!place) return undefined;
    const works = layWorks(round, seed);
    return { par: COGS[round].par, task: taskOf(works), laid: { place, works } };
  },
};
