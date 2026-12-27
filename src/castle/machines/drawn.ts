// How each kind of part is drawn: one line for each kind here, and its shape in `src/props/`. A kind with no line is not
// drawn: what a machine works draws itself, by how far that has moved (docs/MACHINES.md).
import * as THREE from 'three';
import type { Vec } from '../../clatter/clatter';
import { fitPortcullis } from '../../doorFitting';
import type { FloorPlan } from '../../floorplan/floorPlan';
import type { Part, PartKind } from '../../machines/machine';
import { chain } from '../../props/chain';
import { addCopper, gooseHead, ROUND_EDGE } from '../../props/copperWork';
import { portcullis } from '../../props/doors';
import { drawbridge } from '../../props/drawbridge';
import { basinWater } from '../../props/garden';
import { millstones, pitWheel, sackHoist, uprightShaft, type Turning } from '../../props/millWorks';
import { Parts } from '../../props/parts';
import { pulley, treadwheel } from '../../props/treadwheel';
import { lit, pipePanel, sluice, tank, uprightPipe, waterWheel } from '../../props/waterWorks';
import { BANK, LARGE_RIVER } from '../../terrain/channel';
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

/** The goose on a fountain, as a share of its basin's width. */
const GOOSE_HIGH = 0.36;
/** How deep below a wheel's axle the bed of a large river is. */
const depthUnder = ({ at }: Part) => at.y + BANK.river + LARGE_RIVER.water;

/** A place of another part's, as a part drawn about its own middle has it. */
const seenFrom = ({ at, yaw }: Part, { x, y, z }: Vec) => new THREE.Vector3(x - at.x, y - at.y, z - at.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);

function fountain({ size }: Part, materials: CastleMaterials): DrawnPart {
  // A copper goose stands on its ball and sings the water out.
  const [goose, foot] = [gooseHead(size * GOOSE_HIGH, true), size * 0.385];
  const statue = new Parts(materials.library);
  for (const shape of goose.shapes) addCopper(statue, materials.library, shape.translate(0, foot, 0), (x, y) => 0.9 - (y - foot) / (size * 0.09) + 0.3 * Math.sin(x * 90 + y * 40), ROUND_EDGE);
  const { lies, falling } = basinWater(size, [size * 0.008, foot + goose.beak.y]);
  falling.translate(goose.beak.x, 0, 0);
  const [object, falls] = [new THREE.Group(), new THREE.Mesh(lit(falling, 1), materials.get('Water'))];
  object.add(statue.build('Goose'), new THREE.Mesh(lit(lies, 1), materials.get('Water')), falls);
  // It rises as the water comes, and sinks back into its basin.
  return { object, show(moved) { falls.visible = moved > 0.02; falls.scale.set(0.35 + 0.65 * moved, 0.45 + 0.55 * moved, 0.35 + 0.65 * moved); } };
}

const shown = ({ object, turn }: Turning): DrawnPart => ({ object, show: turn });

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
  cog: ({ what, size }, { library }) => (what === 'pit wheel' ? shown(pitWheel(library, size)) : undefined),
  shaft: ({ what, size }, { library }) => (what === 'upright' ? shown(uprightShaft(library, size)) : undefined),
  treadwheel: (_, { library }) => { const { object, turn } = treadwheel(library); return { object, show: turn }; },
  works(part, materials, plan) {
    const { library } = materials;
    if (part.what === 'fountain') return fountain(part, materials);
    if (part.what === 'millstones') return shown(millstones(library, part.size));
    if (part.what === 'sack hoist') return shown(sackHoist(library, part.size));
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
