// Take a link's key from its nail (links.ts): walk to the room it hangs in, and up to it by the door. Done once it is in
// the player's hands, or, where the same scene takes it on to whoever needs it, once it is in theirs. Never asked of a
// castle: made only for a link, as a stand-in until Mouse's lock and Bat's courier minigame.
import type { BeatKind } from './kind';

export const key: BeatKind = {
  kind: 'key',
  fits: () => undefined,
  act: () => 'take the key',
  isDone: (beat, { handed }) => (handed ?? 0) >= (beat.hand ?? 1),
};
