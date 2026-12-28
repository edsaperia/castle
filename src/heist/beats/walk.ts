// Walk to a room: done on stepping into it. The simplest beat there is.
import type { BeatKind } from './kind';

export const walk: BeatKind = {
  kind: 'walk',
  fits: ({ landmark }) => (landmark ? {} : undefined),
  act: ({ landmark }) => `the one with ${landmark}`,
  isDone: ({ where }, { room }) => room === where.room,
};
