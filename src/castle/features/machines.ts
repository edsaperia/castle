// The castle's machines (docs/MACHINES.md): laid as it is dressed, going whether or not anybody plays with them, and drawn
// part by part. What they are is in `src/machines/`, and which a castle has in `src/castle/machines/makers.ts`.
import * as THREE from 'three';
import { machineRefusals, type Machine } from '../../machines/machine';
import { setMachinesInPlay } from '../../machines/live';
import { startMachine } from '../../machines/run';
import { lightInRoom } from '../castleLight';
import { feature } from '../feature';
import { DRAWN } from '../machines/drawn';
import { MAKERS, makersOf } from '../machines/makers';

declare module '../feature' {
  interface Made { machines: readonly Machine[] }
}

/** The share of the sky's light on what stands in a room. */
const SKY_SHARE = 0.35;
/** After a longer stop than this, such as a locked phone, they go on from where they were. */
const LONGEST = 0.25;

export const machines = feature({
  name: 'machines',

  make: (castle) => makersOf(castle.plan.recipe.machine).flatMap((maker) => {
    const made = maker.make(castle);
    if (!made) return [];
    const refusals = machineRefusals(made);
    if (refusals.length) throw new Error(refusals.join(' '));
    return [made];
  }),

  view: ({ materials: { light } }) => ({ castle: { dressed }, rooms }) => {
    if (!dressed.machines.length) return {};
    const runs = dressed.machines.map(startMachine);
    const tends = runs.flatMap((run) => MAKERS.find(({ name }) => name === run.machine.name)?.tends?.(run) ?? []);
    setMachinesInPlay(dressed, runs);
    const outside = new THREE.Group();
    outside.name = 'Machines';
    const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide });
    const drawn = runs.flatMap((run) => run.machine.parts.flatMap((part) => {
      const own = DRAWN[part.kind]?.(part, metal);
      if (!own) return [];
      const { at, yaw, room, id } = part;
      own.object.position.set(at.x, at.y, at.z);
      own.object.rotation.set(own.object.rotation.x, yaw, 0, 'YXZ');
      if (room !== null) lightInRoom(own.object, light, dressed.roomNumbers.get(room)!, SKY_SHARE);
      (room === null ? outside : rooms.get(room)!).add(own.object);
      return [{ run, id, room, shown: NaN, ...own }];
    }));
    let seen: { rooms: ReadonlySet<string>; outside: boolean } | undefined;
    let last: number | undefined;
    return {
      outside,
      showFor(now) { seen = { rooms: now.rooms, outside: now.outside }; },
      move(time) {
        const seconds = Math.min(LONGEST, Math.max(0, time - (last ?? time)));
        last = time;
        for (const run of runs) run.tick(seconds);
        for (const tend of tends) tend(seconds);
        for (const one of drawn) {
          const moved = one.run.movedOf(one.id);
          if (!one.show || moved === one.shown || (seen && !(one.room === null ? seen.outside : seen.rooms.has(one.room)))) continue;
          one.shown = moved;
          one.show(moved);
          // The castle's objects stay where they were built, so what does move is put in its place by hand.
          one.object.traverse((part) => part.updateMatrix());
          one.object.parent!.updateWorldMatrix(true, false);
          one.object.updateMatrixWorld(true);
        }
      },
      dispose() {
        setMachinesInPlay(dressed, undefined);
        metal.dispose();
        for (const { object } of drawn) object.traverse((part) => { if (part instanceof THREE.Mesh) part.geometry.dispose(); });
      },
    };
  },
});
