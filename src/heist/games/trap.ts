// The trap floor in a heist: Mouse's, on any floor of a room with 6 by 4 m of it clear.
import { layFloor } from '../../minigames/trap/floor';
import { TRAP } from '../../minigames/trap/measures';
import { trapPlaceIn } from '../../minigames/trap/place';
import { TASK } from '../../minigames/trap/words';
import type { HeistGame } from './game';

export const trap: HeistGame = {
  name: 'trap', who: 'mouse', isRough: true,
  // A room too small for its round's floor gets a smaller one, so round 3 need not look for round 2's as well.
  harder: [[1], [2, 1], [3, 1]],
  *place(castle, { round, seed, room }) {
    const place = trapPlaceIn(castle, round, seed, room);
    yield;
    const floor = place && layFloor(place.board, round, seed);
    return place && floor && { par: TRAP[round].par, task: TASK, laid: { place, floor } };
  },
};
