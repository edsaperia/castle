import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { placeByHand } from '../src/castle/features/machines';
import { DECK } from '../src/castle/entranceStone';
import { machineSolids, withGateWorks } from '../src/castle/machines/gateWorks';
import { setMachinesInPlay } from '../src/machines/live';
import { createMeshLevel } from '../src/player/meshLevel';
import { entrancesOf, inFrame, outOfFrame } from '../src/castle/entrances';
import { wheelSpotOf } from '../src/castle/machines/wheelPlace';
import { settle } from '../src/castle/wish';
import { machineRefusals } from '../src/machines/machine';
import { underMachines } from '../src/machines/cover';
import { createMachineEars } from '../src/machines/ears';
import { effectsIn } from '../src/sounds/effects';
import { startMachine } from '../src/machines/run';
import { TREADWHEEL, TREADWHEEL_HIGH } from '../src/props/treadwheel';
import { metres } from '../src/scale';

const houndsmoor = castleNamed('houndsmoor')!.recipe;
/** Its castles, each made once, in a hook of its own. */
const made = new Map<number, DressedCastle>();
const dressed = (seed: number) => made.get(seed)!;
for (const seed of [3, 5, 9]) beforeAll(() => { made.set(seed, dressCastle(planFor(settle(houndsmoor, seed), seed, true).plan)); }, 60_000);
let without: DressedCastle;
beforeAll(() => { without = dressCastle(planFor(settle({ ...houndsmoor, machine: 'none' }, 3), 3, true).plan); }, 60_000);

