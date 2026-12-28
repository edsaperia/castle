// Mouse's pipes in a heist: on the wall of the castle's own cloister, and nowhere else (docs/MACHINES.md, *The water*). They
// are placed with the guard they are for (`src/heist/fountain.ts`); here, for one who asks for them by name.
import { pipesIn } from '../../castle/machines/pipeWall';
import { COURSES } from '../../minigames/pipes/measures';
import { findPipesPlace } from '../../minigames/pipes/place';
import { TASK } from '../../minigames/pipes/words';
import type { HeistGame } from './game';

export const pipes: HeistGame = {
  name: 'pipes', who: 'mouse', isRough: true,
  harder: [[2]],
  *place(castle, { room }) {
    const part = pipesIn(castle.dressed.machines);
    if (part?.room !== room) return undefined;
    const place = yield* findPipesPlace(castle, room);
    return place && { par: COURSES[part.works!.round].par, task: TASK, laid: { place } };
  },
};
