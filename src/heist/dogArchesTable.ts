// Made by `npm run dog-arches` (tools/dogArches/): for each castle and seed in it, the doorways that become arcades so that
// Dog's work lays there (src/heist/dogArches.ts). Don't edit it by hand; make it again after a change to the generator,
// when test/dogArches.test.ts says it is stale.
import type { DogArches } from './dogArches';

export const DOG_ARCHES: readonly DogArches[] = [
  {"castle":"bearbridge","seed":16,"doorways":[{"floor":1,"between":["gap:-13,-1","main:-14,-2"]},{"floor":1,"between":["gap:-15,-3","main:-14,-4"]},{"floor":1,"between":["main:-12,-2","gap:-11,-3"]}]},
  {"castle":"goosemere","seed":1,"doorways":[{"floor":1,"between":["main:-12,-6","gap:-11,-7"]},{"floor":1,"between":["gap:-13,-5","main:-14,-4"]},{"floor":1,"between":["gap:-13,-3","main:-14,-2"]},{"floor":1,"between":["gap:-9,3","main:-8,4"]},{"floor":1,"between":["gap:-11,-7","main:-10,-6"]}]},
  {"castle":"goosemere","seed":10,"doorways":[{"floor":3,"between":["main:10,6","gap:11,5"]},{"floor":3,"between":["main:10,6","gap:11,7"]},{"floor":3,"between":["main:12,4","gap:11,3"]}]},
];
