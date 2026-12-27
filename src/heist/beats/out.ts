// Get out: a beat of the last short round, when the crew leave (rounds.ts). Done on stepping into the room the way out
// ends in: the gate hall, or where that one came in. Never asked of a castle: only made for leaving.
import type { BeatKind } from './kind';

export const out: BeatKind = {
  kind: 'out',
  fits: () => undefined,
  act: () => 'and away',
  isDone: ({ where }, { room }) => room === where.room,
};
