// Unbar a door, so that another of the crew can come through it (links.ts): walk up to the door from the side its bar is
// on. Done once the bar is lifted. Never asked of a castle: made only for a link, as a stand-in until Dog's push opens a
// way and Mouse's lock opens a door.
import type { BeatKind } from './kind';

export const unbar: BeatKind = {
  kind: 'unbar',
  fits: () => undefined,
  act: () => 'we unbar the door',
  isDone: (_, { opened }) => opened === true,
};
