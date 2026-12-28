// How each kind of part is drawn: one line for each kind here, and its shape in `src/props/`. A kind with no line is not
// drawn: what a machine works draws itself, by how far that has moved (docs/MACHINES.md).
import * as THREE from 'three';
import type { Vec } from '../../clatter/clatter';
import type { Part, PartKind } from '../../machines/machine';
import type { MachineRun } from '../../machines/run';
import { chain } from '../../props/chain';
import { clockDial, clockHand, clockShelf, cog, drum, METAL, pendulum, pulley as sheave, pulleyFork, rope, shaft, starPlate, tinted, weight } from '../../props/machineParts';
import { CHAIN_DRAWN, chainDrum, pulley, treadwheel } from '../../props/treadwheel';
import { metres } from '../../scale';
import { SPIT } from '../../spitMeasures';
import { liftCage } from '../../props/liftCage';
import { portcullis } from '../../props/doors';
import { drawbridge } from '../../props/drawbridge';
import { fitPortcullis } from '../../doorFitting';
import type { FloorPlan } from '../../floorplan/floorPlan';
import type { CastleMaterials } from '../castleMaterials';
import { DECK } from '../entranceStone';
import { TRAIN } from './clockTrain';
import { SPIT_PARTS, SPIT_WORKS } from './drawnSpit';
import { train } from './drawnTrain';
import { MILL_PARTS, WATER_PARTS, WATER_WORKS } from './drawnWater';
import { DECK as PLANKS, POST } from '../drawnBridges';
import { archOf, bridgeOf } from './gateWorks';
import { LIFT, weightAt } from './lift';
import { entersAt, liftPlaceOf } from './liftPlace';
import { smoke } from './smoke';

export interface DrawnPart {
  /** About the part's own middle, its axle along z where its `yaw` is 0. */
  readonly object: THREE.Object3D;
  /** Only while it can be seen, and moves: how far it has moved. */
  show?(moved: number, run: MachineRun): void;
  /** For one that looks otherwise when something besides its own movement changes: that, to be compared with the last. */
  follows?(run: MachineRun): unknown;
}
export type DrawPart = (part: Part, materials: CastleMaterials, plan: FloorPlan) => DrawnPart | undefined;

/** What cogs, weights and a clock's face are made of: their colours are in the corners. */
export const WORKED = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide });
/** A place of another part's, as a part drawn about its own middle has it. */
export const seenFrom = ({ at, yaw }: Part, { x, y, z }: Vec) => new THREE.Vector3(x - at.x, y - at.y, z - at.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);

const mesh = (geometry: THREE.BufferGeometry, to?: THREE.Object3D): THREE.Mesh => {
  const own = new THREE.Mesh(geometry, WORKED);
  own.castShadow = own.receiveShadow = true;
  to?.add(own);
  return own;
};
/** What turns about its own axle, in a group that stands the way it faces. */
function turning(geometry: THREE.BufferGeometry, stand?: (object: THREE.Group) => void): DrawnPart {
  const object = new THREE.Group();
  const own = mesh(geometry, object);
  stand?.(object);
  return { object, show(moved) { own.rotation.z = moved; } };
}
/** An axle that is `upright`, or lies on its side as the rest do. */
const upright = ({ what }: Part) => (object: THREE.Group) => { if (what === 'upright') object.rotation.set(-Math.PI / 2, 0, 0, 'YXZ'); };

/** A pendulum swings so far to each side, in radians. */
const SWING = 0.085;

