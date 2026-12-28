// Get out: a beat of the last short round, when the crew leave (rounds.ts). Done on stepping into the room the way out
// ends in: the gate hall, or where that one came in; or, down the long shot's rope, once the ride down is over. Never asked
// of a castle: only made for leaving.
import type { BeatKind } from './kind';

export const out: BeatKind = {
  kind: 'out',
  fits: () => undefined,
  act: () => 'and away',
  // Down the long shot's rope, it is done once the ride down is over, out on the far bank (zipLine.ts).
  isDone: ({ where, game }, { room, isGameOver }) => (game?.name === 'longshot' ? isGameOver === true : room === where.room),
};
