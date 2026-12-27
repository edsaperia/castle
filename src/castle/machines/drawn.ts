// How each kind of part is drawn: one line for each kind here, and its shape in `src/props/`. A kind with no line is not
// drawn: what a machine works draws itself, by how far that has moved (docs/MACHINES.md).
import * as THREE from 'three';
import type { Vec } from '../../clatter/clatter';
import type { Part, PartKind } from '../../machines/machine';
import { chain } from '../../props/chain';
import { pulley, treadwheel } from '../../props/treadwheel';
import { portcullis } from '../../props/doors';
import { drawbridge } from '../../props/drawbridge';
import { fitPortcullis } from '../../doorFitting';
import type { FloorPlan } from '../../floorplan/floorPlan';
import type { CastleMaterials } from '../castleMaterials';
import { DECK } from '../entranceStone';
import { archOf, bridgeOf } from './gateWorks';

export interface DrawnPart {
  /** About the part's own middle, facing along x where its `yaw` is 0. */
  readonly object: THREE.Object3D;
  /** Only while it can be seen, and moves: how far it has moved. */
  show?(moved: number): void;
}
export type DrawPart = (part: Part, materials: CastleMaterials, plan: FloorPlan) => DrawnPart | undefined;

/** A place of another part's, as a part drawn about its own middle has it. */
const seenFrom = ({ at, yaw }: Part, { x, y, z }: Vec) => new THREE.Vector3(x - at.x, y - at.y, z - at.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);

export const DRAWN: { readonly [Kind in PartKind]?: DrawPart } = {
  treadwheel: (_, { library }) => { const { object, turn } = treadwheel(library); return { object, show: turn }; },
  works(part, { library }, plan) {
    if (part.what === 'drawbridge') {
      const { halfWidth, arch } = bridgeOf(plan);
      return drawbridge(library, { halfWidth, long: part.size, deck: DECK, chains: { aside: arch.half + 0.12, high: arch.top + 0.13 } });
    }
    if (part.what !== 'portcullis') return undefined;
    // Up in its arch it is in the stone over it.
    const way = archOf(plan, part);
    const [grating, fit] = [portcullis(library, way), fitPortcullis(way)];
    if (!grating || !fit) return undefined;
    const object = new THREE.Group().add(grating);
    return { object, show(moved) { grating.position.y = moved * fit.raised; } };
  },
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
