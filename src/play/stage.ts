// Where the prototypes draw: the castle's view hands each castle's stage to them through the `prototypes` feature, and
// the page's prototypes draw into the latest. Nothing is drawn there while they are off.
import type * as THREE from 'three';
import type { CarriedUniforms } from '../castle/carriedLight';
import type { MaterialLibrary } from '../materials/library';

export interface PlayStage {
  /** Drawn always, in the castle being shown. */
  readonly group: THREE.Group;
  readonly library: MaterialLibrary;
  readonly carried: CarriedUniforms;
}

type Painter = (stage: PlayStage, seconds: number) => void;

let latest: PlayStage | undefined;
let painter: Painter | undefined;
let prizeOnStand: { visible: boolean } | undefined;

export const playStage = {
  /** The stage of the castle the view has put together last. */
  get latest() { return latest; },
  set(stage: PlayStage | undefined) { latest = stage; },
  /** The castle's own great prize on its stand, as last drawn: hidden while the prototypes' own is away from it. */
  get prizeOnStand() { return prizeOnStand; },
  standPrize(prize: { visible: boolean } | undefined) { prizeOnStand = prize; },
  /** Who moves what is on the stage before each picture. */
  paintWith(paint: Painter | undefined) { painter = paint; },
  /** Before each picture of the castle whose stage this is. */
  paint(stage: PlayStage, seconds: number) {
    if (stage === latest) painter?.(stage, seconds);
  },
};
