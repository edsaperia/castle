// How the parts are drawn that water goes through or turns (docs/MACHINES.md): `drawn.ts` has these in its list.
import * as THREE from 'three';
import type { Part } from '../../machines/machine';
import { addCopper, gooseHead, ROUND_EDGE } from '../../props/copperWork';
import { basinWater } from '../../props/garden';
import { handWheel, MILL, millstones, pitWheel, sackHoist, uprightShaft, type Turning } from '../../props/millWorks';
import { Parts } from '../../props/parts';
import { stillWater } from '../../props/water';
import { lit, pipePanel, pouringGoose, sluice, tank, uprightPipe, waterWheel } from '../../props/waterWorks';
import { BANK, LARGE_RIVER } from '../../terrain/channel';
import type { CastleMaterials } from '../castleMaterials';
import { flowOf } from '../../minigames/pipes/course';
import type { MachineRun } from '../../machines/run';
import type { DrawnPart } from './drawn';
import { pipeWallOf } from './pipeWall';
import type { FloorPlan } from '../../floorplan/floorPlan';
import { STANDING_WATER, wetCells } from '../wetCellar';

type DrawWet = (part: Part, materials: CastleMaterials, plan?: FloorPlan) => DrawnPart;

/** The goose on a fountain, as a share of its basin's width. */
const GOOSE_HIGH = 0.36;
/** With no water coming, its basin is lower by this share of its width. */
const DRAINS = 0.1;
/** How deep below a wheel's axle the bed of a large river is. */
const depthUnder = ({ at }: Part) => at.y + BANK.river + LARGE_RIVER.water;

function fountain({ size }: Part, materials: CastleMaterials): DrawnPart {
  // A copper goose stands on its ball and sings the water out.
  const [goose, foot] = [gooseHead(size * GOOSE_HIGH, true), size * 0.385];
  const statue = new Parts(materials.library);
  for (const shape of goose.shapes) addCopper(statue, materials.library, shape.translate(0, foot, 0), (x, y) => 0.9 - (y - foot) / (size * 0.09) + 0.3 * Math.sin(x * 90 + y * 40), ROUND_EDGE);
  const { lies, falling } = basinWater(size, [size * 0.008, foot + goose.beak.y]);
  falling.translate(goose.beak.x, 0, 0);
  const [object, falls] = [new THREE.Group(), new THREE.Mesh(lit(falling, 1), materials.get('Water'))];
  const pool = new THREE.Mesh(lit(lies, 1), materials.get('Water'));
  object.add(statue.build('Goose'), pool, falls);
  // It rises as the water comes, and sinks back into its basin.
  return { object, show(moved) { pool.position.y = (moved - 1) * size * DRAINS; falls.visible = moved > 0.02; falls.scale.set(0.35 + 0.65 * moved, 0.45 + 0.55 * moved, 0.35 + 0.65 * moved); } };
}

/** Water that stands in a cellar and on its stair, level from wall to wall, and goes down and comes up. */
function standing({ at, size }: Part, plan: FloorPlan): DrawnPart {
  const corners = wetCells(plan).flatMap((outline) => outline.slice(2).flatMap((p, i) => [outline[0], outline[i + 1], p]));
  const shape = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap(([x, y]) => [x - at.x, 0, -y - at.z]), 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(corners.flatMap(() => [0, 1, 0]), 3)).setAttribute('uv', new THREE.Float32BufferAttribute(corners.flat(), 2));
  const { material, drift } = stillWater();
  const [object, water] = [new THREE.Group(), new THREE.Mesh(lit(shape, 1), material)];
  object.add(water);
  let seconds = 0;
  return {
    object,
    // Its ripples go on while it stands.
    follows: (run) => `${run.movedOf(STANDING_WATER).toFixed(4)} ${(seconds = performance.now() / 1000).toFixed(1)}`,
    show(moved) { drift(seconds); water.position.y = moved * size; water.visible = moved > 0.005; },
  };
}

export const WATER_PARTS = {
  'water wheel': (part, { library }) => {
    const { object, turning } = waterWheel(library, part.size, depthUnder(part));
    return { object, show(moved) { turning.rotation.x = moved; } };
  },
  sluice: ({ size }, { library }) => { const { object, lift } = sluice(library, size); return { object, show: lift }; },
  basin(part, materials, plan) {
    if (part.what === STANDING_WATER) return standing(part, plan!);
    const { size } = part;
    const { object, fill } = tank(materials.library, size, materials.get('Water')); return { object, show: fill };
  },
  pipe(part, { library }) {
    if (part.what !== 'panel') return { object: uprightPipe(library, part.size) };
    const own = pipeWallOf(part);
    const { object, lay, show } = pipePanel(library, [own.course.outlets.fountain, own.course.outlets.goose], part.at.y);
    let laid: typeof own.course | undefined;
    const isWet = (run: MachineRun) => run.stateOf(part.id) === 'going';
    return {
      object,
      follows: (run) => `${own.course.round} ${own.course.seed} ${own.shown.join()} ${own.filled} ${isWet(run)}`,
      show(_, run) {
        if (laid !== own.course) lay((laid = own.course).pieces);
        show(own.shown, new Set(isWet(run) ? flowOf(own.course, own.turns).squares.slice(0, own.filled) : []));
      },
    };
  },
} as const satisfies Record<string, DrawWet>;

/** What water works, by its name. */
export const WATER_WORKS: Readonly<Record<string, DrawWet | undefined>> = { fountain, goose: ({ size }, { library }) => { const { object, pour } = pouringGoose(library, size); return { object, show: pour }; } };

const shown = ({ object, turn }: Turning): DrawnPart => ({ object, show: turn });
/** What is in a mill, by its name, whatever kind of part it is. */
export const MILL_PARTS: Readonly<Record<string, DrawWet | undefined>> = {
  'pit wheel': ({ size }, { library }) => shown(pitWheel(library, size)),
  'mill shaft': ({ size }, { library }) => shown(uprightShaft(library, size)),
  'hand wheel': ({ size }, { library }) => shown(handWheel(library, size, MILL.hand.high)),
  millstones: ({ size }, { library }) => shown(millstones(library, size)),
  'sack hoist'({ size }, { library }) {
    const { object, turn, bare } = sackHoist(library, size);
    return { object, follows: (run) => `${run.movedOf('sack hoist')} ${run.isBare('sack hoist')}`, show(moved, run) { bare(run.isBare('sack hoist')); turn(moved); } };
  },
};
