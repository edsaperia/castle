// Bring a link's key to whoever needs it (links.ts): walk to where the one who has it was left, and from them to the one
// who needs it. Bat does it wherever Bat is one of the crew; the walk stands in for Bat's flight and drop, until Bat's
// courier minigame (Ed, 2026-12-27: "Bat drops things ... to deliver items between characters e.g. keys"). Done once
// the key is in the hands of the one it is for.
import type { BeatKind } from './kind';

export const pass: BeatKind = {
  kind: 'pass',
  fits: () => undefined,
  act: () => 'bring the key',
  isDone: (beat, { handed }) => (handed ?? 0) >= (beat.hand ?? 1),
};
