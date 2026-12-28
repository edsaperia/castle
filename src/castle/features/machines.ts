// The castle's machines (docs/MACHINES.md): laid as it is dressed, going whether or not anybody plays with them, and drawn
// part by part. What they are is in `src/machines/`, and which a castle has in `src/castle/machines/makers.ts`.
import * as THREE from 'three';
import { machineRefusals, type Machine } from '../../machines/machine';
import { machinesPace, setMachinesInPlay } from '../../machines/live';
import { startMachine } from '../../machines/run';
import { lightInRoom } from '../castleLight';
import { bridgeWorks } from '../drawnBridges';
import { feature } from '../feature';
import { isIndoors } from '../storeys';
import { DRAWN } from '../machines/drawn';
import { machineSolids } from '../machines/gateWorks';
import { burnsByItsFlue } from '../machines/hearthFire';
import { MAKERS, makersOf } from '../machines/makers';

declare module '../feature' {
  interface Made { machines: readonly Machine[] }
}

/** The share of the sky's light on what stands in a room. */
const SKY_SHARE = 0.35;
/** After a longer stop than this, such as a locked phone, they go on from where they were. */
const LONGEST = 0.25;

/** The castle's objects stay where they were built, and Three.js is told to leave them so. What does move is put in its place by hand. */
export function placeByHand(object: THREE.Object3D): void {
  object.traverse((part) => {
    part.updateMatrix();
    if (part.parent) part.matrixWorld.multiplyMatrices(part.parent.matrixWorld, part.matrix);
    else part.matrixWorld.copy(part.matrix);
  });
}

export const machines = feature({
  name: 'machines',

  make: (castle) => {
    const { drawnBridges, storeys } = castle;
    const bridges = drawnBridges.map((bridge) => bridgeWorks(bridge, (id) => isIndoors(storeys.plan.rooms.find((room) => room.id === id))));
    return [...makersOf(castle.plan.recipe.machine).map((maker) => maker.make(castle)), ...bridges].flatMap((made) => {
      if (!made) return [];
      const refusals = machineRefusals(made);
      if (refusals.length) throw new Error(refusals.join(' '));
      return [made];
    });
  },

  solids: machineSolids,

  view: ({ materials }) => ({ castle: { dressed, snuffed }, rooms }) => {
    if (!dressed.machines.length) return {};
    const runs = dressed.machines.map(startMachine);
    const tends = runs.flatMap((run) => MAKERS.find(({ name }) => name === run.machine.name)?.tends?.(run) ?? []).concat(runs.map((run) => burnsByItsFlue(run, snuffed)));
    setMachinesInPlay(dressed, runs);
    const outside = new THREE.Group();
    outside.name = 'Machines';
    const drawn = runs.flatMap((run) => run.machine.parts.flatMap((part) => {
      const own = DRAWN[part.kind]?.(part, materials, dressed.storeys.plan);
      if (!own) return [];
      const { at, yaw, room, id } = part;
      own.object.position.set(at.x, at.y, at.z);
      own.object.rotation.set(own.object.rotation.x, yaw, 0, 'YXZ');
      if (room !== null) lightInRoom(own.object, materials.light, dressed.roomNumbers.get(room)!, SKY_SHARE);
      (room === null ? outside : rooms.get(room)!).add(own.object);
      return [{ run, id, room, shown: undefined as unknown, ...own }];
    }));
    let seen: { rooms: ReadonlySet<string>; outside: boolean } | undefined;
    let last: number | undefined;
    return {
      outside,
      showFor(now) { seen = { rooms: now.rooms, outside: now.outside }; },
      move(time) {
        const seconds = Math.min(LONGEST, Math.max(0, time - (last ?? time))) * machinesPace();
        last = time;
        for (const run of runs) run.tick(seconds);
        for (const tend of tends) tend(seconds);
        for (const one of drawn) {
          const moved = one.run.movedOf(one.id);
          const now = one.follows ? one.follows(one.run) : moved;
          if (!one.show || now === one.shown || (seen && !(one.room === null ? seen.outside : seen.rooms.has(one.room)))) continue;
          one.shown = now;
          one.show(moved, one.run);
          placeByHand(one.object);
        }
      },
      dispose() {
        setMachinesInPlay(dressed, undefined);
        for (const { object } of drawn) object.traverse((part) => { if (part instanceof THREE.Mesh) part.geometry.dispose(); });
      },
    };
  },
});
