// How each kind of part is drawn: one line for each kind here, and its shape in `src/props/`. A kind with no line is not
// drawn: what a machine works draws itself, by how far that has moved (docs/MACHINES.md).
import type * as THREE from 'three';
import type { Part, PartKind } from '../../machines/machine';
import type { CastleMaterials } from '../castleMaterials';

export interface DrawnPart {
  /** About the part's own middle, facing along x where its `yaw` is 0. */
  readonly object: THREE.Object3D;
  /** Only while it can be seen, and moves: how far it has moved. */
  show?(moved: number): void;
}
export type DrawPart = (part: Part, materials: CastleMaterials) => DrawnPart;

export const DRAWN: { readonly [Kind in PartKind]?: DrawPart } = {};
