// The great wheel in a heist: in the gate hall, where Dog's beat ends, with the bridge up until she has walked it down.
import { wheelIn } from '../../minigames/wheel/onPage';
import { PAR } from '../../minigames/wheel/wheel';
import { FOR_US, TASK } from '../../minigames/wheel/words';
import type { HeistGame } from './game';

export const wheel: HeistGame = {
  name: 'wheel',
  isItsOwn: true,
  who: 'dachshund',
  harder: [[1], [2], [3]],
  *place({ dressed }, { room, round, beat: { kind, where } }) {
    const laid = kind === 'walk' && room === where.room ? wheelIn(dressed, room) : undefined;
    return laid && { par: PAR, task: TASK, laid: { ...laid, round }, opens: { words: FOR_US, at: laid.gate } };
  },
};
