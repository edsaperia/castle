// Where a minigame draws: the castle's view hands each castle's stage over through the `minigames` feature, and the
// minigame being played draws into the latest. While none is, nothing is there.
import type * as THREE from 'three';
import type { CarriedUniforms } from '../castle/carriedLight';
import type { LooseLeaf } from '../castle/looseLeaf';
import type { DoorPart } from '../castle/doors';
import type { MaterialLibrary } from '../materials/library';

export interface MinigameStage {
  readonly group: THREE.Group;
  readonly carried: CarriedUniforms;
  /** Makes a leaf of one of the castle's doors that can be swung, lit as in a room. */
  leaf(door: DoorPart, room: string): LooseLeaf | undefined;
  /** The castle's own materials, for what is to look like its stone. */
  readonly library?: MaterialLibrary;
}

let latest: MinigameStage | undefined;
export const minigameStage = {
  get latest() { return latest; },
  set(stage: MinigameStage | undefined) { latest = stage; },
};
