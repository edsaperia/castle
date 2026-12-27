// Made by `npm run dog-arches` (tools/dogArches/): for each castle and seed in it, the doorways that become arcades so that
// Dog's work lays there (src/heist/dogArches.ts). Don't edit it by hand; make it again after a change to the generator,
// when test/dogArches.test.ts says it is stale.
import type { DogArches } from './dogArches';

export const DOG_ARCHES: readonly DogArches[] = [
  {"castle":"goosemere","seed":3,"doorways":[{"floor":1,"between":["main:-8,6","gap:-9,5"]},{"floor":1,"between":["gap:-9,7","main:-10,8"]},{"floor":1,"between":["main:-8,4","gap:-7,3"]}]},
  {"castle":"goosemere","seed":12,"doorways":[{"floor":1,"between":["main:2,-8","gap:1,-7"]},{"floor":1,"between":["gap:3,-9","main:2,-10"]},{"floor":1,"between":["main:0,-8","gap:-1,-9"]}]},
  {"castle":"peacock-bridge","seed":16,"doorways":[{"floor":1,"between":["gap:-13,-1","main:-14,-2"]},{"floor":1,"between":["gap:-15,-3","main:-14,-4"]},{"floor":1,"between":["main:-12,-2","gap:-11,-3"]}]},
];
