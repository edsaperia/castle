// The recipe in a heist: Mouse's, on a bench in any room with some clear floor, where a guard is met later on to have what
// she brews in his cup (draught.ts). Where there is none after her, nothing is brewed.
import { BREW } from '../../minigames/brew/measures';
import { brewPlaceIn } from '../../minigames/brew/onPage';
import { taskOf } from '../../minigames/brew/words';
import { drinkerAfter } from '../draught';
import type { HeistGame } from './game';
import { inProperRoom } from './properRoom';

export const brew: HeistGame = {
  name: 'brew', who: 'mouse', isRough: true,
  // Its own first round is very easy, as fresh players said.
  harder: [[2], [3], [4]],
  *place(castle, asked) {
    const { round, seed, beats, beat } = asked;
    // The guards have their places before this is asked (watches.ts).
    if (beats && drinkerAfter(beats, beats.findIndex(({ route }) => route === beat.route)) === undefined) return undefined;
    const place = inProperRoom(castle, asked, (room) => brewPlaceIn(castle, seed, room));
    yield;
    return place && { par: BREW[round].par, task: taskOf(round), laid: { place, round, seed } };
  },
};
