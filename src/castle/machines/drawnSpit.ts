// How the parts of a great spit are drawn (docs/MACHINES.md): `drawn.ts` has these in its list.
import * as THREE from 'three';
import { LEVER_LEANS, LEVER_PIN } from '../../machines/levers';
import type { Part } from '../../machines/machine';
import type { MachineRun } from '../../machines/run';
import { chain } from '../../props/chain';
import { rope } from '../../props/machineParts';
import { bellArm, fan, fanEye, hungBell, laidForOne, cheeseWedge, lever, leverBracket, spitRod, waiterCover, waiterShaft, waiterTray } from '../../props/spitWorks';
import { metres } from '../../scale';
import { SPIT } from '../../spitMeasures';
import type { CastleMaterials } from '../castleMaterials';
import { seenFrom, WORKED, type DrawnPart } from './drawn';

/** A belt's links, as a share of the size of a drawbridge's. */
const LINKS = 0.55;

type DrawSpit = (part: Part, materials: CastleMaterials) => DrawnPart;

const mesh = (geometry: THREE.BufferGeometry, to: THREE.Object3D): THREE.Mesh => {
  const own = new THREE.Mesh(geometry, WORKED);
  own.castShadow = own.receiveShadow = true;
  to.add(own);
  return own;
};

/** One with something on it that may be taken off. */
const followed = (id: string) => (run: MachineRun): string => `${run.movedOf(id)} ${run.isBare(id)}`;

/** The storey a waiter is seen in: its tray, and its rope, only while they are there. */
function waiter({ id, reach = 0 }: Part, isAbove: boolean): DrawnPart {
  const { wide, deep, out, low, high, tray } = SPIT.waiter;
  const object = new THREE.Group();
  // Below it goes up to the ceiling.
  const top = isAbove ? metres(high) : reach - metres(0.3);
  mesh(waiterShaft({ wide, deep, high: top / metres(1), low }, out, isAbove), object);
  if (isAbove) mesh(laidForOne({ wide, low, front: deep - out }), object);
  const cover = mesh(waiterCover(), object);
  const [own, line] = [mesh(waiterTray(tray), object), mesh(rope(), object)];
  line.position.y = top;
  return { object, follows: followed(id), show(moved, run) {
    const y = metres(low) + (moved - (isAbove ? 1 : 0)) * reach;
    const [head, isHere] = [y + metres(0.88), isAbove ? y > metres(0.02) : y + metres(0.4) < top];
    own.visible = isHere;
    own.position.y = cover.position.y = y;
    cover.visible = isHere && !run.isBare(id);
    // Above, the rope comes up through the floor until the tray does; below, it goes with the tray.
    const foot = isHere ? head : isAbove ? 0 : top;
    line.visible = top - foot > 0.01;
    line.scale.y = Math.max(0.01, top - foot);
  } };
}

export const SPIT_PARTS: Readonly<Record<string, DrawSpit | undefined>> = {
  fan({ size }) {
    const object = new THREE.Group();
    mesh(fanEye(size), object);
    const own = mesh(fan(size), object);
    return { object, show(moved) { own.rotation.z = moved; } };
  },
  /** Two runs of chain between two wheels, one going and one coming. */
  belt(part, { library }) {
    // The links are small beside the cogs.
    const [object, from] = [new THREE.Group(), seenFrom(part, part.to!).divideScalar(LINKS)];
    object.scale.setScalar(LINKS);
    const aside = new THREE.Vector3(-from.y, from.x, 0).normalize().multiplyScalar(part.size / LINKS);
    const iron = library.get('Wrought iron');
    const [going, coming] = [chain(iron, from.clone().add(aside), aside.clone()), chain(iron, aside.clone().negate(), from.clone().sub(aside))];
    object.add(going.object, coming.object);
    return { object, show(moved) { going.draw((moved * part.size) / LINKS); coming.draw((moved * part.size) / LINKS); } };
  },
  /** The same of hemp, which is seen to go by the wheels at its ends. */
  'rope belt'(part) {
    const [object, from] = [new THREE.Group(), seenFrom(part, part.to!)];
    const aside = new THREE.Vector3(-from.y, from.x, 0).normalize().multiplyScalar(part.size);
    for (const side of [1, -1]) {
      const run = mesh(rope(), object);
      run.position.copy(aside).multiplyScalar(side);
      run.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), from.clone().normalize());
      run.scale.y = from.length();
    }
    return { object };
  },
  lever({ size }) {
    const object = new THREE.Group();
    // On its bracket it leans out, and over towards whoever pulls it.
    mesh(leverBracket(), object);
    const own = mesh(lever(size), object);
    own.position.z = LEVER_PIN;
    return { object, show(moved) { own.rotation.x = LEVER_LEANS.from + moved * (LEVER_LEANS.to - LEVER_LEANS.from); } };
  },
  bell({ size, reach = metres(SPIT.waiter.out) }) {
    const object = new THREE.Group();
    mesh(bellArm(reach), object);
    const own = mesh(hungBell(size), object);
    return { object, show(moved) { own.rotation.z = moved; } };
  },
};

export const SPIT_WORKS: Readonly<Record<string, DrawSpit | undefined>> = {
  spit({ id, size }) {
    const object = new THREE.Group();
    const [own, cheese] = [mesh(spitRod(size), object), mesh(cheeseWedge(), object)];
    return { object, follows: followed(id), show(moved, run) { own.rotation.x = cheese.rotation.x = moved; cheese.visible = !run.isBare(id); } };
  },
  'dumb waiter': (part) => waiter(part, false),
  'hall waiter': (part) => waiter(part, true),
};
