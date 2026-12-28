import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { placeByHand } from '../src/castle/features/machines';
import { CASTLES } from '../src/campaign/castles';
import { planFor, type Planned } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import type { Machine } from '../src/machines/machine';
import { startMachine } from '../src/machines/run';

const recipeOf = (id: string) => CASTLES.find((one) => one.id === id)!.recipe;
/** Makes a castle of the campaign as its heist has it, a step in each hook. */
function inHooks(id: string, seed: number, done: (castle: DressedCastle) => void) {
  let planned: Planned;
  beforeAll(() => { planned = planFor(settle(recipeOf(id), seed), seed, true); });
  beforeAll(() => { done(dressCastle(planned.plan)); });
}
const partOf = ({ parts }: Machine, id: string) => parts.find((part) => part.id === id)!;

describe('the waterworks of Goosemere', () => {
  let castle: DressedCastle;
  inHooks('goosemere', 1, (made) => { castle = made; });

  it('come down from a tank to the fountain in the cloister\'s garden, each from the last', () => {
    const [machine] = castle.machines;
    expect(machine.name).toBe('waterworks');
    expect(['pipe down', 'pipe in the walk', 'panel', 'fountain'].map((id) => partOf(machine, id).by)).toEqual([['tank'], ['pipe down'], ['pipe in the walk'], ['panel']]);
    const heights = ['tank', 'pipe down', 'pipe in the walk', 'panel', 'fountain'].map((id) => partOf(machine, id).at.y);
    expect([...heights].sort((a, b) => b - a)).toEqual(heights);
    const [cloister] = castle.plan.cloisters;
    expect(partOf(machine, 'panel').room).toBe(cloister.walk);
    const { x, z } = partOf(machine, 'fountain').at;
    expect(castle.plan.rooms.find(({ id }) => id === cloister.garth)!.cells).toContain(castle.storeys.cellAt(x, -z));
  });

  it('feed the one fountain whose water the garden leaves to them', () => {
    const fed = castle.garden.pieces.filter(({ isFed }) => isFed);
    expect(fed.map(({ model: { kind } }) => kind)).toEqual(['Basin fountain']);
  });

  it('stop at the fountain when a pipe is taken out, and start again when it is put back', () => {
    const run = startMachine(castle.machines[0]);
    expect(run.movedOf('fountain')).toBe(1);
    run.fail('panel', 'missing');
    run.tick(6);
    expect(run.stateOf('fountain')).toBe('still');
    expect(run.movedOf('fountain')).toBe(0);
    run.mend('panel');
    run.tick(8);
    expect(run.movedOf('fountain')).toBe(1);
  });
});

describe('the mill of Bearbridge', () => {
  let castle: DressedCastle;
  inHooks('bearbridge', 2, (made) => { castle = made; });

  it('has its wheel in the river, with nothing but sky over it', () => {
    const { at: { x, y, z }, size } = partOf(castle.machines[0], 'wheel');
    // The river is a unit below the banks: its paddles dip into it, and do not reach the bed, 2.05 down.
    expect(y - size).toBeLessThan(-1.1);
    expect(y - size).toBeGreaterThan(-2.05);
    const cell = castle.storeys.cellAt(x, -z);
    expect(castle.storeys.isOverChannel(cell)).toBe(true);
    for (const floor of [1, 2]) expect(castle.storeys.at(floor, cell)).toBeUndefined();
  });

  it('drives its stones and its hoist from the wheel, part by part, all in one room but the wheel', () => {
    const [machine] = castle.machines;
    expect(['wheel', 'pit wheel', 'upright shaft', 'millstones', 'sack hoist'].map((id) => partOf(machine, id).by)).toEqual([['sluice'], ['wheel'], ['pit wheel'], ['upright shaft'], ['upright shaft']]);
    expect(new Set(['pit wheel', 'upright shaft', 'millstones', 'sack hoist'].map((id) => partOf(machine, id).room)).size).toBe(1);
  });

  it('turns the stones 24 times to 9 of the wheel, as its pegs and staves have it', () => {
    const run = startMachine(castle.machines[0]);
    run.tick(10);
    expect(Math.abs(run.movedOf('millstones') / run.movedOf('wheel'))).toBeCloseTo(24 / 9, 6);
    // Facing in from the wall, it is seen to go the other way round from the wheel, which faces out.
    expect(run.movedOf('pit wheel')).toBeCloseTo(-run.movedOf('wheel'), 6);
  });

  it('has nothing of the furniture where its works are', () => {
    const stones = partOf(castle.machines[0], 'millstones');
    const near = castle.furnishings.pieces.filter(({ room, at: [x, y], block }) => room === stones.room && block && Math.hypot(x - stones.at.x, y + stones.at.z) < 0.75);
    expect(near).toEqual([]);
  });

  it('turns while its sluice is up', () => {
    const run = startMachine(castle.machines[0]);
    expect(run.stateOf('wheel')).toBe('going');
    run.fail('sluice', 'shut');
    run.tick(4);
    for (const id of ['wheel', 'pit wheel', 'millstones', 'sack hoist']) expect(run.speedOf(id), id).toBe(0);
  });
});

describe('what a machine moves', () => {
  it('is seen to move, though the castle keeps its objects where they were built', () => {
    const [room, wheel] = [new THREE.Group(), new THREE.Group()];
    room.position.set(3, 0, 0);
    room.add(wheel);
    room.updateMatrixWorld(true);
    room.traverse((part) => { part.matrixAutoUpdate = part.matrixWorldAutoUpdate = false; });
    wheel.position.set(0, 2, 0);
    placeByHand(wheel);
    expect(new THREE.Vector3().setFromMatrixPosition(wheel.matrixWorld).toArray()).toEqual([3, 2, 0]);
  });
});
