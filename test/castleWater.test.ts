import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { placeByHand } from '../src/castle/features/machines';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import type { Machine } from '../src/machines/machine';
import { LOUD, underMachines } from '../src/machines/cover';
import { createMachineEars } from '../src/machines/ears';
import { openAgain, setMachinesInPlay } from '../src/machines/live';
import { wheelHolds } from '../src/castle/machines/wheelHolds';
import { effort } from '../src/minigames/climb/holds';
import { LEAP } from '../src/minigames/climb/measures';
import type { MaterialLibrary } from '../src/materials/library';
import { waterWheel } from '../src/props/waterWorks';
import { startMachine } from '../src/machines/run';
import { metres } from '../src/scale';
import { toHear } from '../src/castle/toHear';
import { firstCastleInHooks } from './helpers/firstCastle';

/** The first castle of the campaign's that has a machine, as its heist has it. */
const inHooks = (id: string, machine: string, part: string, done: (castle: DressedCastle) => void) =>
  firstCastleInHooks({ what: `the ${machine} with its ${part}`, id, has: ({ plan, dressed: own }) => { const dressed = own ?? dressCastle(plan); return dressed.machines[0]?.name === machine && dressed.machines[0].parts.some((one) => one.id === part) ? dressed : undefined; } }, done);
const partOf = ({ parts }: Machine, id: string) => parts.find((part) => part.id === id)!;

