// Made by `npm run dog-arches` (tools/dogArches/): for each castle and seed in it, the doorways that become arcades so that
// Dog's work lays there (src/heist/dogArches.ts). Don't edit it by hand; make it again after a change to the generator,
// when test/dogArches.test.ts says it is stale.
import type { DogArches } from './dogArches';

export const DOG_ARCHES: readonly DogArches[] = [
  {"castle":"bearbridge","seed":16,"doorways":[{"floor":1,"between":["gap:-13,-1","main:-14,-2"]},{"floor":1,"between":["gap:-15,-3","main:-14,-4"]},{"floor":1,"between":["main:-12,-2","gap:-11,-3"]}]},
  {"castle":"goosemere","seed":13,"doorways":[{"floor":1,"between":["gap:-1,-9","main:0,-10"]},{"floor":1,"between":["main:0,-10","gap:1,-11"]}]},
];
