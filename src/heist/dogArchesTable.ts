// Made by `npm run dog-arches` (tools/dogArches/): for each castle and seed in it, the doorways that become arcades so that
// Dog's work lays there (src/heist/dogArches.ts). Don't edit it by hand; make it again after a change to the generator,
// when test/dogArches.test.ts says it is stale.
import type { DogArches } from './dogArches';

export const DOG_ARCHES: readonly DogArches[] = [
  {"castle":"bearbridge","seed":16,"doorways":[{"floor":1,"between":["gap:-13,-1","main:-14,-2"]},{"floor":1,"between":["gap:-15,-3","main:-14,-4"]},{"floor":1,"between":["main:-12,-2","gap:-11,-3"]}]},
  {"castle":"goosemere","seed":2,"doorways":[{"floor":1,"between":["gap:-7,-11","main:-6,-12"]},{"floor":1,"between":["gap:-7,-11","main:-6,-10"]},{"floor":1,"between":["gap:-9,-9","main:-8,-8"]},{"floor":1,"between":["main:-8,-8","gap:-7,-7"]},{"floor":1,"between":["main:-6,-6","gap:-5,-5"]},{"floor":1,"between":["gap:-7,-5","main:-6,-4"]}]},
  {"castle":"goosemere","seed":14,"doorways":[{"floor":3,"between":["gap:1,-5","main:0,-4"]},{"floor":3,"between":["gap:3,-3","main:2,-2"]},{"floor":3,"between":["gap:-1,-5","main:-2,-6"]},{"floor":3,"between":["gap:1,-1","main:0,0"]}]},
];
