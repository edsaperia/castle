// The guard who goes to see why his wheel has stopped, in a heist: in place of Dog's own walk in it (wheel.ts), where there is
// room for her behind it.
import { hasRoom } from '../../minigames/stopped/onPage';
import { PAR } from '../../minigames/stopped/stopped';
import { TASK } from '../../minigames/stopped/words';
import { wheelIn } from '../../minigames/wheel/onPage';
import { FOR_US } from '../../minigames/wheel/words';
import type { HeistGame } from './game';

export const stopped: HeistGame = {
  name: 'stopped',
  isItsOwn: true,
  who: 'dachshund',
  harder: [[1], [2], [3]],
  *place(castle, { room, round, seed, beat: { kind, where } }) {
    const laid = kind === 'walk' && room === where.room ? wheelIn(castle.dressed, room) : undefined;
    return laid && hasRoom(castle, laid) ? { par: PAR, task: TASK, laid: { ...laid, round, seed }, opens: { words: FOR_US, at: laid.gate } } : undefined;
  },
};