export const DRAWN: { readonly [Kind in PartKind]?: DrawPart } = {
  ...WATER_PARTS,
  cog: (part, materials, plan) => (part.what === TRAIN.what ? train(part, materials, plan) : part.what === TRAIN.drive ? undefined : (MILL_PARTS[part.what ?? ''] ?? SPIT_PARTS[part.what ?? ''])?.(part, materials) ?? turning(cog(part.size, part.what === 'steel' ? METAL.steel : METAL.brass, part.reach), upright(part))),
  shaft: (part, materials) => MILL_PARTS[part.what ?? '']?.(part, materials) ?? turning(shaft(part.size), upright(part)),

  /** For a rope, with that running up from it, `reach` high; or a treadwheel's, for a chain, whose top goes the way `to` is. */
  drum(part, materials) {
    const { library } = materials;
    const { size, what, reach = 0 } = part;
    const inMill = MILL_PARTS[what ?? '']?.(part, materials);
    if (inMill) return inMill;
    if (what === 'chain') {
      const { object, turn } = chainDrum(library);
      const way = part.to && seenFrom(part, part.to).z < 0 ? -1 : 1;
      return { object, show: (moved) => turn((way * moved * CHAIN_DRAWN) / size) };
    }
    if (what !== 'rope') return undefined;
    const own = turning(drum(size, metres(0.2)));
    if (reach) {
      const line = mesh(rope(), own.object);
      line.position.set(size, reach, 0);
      line.scale.y = reach;
    }
    return own;
  },

  /** With the chain that comes to it, or the chain alone; or for a rope, on an arm from the wall behind it, `reach` long. */
  pulley(part, materials) {
    const { library } = materials;
    const belt = SPIT_PARTS[part.what ?? ''];
    if (belt) return belt(part, materials);
    if (part.what === 'rope') {
      const own = turning(sheave(part.size));
      mesh(pulleyFork(part.size, part.reach ?? 0), own.object);
      return own;
    }
    const object = new THREE.Group();
    const wheel = part.what === 'chain' ? undefined : pulley(library, part.size);
    if (wheel) object.add(wheel.object);
    const comes = part.to && chain(library.get('Wrought iron'), seenFrom(part, part.to), new THREE.Vector3());
    if (comes) object.add(comes.object);
    return { object, show(moved) { wheel?.turn((moved * CHAIN_DRAWN) / part.size); comes?.draw(moved * CHAIN_DRAWN); } };
  },

  /** It goes down by its `reach`, on a rope from where it began. */
  weight({ size, reach = 0 }) {
    const object = new THREE.Group();
    const [own, line] = [mesh(weight(size), object), mesh(rope(), object)];
    return { object, show(moved) { own.position.y = -metres(0.3) - moved * reach; line.scale.y = metres(0.3) + moved * reach; } };
  },

  pendulum: ({ size }) => {
    const object = new THREE.Group();
    const own = mesh(pendulum(size), object);
    return { object, show(moved) { own.rotation.z = Math.sin(moved) * SWING; } };
  },

  /** A clock's face with its two hands, which have moved so many hours. */
  hands({ size, what }) {
    const object = new THREE.Group();
    const isStars = what === 'stars';
    mesh(clockDial(size, isStars), object);
    // Once round in twelve hours, as the hour's hand goes: the stars that are up are at the top.
    const stars = isStars ? mesh(starPlate(size * 0.6), object) : undefined;
    const [hour, minute] = [0.52, 0.8].map((long, k) => { const hand = mesh(clockHand(size * long, k === 0, isStars ? METAL.gilt : METAL.ink), object); hand.position.z = metres(0.125 + 0.03 * k); return hand; });
    return { object, show(moved) { hour.rotation.z = (-moved * Math.PI) / 6; if (stars) stars.rotation.z = hour.rotation.z; minute.rotation.z = -moved * 2 * Math.PI; } };
  },

  flue: (part) => smoke(part),
  lever(part, materials) {
    const own = SPIT_PARTS.lever!(part, materials);
    // In the open it has a post of its own, from the floor to a little over it.
    if (part.what === 'on a post') mesh(tinted(new THREE.BoxGeometry(POST.half * 2, POST.high, POST.half * 2).translate(0, POST.high / 2 - metres(SPIT.lever.up), -POST.half), METAL.oak), own.object);
    return own;
  },
  /** The bells of a tower are the tower's own (`bells.ts`). */
  bell: (part, materials) => (part.what === 'hung' ? SPIT_PARTS.bell!(part, materials) : undefined),

  treadwheel: (_, { library }) => { const { object, turn } = treadwheel(library); return { object, show: turn }; },
  works(part, materials, plan) {
    const { library } = materials;
    const wet = MILL_PARTS[part.what ?? ''] ?? WATER_WORKS[part.what ?? ''] ?? SPIT_WORKS[part.what ?? ''];
    if (wet) return wet(part, materials);
    if (part.what === 'shelf') return { object: mesh(clockShelf(part.size, part.reach!, metres(0.05))) };
    if (part.what === 'lift') {
      const enters = entersAt(liftPlaceOf(plan)!);
      const cage = liftCage(library, { half: part.size, enters, rises: part.reach!, over: part.to!.y - part.at.y, weight: { side: weightAt(enters), far: LIFT.hangs }, wheel: LIFT.wheel });
      return { object: cage.object, show: cage.show };
    }
    if (part.what === 'bridge leaf') return drawbridge(library, { halfWidth: 0.7, long: part.size, deck: -PLANKS.under, chains: { aside: 0.77, high: 1 }, hangs: true });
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
};
