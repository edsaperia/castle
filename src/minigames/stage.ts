// Where a minigame draws: the castle's view hands each castle's stage over through the `minigames` feature, and the
// minigame being played draws into the latest. While none is, nothing is there.
import type * as THREE from 'three';
import type { CarriedUniforms } from '../castle/carriedLight';
import type { LooseLeaf } from '../castle/looseLeaf';
import type { DoorPart } from '../castle/doors';
import type { MaterialLibrary } from '../materials/library';

export interface MinigameStage {
  readonly group: THREE.Group;
  /** The castle it is in, for what takes down a door of its own to draw it itself (`src/castle/ownLeaves.ts`). */
  readonly castle?: object;
  readonly carried: CarriedUniforms;
  /** Makes a leaf of one of the castle's doors that can be swung, lit as in a room. */
  leaf(door: DoorPart, room: string): LooseLeaf | undefined;
  /** Lights a material as the castle's furniture is lit at a place in a room. */
  litAt?<Own extends THREE.Material>(material: Own, room: string, at: { readonly x: number; readonly y: number; readonly z: number }): Own;
  /** The castle's own materials, for what is to look like its stone. */
  readonly library?: MaterialLibrary;
  /** The seed that its houses' arms come of, for what hangs with those on it. */
  readonly armsOf?: number;
}

let latest: MinigameStage | undefined;
export const minigameStage = {
  get latest() { return latest; },
  set(stage: MinigameStage | undefined) { latest = stage; },
};
