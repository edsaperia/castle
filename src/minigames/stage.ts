// Where a minigame draws: the castle's view hands each castle's stage over through the `minigames` feature, and the
// minigame being played draws into the latest. While none is, nothing is there.
import type * as THREE from 'three';
import type { CarriedUniforms } from '../castle/carriedLight';

export interface MinigameStage { readonly group: THREE.Group; readonly carried: CarriedUniforms }

let latest: MinigameStage | undefined;
export const minigameStage = {
  get latest() { return latest; },
  set(stage: MinigameStage | undefined) { latest = stage; },
};