describe('the waterworks of Goosemere', () => {
  let castle: DressedCastle;
  inHooks('goosemere', 'waterworks', 'panel', (made) => { castle = made; });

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
  inHooks('bearbridge', 'mill', 'sack hoist', (made) => { castle = made; });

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

  it('hides a noise near its stones, and none further off, until the sluice is shut', () => {
    const run = startMachine(castle.machines[0]);
    const own = {};
    setMachinesInPlay(own, [run]);
    const { x, y, z } = partOf(castle.machines[0], 'millstones').at;
    const crash = (away: number) => underMachines(own, { at: { x: x + metres(away), y, z }, carries: 8 }).carries;
    const hidden = 8 * LOUD.millstones!.carries;
    expect([crash(1), crash(13)]).toEqual([hidden, hidden]);
    expect(crash(30)).toBe(8);
    run.fail('sluice', 'shut');
    run.tick(6);
    expect(crash(1)).toBe(8);
    run.mend('sluice');
    run.tick(8);
    expect(crash(1)).toBe(hidden);
    setMachinesInPlay(own, undefined);
  });

  it('clacks, groans and splashes while it goes, and is silent once the sluice is shut', () => {
    const run = startMachine(castle.machines[0]);
    const ears = createMachineEars([run]);
    const heardIn = (seconds: number) => Array.from({ length: seconds * 20 }, () => { run.tick(0.05); return ears(); }).flat();
    // The wheel's splash, and not a fountain in the garden, which a castle can have as well, nor the water of its cellar as that runs off.
    const { waters: { fountain }, stones } = toHear({ ...castle, dressed: castle, onLand: {}, waters: { river: [], still: [], sea: [] } } as never, { hour: 12, season: 'summer', weather: 'clear' }, [run]);
    const wheel = castle.machines[0].parts.find(({ kind }) => kind === 'water wheel')!;
    const splash = fountain.find(({ x, z, loud }) => loud && x === wheel.at.x && z === wheel.at.z)!;
    const loud = () => [splash.loud!(), stones![0].loud!()];
    expect(loud()).toEqual([1, 1]);
    // In 20 s the stones go round 5.9 times, and the wheel 2.2.
    const names = heardIn(20).filter(({ at }) => at !== castle.machines[0].parts.find(({ id }) => id === 'sack hoist')?.at).map(({ name }) => name);
    expect(names.filter((name) => name === 'bow is ready').length).toBeCloseTo(17.8, -0.5);
    expect(names.filter((name) => name === 'rope creaks').length).toBeCloseTo(8.9, -0.5);
    run.fail('sluice', 'shut');
    run.tick(8);
    ears();
    expect(loud()).toEqual([0, 0]);
    expect(heardIn(20)).toEqual([]);
  });

  it('is stopped from inside: the hand wheel lets the sluice down, and all of it is still in two seconds', () => {
    const run = startMachine(castle.machines[0]);
    expect(run.movedOf('hand wheel')).toBe(1);
    run.fail('hand wheel', 'shut');
    run.tick(2);
    expect(['hand wheel', 'sluice'].map(run.movedOf)).toEqual([0, 0]);
    for (const { id, kind } of castle.machines[0].parts) if (kind !== 'drum') { expect(run.stateOf(id), id).toBe('still'); expect(run.speedOf(id), id).toBe(0); }
    // Whoever begins the heist anew finds it going, and nothing else mended.
    const own = {};
    setMachinesInPlay(own, [run]);
    run.fail('pit wheel', 'jammed');
    openAgain(own);
    expect([run.faultOf('hand wheel'), run.faultOf('pit wheel')]).toEqual([undefined, 'jammed']);
    setMachinesInPlay(own, undefined);
  });

  it('is under a timber ceiling, with no pillar of a vault in its frame', () => {
    const stones = partOf(castle.machines[0], 'millstones');
    const wheel = partOf(castle.machines[0], 'wheel');
    // Stone at the height of a table inside the frame, clear of the wall that the axle comes through.
    const [ix, iz] = [stones.at.x - wheel.at.x, stones.at.z - wheel.at.z].map((along) => along / Math.hypot(stones.at.x - wheel.at.x, stones.at.z - wheel.at.z));
    const inFrame = castle.rooms.get(stones.room!)!.flatMap(({ positions }) => Array.from({ length: positions.length / 3 }, (_, k) => [positions[k * 3] - stones.at.x, positions[k * 3 + 1], positions[k * 3 + 2] - stones.at.z]))
      .filter(([x, y, z]) => y > 0.05 && y < 1.4 && Math.abs(x * ix + z * iz) < 0.55 && Math.abs(x * iz - z * ix) < 0.65);
    expect(inFrame).toEqual([]);
  });

  it('has its wheel’s paddles for holds up to the top once it is still, and none while it turns', () => {
    const run = startMachine(castle.machines[0]);
    run.tick(3.3);
    expect(wheelHolds(run)).toEqual([]);
    run.fail('hand wheel', 'shut');
    run.tick(4);
    const wheel = partOf(castle.machines[0], 'wheel');
    const holds = wheelHolds(run);
    for (const side of [-1, 1]) {
      const own = holds.filter((one) => one.side === side);
      expect(own[0].at.y).toBeLessThan(-0.4);
      expect(own.at(-1)!.at.y).toBeGreaterThan(wheel.at.y + wheel.size * 0.8);
      // From each the next is within a plain leap.
      own.slice(1).forEach(({ at }, i) => { const last = own[i].at; expect(effort(Math.hypot(at.x - last.x, at.z - last.z), at.y - last.y)).toBeLessThan(LEAP); });
    }
    // They are where the paddles are drawn.
    const { object, turning } = waterWheel({ get: () => new THREE.MeshBasicMaterial(), span: () => 1 } as unknown as MaterialLibrary, wheel.size, 1);
    turning.rotation.x = run.movedOf('wheel');
    object.position.set(wheel.at.x, wheel.at.y, wheel.at.z);
    object.rotation.y = wheel.yaw;
    object.updateMatrixWorld(true);
    for (const { at, out } of holds) {
      const ray = new THREE.Raycaster(new THREE.Vector3(at.x + out.x, at.y, at.z + out.z), new THREE.Vector3(-out.x, 0, -out.z), 0, 1.02);
      expect(ray.intersectObject(object).length, `${at.y}`).toBeGreaterThan(0);
    }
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
