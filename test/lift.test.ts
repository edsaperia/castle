// The lift up Owlscar's stairwell (docs/MACHINES.md, *The lift*), in castles as its heist has them.
import { beforeAll, describe, expect, it } from 'vitest';
import { withCarriers, type Carrier } from '../src/castle/carriers';
import { castleSolids } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { carriersIn, moveCarriers } from '../src/castle/machines/lift';
import { MAKERS } from '../src/castle/machines/makers';
import { starWallOf } from '../src/castle/machines/starClock';
import { createRideShot, standBeside } from '../src/castle/rideShot';
import { liftPlaceOf } from '../src/castle/machines/liftPlace';
import { machineRefusals } from '../src/machines/machine';
import { setMachinesInPlay } from '../src/machines/live';
import { CLOCK_BELLS, clockAmong, hastenTo, untilItStrikes } from '../src/machines/clock';
import { COVER, carriesUnder } from '../src/machines/cover';
import { createMachineEars } from '../src/machines/ears';
import { teethOf } from '../src/props/machineParts';
import { startMachine, type MachineRun } from '../src/machines/run';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, STAND_STILL, tick, type Player } from '../src/player/movement';
import { askedMachines } from '../src/castle/drawnBridges';
import { firstCastleInHooks } from './helpers/firstCastle';

const TICK = 1 / 60;
/** The first four castles of Owlscar that have it. */
let four: readonly DressedCastle[];
firstCastleInHooks({ what: 'the lift', id: 'owlscar', least: 4, has: ({ plan, dressed: own }) => { const made = own ?? dressCastle(plan); return made.machines.some(({ name }) => name === 'lift') ? made : undefined; } }, (_, __, all) => { four = all; });

