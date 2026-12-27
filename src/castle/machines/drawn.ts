// How each kind of part is drawn: one line for each kind here, and its shape in `src/props/`. A kind with no line is not
// drawn: what a machine works draws itself, by how far that has moved (docs/MACHINES.md).
import * as THREE from 'three';
import type { Vec } from '../../clatter/clatter';
import type { Part, PartKind } from '../../machines/machine';
import { chain } from '../../props/chain';
import { pulley, treadwheel } from '../../props/treadwheel';
import type { CastleMaterials } from '../castleMaterials';

export interface DrawnPart {
  /** About the part's own middle, facing along x where its `yaw` is 0. */
  readonly object: THREE.Object3D;
  /** Only while it can be seen, and moves: how far it has moved. */
  show?(moved: number): void;
}
export type DrawPart = (part: Part, materials: CastleMaterials) => DrawnPart;

/** A place of another part's, as a part drawn about its own middle has it. */
const seenFrom = ({ at, yaw }: Part, { x, y, z }: Vec) => new THREE.Vector3(x - at.x, y - at.y, z - at.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);

export const DRAWN: { readonly [Kind in PartKind]?: DrawPart } = {
  treadwheel: (_, { library }) => { const { object, turn } = treadwheel(library); return { object, show: turn }; },
  // With the chain that comes to it, or the chain alone.
  pulley(part, { library }) {
    const object = new THREE.Group();
    const wheel = part.what === 'chain' ? undefined : pulley(library, part.size);
    if (wheel) object.add(wheel.object);
    const comes = part.to && chain(library.get('Wrought iron'), seenFrom(part, part.to), new THREE.Vector3());
    if (comes) object.add(comes.object);
    return { object, show(moved) { wheel?.turn(moved); comes?.draw(moved * part.size); } };
  },
};