describe('the treadwheel in the gate hall', () => {
  it.each([3, 5, 9])('stands clear in castle %i, with nothing on it or hanging in its chains', (seed) => {
    const castle = dressed(seed);
    const [machine] = castle.machines;
    expect(machineRefusals(machine)).toEqual([]);
    const spot = wheelSpotOf(castle.storeys)!;
    const wheel = machine.parts.find(({ kind }) => kind === 'treadwheel')!;
    expect(wheel.at.y).toBeCloseTo((spot.floor - 1) * 2 + TREADWHEEL_HIGH);
    // No banner in its cell or before it, up to the wall over the gate.
    const entrance = entrancesOf(castle.storeys.plan)[0];
    for (const { room, at: [x, y] } of castle.cloths.hung) {
      if (room !== spot.room) continue;
      const [along, out] = inFrame(entrance, x, y);
      expect(along * spot.side > -0.3 && along * spot.side < 2 && out > spot.out - 0.3 && out < -0.5, `banner at ${along}, ${out}`).toBe(false);
    }
    // The chain is over everybody's heads wherever they walk by the wall, 2.4 m and more.
    const pulley = machine.parts.find(({ id }) => id === 'high pulley')!;
    const share = 0.5;
    expect(pulley.to!.y + (pulley.at.y - pulley.to!.y) * share).toBeGreaterThan(metres(2.4));
  });

  it('winds the bridge down and the portcullis up, one after another, once the wheel goes', () => {
    const run = startMachine(dressed(3).machines[0]);
    run.fail('wheel', 'jammed');
    for (let t = 0; t < 5; t += 0.05) run.tick(0.05);
    expect(run.stateOf('drum')).toBe('still');
    run.mend('wheel');
    const began = run.happenings.length;
    for (let t = 0; t < 5; t += 0.05) run.tick(0.05);
    expect(run.happenings.slice(began).filter(({ kind }) => kind === 'goes').map(({ part }) => part).slice(0, 3)).toEqual(['wheel', 'drum', 'high pulley']);
    expect(run.stateOf('drawbridge')).toBe('going');
  });

  it('is heard: the wheel and its steps all along, the chain and the bridge while they go, and the catch once they are there', () => {
    const { machines: [machine] } = dressed(3);
    // As one would find it with the gate shut: everything that has ends is at its first.
    const shut = { ...machine, parts: machine.parts.map((part) => (part.ends ? { ...part, starts: 0 } : part)) };
    const run = startMachine(shut);
    const ears = createMachineEars([run]);
    const during = (seconds: number) => { const heard: string[] = []; for (let t = 0; t < seconds; t += 1 / 60) { run.tick(1 / 60); heard.push(...ears().map(({ name }) => name)); } return heard; };
    const count = (all: string[], name: string) => all.filter((one) => one === name).length;
    const winding = during(7.5);
    expect(run.movedOf('drawbridge')).toBeLessThan(1);
    // A brisk walk is two steps a second, and nearly.
    expect(count(winding, 'step on wood')).toBeGreaterThan(11);
    expect(count(winding, 'step on wood')).toBeLessThan(17);
    expect(count(winding, 'board creaks')).toBeGreaterThanOrEqual(2);
    expect(count(winding, 'armour clinks')).toBeGreaterThan(9);
    expect(count(winding, 'rope creaks')).toBeGreaterThan(3);
    expect(count(winding, 'sack lands')).toBe(0);
    const landing = during(2.5);
    expect(count(landing, 'sack lands')).toBe(1);
    const after = during(9);
    expect(run.speedOf('drum')).toBe(0);
    expect(new Set(after)).toEqual(new Set(['step on wood', 'board creaks', 'bow is ready']));
    // Every sound of it is made where there are machines, or always.
    for (const name of [...winding, ...landing, ...after]) expect([...effectsIn('machines'), ...effectsIn('always')], name).toContain(name);
  });

  it('hides half of a noise near it, while it turns', () => {
    const castle = dressed(3);
    const run = startMachine(castle.machines[0]);
    setMachinesInPlay(castle, [run]);
    const { at } = run.part('wheel');
    const near = { at: { ...at, x: at.x + metres(4) }, carries: 8 };
    const far = { at: { ...at, x: at.x + metres(20) }, carries: 8 };
    expect([underMachines(castle, near).carries, underMachines(castle, far).carries]).toEqual([4, 8]);
    run.fail('wheel', 'jammed');
    for (let t = 0; t < 2; t += 0.05) run.tick(0.05);
    expect(underMachines(castle, near).carries).toBe(8);
    setMachinesInPlay(castle, undefined);
  });

  it('is in none that does not ask for it', () => {
    expect(without.machines).toEqual([]);
  });

  it('shuts the gate and lets the bridge be walked, as far as the machine has them', () => {
    const castle = dressed(3);
    const { plan } = castle;
    const level = withGateWorks(createMeshLevel(machineSolids(castle.machines)), castle, plan);
    const run = startMachine(castle.machines[0]);
    let down = 1;
    run.movedOf = () => down;
    setMachinesInPlay(castle, [run]);
    const entrance = entrancesOf(plan)[0];
    const at = (out: number) => { const [x, y] = outOfFrame(entrance, 0, out); return [x, -y] as const; };
    const isShut = (out: number) => level.nearest(...at(out), 0.15, 0.9, 0.2) !== undefined;
    const { from, lands } = entrance.bridge!;
    const passage = entrance.gatehouse!.passage.length;
    // Down and up: the deck is under one's feet, and nothing is in the way.
    expect(level.surfaceBelow(...at((from + lands) / 2), 1, -1)).toBeCloseTo(DECK);
    for (const out of [0, passage - 0.38, (from + lands) / 2]) expect(isShut(out), `${out} open`).toBe(false);
    for (down of [0, 0.5]) for (const out of [0, passage - 0.38, (from + lands) / 2]) expect(isShut(out), `${out} at ${down}`).toBe(true);
    setMachinesInPlay(castle, undefined);
  });

  it('is seen to move in a castle whose objects are kept where they were built', () => {
    const [room, wheel, spoke] = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
    room.position.x = 5;
    spoke.position.y = 1;
    room.add(wheel.add(spoke));
    room.updateMatrixWorld(true);
    room.traverse((one) => { one.matrixAutoUpdate = one.matrixWorldAutoUpdate = false; });
    wheel.rotation.x = Math.PI / 2;
    placeByHand(wheel);
    const { x, y, z } = new THREE.Vector3().setFromMatrixPosition(spoke.matrixWorld);
    expect([x, y, z].map((n) => Math.round(n * 1000) / 1000 + 0)).toEqual([5, 0, 1]);
  });

  it('has room over the head of whoever walks in it', () => {
    expect(TREADWHEEL.floor * 2).toBeGreaterThan(2.4);
  });
});