describe.each([0, 1, 2, 3])('the lift of Owlscar, in the castle %i after the first that has it', (nth) => {
  let [dressed, level, run, carrier] = [] as unknown as [DressedCastle, Level, MachineRun, Carrier];
  beforeAll(() => {
    dressed = four[nth];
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

  /** Somebody before its door at its foot, once it has come to them. */
  function waitedFor(): Player {
    const { foot, shaft, well } = placeOf();
    const [from, to] = [middleOf(shaft), middleOf(foot)];
    const player = go(placePlayer(from.x + (to.x - from.x) * 0.55, (well.from - 1) * 2 + 0.02, from.z + (to.z - from.z) * 0.55), undefined, 25);
    expect(run.movedOf('lift')).toBe(0);
    return player;
  }

  it('is a machine as it should be, whose cage, wheel and weight go together', () => {
    expect(machineRefusals(run.machine)).toEqual([]);
    expect(run.machine.parts.map(({ id }) => id)).toEqual(['weight', 'far wheel', 'wheel', 'lift']);
    // Its wheels turn under the vault, which is 1.9 over the topmost floor, and over the cage's ring, which is 1.2 over its floor.
    const high = (placeOf().well.to - 1) * 2;
    for (const id of ['far wheel', 'wheel']) {
      const { at, size } = run.part(id);
      expect([at.y + size < high + 1.9, at.y - size > high + 1.25]).toEqual([true, true]);
    }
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

  it.each([0.3, 0.5, 2])('takes whoever stands on it with it on a page that draws one picture in %s s', (picture) => {
    const { shaft, well } = placeOf();
    let player = go(waitedFor(), middleOf(shaft), 6);
    for (let pictures = 0; pictures < 120 && run.movedOf('lift') < 1; pictures++) {
      moveCarriers(dressed, player, picture);
      for (let own = 0; own < picture; own += TICK) player = tick(level, player, STAND_STILL);
      expect(player.y).toBeCloseTo(run.part('lift').at.y + run.movedOf('lift') * run.part('lift').reach!, 3);
    }
    expect(player.y).toBeCloseTo((well.to - 1) * 2, 2);
  });

  it('is heard as it goes: its rope, and once as it comes to its end', () => {
    const { shaft } = placeOf();
    let player = go(waitedFor(), middleOf(shaft), 6);
    const hears = createMachineEars([run]);
    const heard: string[] = [];
    player = go(player, undefined, 25, () => { heard.push(...hears().map(({ name }) => name)); });
    expect([heard.filter((name) => name === 'rope creaks').length, heard.filter((name) => name === 'put down').length, heard.at(-1)]).toEqual([7, 1, 'put down']);
  });

  it('is seen from one place beside its way, that sees whoever rides for most of it, and from behind them before and after', () => {
    const { at, rises } = carrier;
    const stand = standBeside(level, carrier)!;
    // Out past the cage, and with nothing between it and the rider's shoulders for five of seven heights at least.
    expect(Math.hypot(stand.x - at.x, stand.z - at.z)).toBeGreaterThan(1.4);
    const seen = [0, 1, 2, 3, 4, 5, 6].filter((k) => {
      const [dx, dy, dz] = [at.x - stand.x, at.y + (rises * k) / 6 + 0.55 - stand.y, at.z - stand.z];
      const far = Math.hypot(dx, dy, dz);
      return !level.cast!(stand.x, stand.y, stand.z, dx / far, dy / far, dz / far, far);
    });
    expect(seen.length).toBeGreaterThanOrEqual(5);

    const shot = createRideShot(level, [carrier]);
    const behind = (player: Player) => ({ x: player.x, y: player.y + 1, z: player.z + 0.5, yaw: 0, pitch: 0, distance: 0.7, isFirstPerson: false, body: 0.2 });
    let player = go(waitedFor(), middleOf(placeOf().shaft), 6);
    expect(shot.view(behind(player), player, TICK)).toEqual(behind(player));
    let most = 0;
    let last = shot.view(behind(player), player, 0);
    player = go(player, undefined, 25, (now) => {
      const view = shot.view(behind(now), now, TICK);
      // It never jumps: less than 0.22 m from one picture to the next.
      expect(Math.hypot(view.x - last.x, view.y - last.y, view.z - last.z)).toBeLessThan(0.11);
      last = view;
      if (Math.hypot(view.x - stand.x, view.y - stand.y, view.z - stand.z) < 1e-6) {
        most++;
        // It looks at them: a step along its look is a step nearer.
        const [ahead, up] = [Math.cos(view.pitch), Math.sin(view.pitch)];
        const to = [now.x - view.x, now.y + 0.55 - view.y, now.z - view.z];
        expect((-Math.sin(view.yaw) * ahead * to[0] + up * to[1] - Math.cos(view.yaw) * ahead * to[2]) / Math.hypot(...to)).toBeCloseTo(1, 6);
        expect(view.body).toBe(1);
      }
    });
    // At rest again for longer than it takes to come back.
    expect(most).toBeGreaterThan(200);
    expect(shot.view(behind(player), player, TICK)).toEqual(behind(player));
  });

  it('has the star clock at its head: on a wall with nothing else on it, going, and its bells hide a noise made near them', () => {
    const { well } = placeOf();
    const clock = dressed.machines.find(({ name }) => name === 'star clock')!;
    expect(machineRefusals(clock)).toEqual([]);
    const own = startMachine(clock);
    const tend = MAKERS.find(({ name }) => name === 'star clock')!.tends!(own);
    // Not the one that all the castle hears, which the scenes past the guards and the toll go by.
    expect(clockAmong([run, own])).toBeUndefined();
    expect(['pendulum', 'hands', 'second wheel'].map((id) => own.stateOf(id))).toEqual(['going', 'going', 'going']);
    // Each wheel turns the other way from the last, as fast as their teeth ask.
    const [great, second, crown] = ['great wheel', 'second wheel', 'crown wheel'].map((id) => own.part(id));
    expect(great.rate * teethOf(great.size) + second.rate * teethOf(second.size)).toBeCloseTo(0, 9);
    expect(second.rate * teethOf(second.size) + crown.rate * teethOf(crown.size)).toBeCloseTo(0, 9);
    expect(Math.hypot(second.at.x - great.at.x, second.at.z - great.at.z)).toBeCloseTo(great.size + second.size, 6);

    const { at, size } = own.part('hands');
    const [low, high] = [(well.to - 1) * 2, well.to * 2];
    expect([at.y - size > low, at.y + size < high]).toEqual([true, true]);
    const isHere = ({ room }: { room: string | null }) => room === own.part('hands').room;
    // What hangs on the other side of that wall is in another room.
    for (const { at: [x, y, z] } of [...dressed.lamps.filter(isHere), ...dressed.furnishings.pieces.filter(isHere), ...dressed.doors.pieces]) if (z > low && z < high) expect(Math.hypot(x - at.x, -y - at.z)).toBeGreaterThan(0.6);

    hastenTo(own, 3);
    expect(untilItStrikes(own)).toBeCloseTo(3, 1);
    const { at: bell } = own.part(CLOCK_BELLS.quarters[0]);
    const [near, far] = [4, 6].map((away) => ({ ...bell, x: bell.x + away }));
    expect(carriesUnder([own], near)).toBe(1);
    for (let t = 0; t < 3.5; t += 0.1) { own.tick(0.1); tend(0.1); }
    expect(own.rungAgo(CLOCK_BELLS.quarters[0])).toBeLessThan(1);
    expect(own.movedOf(CLOCK_BELLS.quarters[0])).not.toBe(0);
    // 8 m from it, and 12.
    expect([carriesUnder([own], near), carriesUnder([own], far)]).toEqual([COVER.carries, 1]);
  });

  it('has that clock on another wall, or none, where a torch hangs on the best of them', () => {
    const at = (lamps: DressedCastle['lamps']) => starWallOf({ storeys: dressed.storeys, hasWindow: () => false, made: { ...dressed, lamps } } as unknown as Parameters<typeof starWallOf>[0]);
    const { room, middle: [x, y], foot } = at([])!;
    const other = at([{ ...dressed.lamps[0], room, at: [x, y, foot + 0.9] }]);
    expect(other?.middle).not.toEqual([x, y]);
  });

  it('meets no stone on its way, and nor does its weight', () => {
    const solid = createMeshLevel(castleSolids(dressed));
    const { at, half, rises, along: [ax, az] } = carrier;
    const weight = run.part('weight');
    // All round its edge, for stone is known by its faces: a point well inside a pier would be near none.
    // The deck's sill comes all but up to it, on the side that one gets out by.
    const edge = Array.from({ length: 25 }, (_, k) => (k / 12 - 1) * half).flatMap((t) => [[half, t], [-half, t], [t, half], [t, -half]]);
    for (let up = 0.1; up < rises - 0.2; up += 0.25) {
      const met = edge.filter(([u, v]) => solid.nearest(at.x + u * ax - v * az, at.z + u * az + v * ax, at.y + up, at.y + up + 0.2, u === half ? 0.005 : 0.03));
      expect(met, `${up.toFixed(2)} up`).toEqual([]);
      expect(solid.nearest(weight.at.x, weight.at.z, at.y + up, at.y + up + 0.2, weight.size), `the weight, ${up.toFixed(2)} up`).toBeUndefined();
    }
  });
});

describe('a castle that does not ask for it', () => {
  let dressed: DressedCastle;
  firstCastleInHooks({ what: 'a stairwell and no machine', id: 'owlscar', wish: { machine: 'none' }, has: ({ plan }) => (plan.stairwells.length ? dressCastle(plan) : undefined) }, (found) => { dressed = found; });
  it('has none, and its stairwell has its chandelier', () => {
    expect([askedMachines(dressed), carriersIn(dressed), liftPlaceOf(dressed.storeys.plan)]).toEqual([[], [], undefined]);
    const well = dressed.storeys.plan.rooms.find(({ kind }) => kind === 'stairwell')!;
    expect(dressed.lamps.filter(({ room, kind }) => room === well.id && kind === 'Chandelier')).toHaveLength(1);
  });
});
