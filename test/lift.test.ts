// The lift up Owlscar's stairwell (docs/MACHINES.md, *The lift*), in castles as its heist has them.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { withCarriers, type Carrier } from '../src/castle/carriers';
import { castleSolids, planFor, type Planned } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { carriersIn, moveCarriers } from '../src/castle/machines/lift';
import { liftPlaceOf } from '../src/castle/machines/liftPlace';
import { settle } from '../src/castle/wish';
import { machineRefusals } from '../src/machines/machine';
import { setMachinesInPlay } from '../src/machines/live';
import { startMachine, type MachineRun } from '../src/machines/run';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, STAND_STILL, tick, type Player } from '../src/player/movement';

const TICK = 1 / 60;
const owlscar = (seed: number, more = {}) => planFor(settle({ ...castleNamed('owlscar')!.recipe, ...more }, seed), seed, true);

describe.each([1, 2, 3, 5])('the lift of Owlscar, seed %i', (seed) => {
  let [planned, dressed, level, run, carrier] = [] as unknown as [Planned, DressedCastle, Level, MachineRun, Carrier];
  beforeAll(() => { planned = owlscar(seed); });
  beforeAll(() => { dressed = dressCastle(planned.plan); });
  beforeAll(() => {
    [carrier] = carriersIn(dressed);
    level = withCarriers(createMeshLevel(castleSolids(dressed)), [carrier]);
    run = startMachine(dressed.machines.find(({ name }) => name === 'lift')!);
    setMachinesInPlay(dressed, [run]);
  });
  const middleOf = (cell: string) => { const [x, y] = dressed.storeys.cells.get(cell)!.centre; return { x, z: -y }; };
  const placeOf = () => liftPlaceOf(dressed.storeys.plan)!;

  /** Walks to a place, or stands, for at most so long; the lift goes on with them. */
  function go(player: Player, to: { x: number; z: number } | undefined, seconds: number, see: (now: Player) => void = () => undefined): Player {
    for (let t = 0; t < seconds; t += TICK) {
      if (to && Math.hypot(to.x - player.x, to.z - player.z) < 0.08) break;
      moveCarriers(dressed, player, TICK);
      player = tick(level, to ? { ...player, yaw: Math.atan2(player.x - to.x, player.z - to.z) } : player, to ? { right: 0, forward: 1, fast: false } : STAND_STILL);
      see(player);
    }
    return player;
  }

  it('is a machine as it should be, whose cage, wheel and weight go together', () => {
    expect(machineRefusals(run.machine)).toEqual([]);
    expect(run.machine.parts.map(({ id }) => id)).toEqual(['weight', 'far wheel', 'wheel', 'lift']);
    expect(dressed.lamps.filter(({ room, kind }) => room === run.part('lift').room && kind === 'Chandelier')).toEqual([]);
  });

  it('is walked on to at its foot, goes up through all its storeys, and is walked off by the deck to the topmost landing; and the same down again', () => {
    const { well, foot, deck, shaft } = placeOf();
    const [low, high] = [(well.from - 1) * 2, (well.to - 1) * 2];
    const landing = middleOf(well.landings.at(-1)!);
    let player = go(placePlayer(middleOf(foot).x, low + 0.02, middleOf(foot).z), middleOf(shaft), 6);
    expect(Math.hypot(player.x - middleOf(shaft).x, player.z - middleOf(shaft).z)).toBeLessThan(0.1);
    player = go(player, undefined, 25, ({ standing }) => expect(standing).toBe(true));
    expect(player.y).toBeCloseTo(high, 2);
    expect([run.movedOf('lift'), run.movedOf('weight')]).toEqual([1, 1]);
    player = go(go(player, middleOf(deck), 6), landing, 6);
    expect(Math.hypot(player.x - landing.x, player.z - landing.z)).toBeLessThan(0.1);
    expect(player.y).toBeCloseTo(high, 2);

    player = go(go(player, middleOf(deck), 6), middleOf(shaft), 6);
    player = go(player, undefined, 25, ({ standing }) => expect(standing).toBe(true));
    expect(player.y).toBeCloseTo(low + 0.05, 2);
    player = go(player, middleOf(foot), 6);
    expect(Math.hypot(player.x - middleOf(foot).x, player.z - middleOf(foot).z)).toBeLessThan(0.1);
  });

  it('meets no stone on its way, and nor does its weight', () => {
    const solid = createMeshLevel(castleSolids(dressed));
    const { at, half, rises, along: [ax, az] } = carrier;
    const weight = run.part('weight');
    for (let up = 0.1; up < rises - 0.2; up += 0.25) {
      for (const [u, v] of [[0, 0], [half, 0], [-half, 0], [0, half], [0, -half], [half, half], [-half, half], [half, -half], [-half, -half]]) {
        const [x, z] = [at.x + u * ax - v * az, at.z + u * az + v * ax];
        expect(solid.nearest(x, z, at.y + up, at.y + up + 0.2, 0.005), `${up.toFixed(2)} up, at ${u}, ${v}`).toBeUndefined();
      }
      expect(solid.nearest(weight.at.x, weight.at.z, at.y + up, at.y + up + 0.2, weight.size), `the weight, ${up.toFixed(2)} up`).toBeUndefined();
    }
  });
});

it('is in no castle that does not ask for it, whose stairwell has its chandelier', () => {
  const dressed = dressCastle(owlscar(1, { machine: 'none' }).plan);
  expect([dressed.machines, carriersIn(dressed), liftPlaceOf(dressed.storeys.plan)]).toEqual([[], [], undefined]);
  const well = dressed.storeys.plan.rooms.find(({ kind }) => kind === 'stairwell')!;
  expect(dressed.lamps.filter(({ room, kind }) => room === well.id && kind === 'Chandelier')).toHaveLength(1);
});
