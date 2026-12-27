// How each kind of part is drawn: one line for each kind here, and its shape in `src/props/`. A kind with no line is not
// drawn: what a machine works draws itself, by how far that has moved (docs/MACHINES.md).
import * as THREE from 'three';
import type { Part, PartKind } from '../../machines/machine';
import { basinWater } from '../../props/garden';
import { lit, pipePanel, sluice, tank, uprightPipe, waterWheel } from '../../props/waterWorks';
import { BANK, LARGE_RIVER } from '../../terrain/channel';
import type { CastleMaterials } from '../castleMaterials';

export interface DrawnPart {
  /** About the part's own middle, facing along x where its `yaw` is 0. */
  readonly object: THREE.Object3D;
  /** Only while it can be seen, and moves: how far it has moved. */
  show?(moved: number): void;
}
export type DrawPart = (part: Part, materials: CastleMaterials) => DrawnPart | undefined;

/** How deep below a wheel's axle the bed of a large river is. */
const depthUnder = ({ at }: Part) => at.y + BANK.river + LARGE_RIVER.water;

export const DRAWN: { readonly [Kind in PartKind]?: DrawPart } = {
  'water wheel': (part, { library }) => {
    const { object, turning } = waterWheel(library, part.size, depthUnder(part));
    return { object, show(moved) { turning.rotation.x = moved; } };
  },
  sluice: ({ size }, { library }) => { const { object, lift } = sluice(library, size); return { object, show: lift }; },
  basin: ({ size }, materials) => { const { object, fill } = tank(materials.library, size, materials.get('Water')); return { object, show: fill }; },
  pipe({ what, size, fault }, { library }) {
    if (what !== 'panel') return { object: uprightPipe(library, size) };
    const { object, piece } = pipePanel(library);
    // It is there once water has run through it.
    return { object, show(moved) { piece.visible = fault !== 'missing' || moved > 0; } };
  },
  works({ what, size }, materials) {
    if (what !== 'fountain') return undefined;
    const { lies, falling } = basinWater(size);
    const [object, falls] = [new THREE.Group(), new THREE.Mesh(lit(falling, 1), materials.get('Water'))];
    object.add(new THREE.Mesh(lit(lies, 1), materials.get('Water')), falls);
    // It rises as the water comes, and sinks back into its basin.
    return { object, show(moved) { falls.visible = moved > 0.02; falls.scale.set(0.35 + 0.65 * moved, 0.45 + 0.55 * moved, 0.35 + 0.65 * moved); } };
  },
};
