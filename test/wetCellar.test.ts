// The mill's water in a cellar (src/castle/wetCellar.ts, #407): it stands there while the mill goes, is seen from the head of
// the stair, keeps everybody out, and runs off slowly once Dog has shut the sluice.
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids, planFor, type OpenCastle } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { withGateWorks } from '../src/castle/machines/gateWorks';
import { millWallOf } from '../src/castle/machines/millPlace';
import { piecesOf, withPieces } from '../src/castle/pieceLevel';
import { Storeys } from '../src/castle/storeys';
import { isDry, STANDING_WATER, STANDS } from '../src/castle/wetCellar';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { setMachinesInPlay } from '../src/machines/live';
import { startMachine, type MachineRun } from '../src/machines/run';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { sluice } from '../src/minigames/sluice/onPage';
import { HAND_WHEEL, type SluicePlace } from '../src/minigames/sluice/place';
import { RUNS_OFF } from '../src/minigames/sluice/words';
import { sightFrom } from '../src/minigames/tug/place';
import type { TugRun } from '../src/minigames/tug/tug';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { firstCastleInHooks } from './helpers/firstCastle';

const WISH = { strongroom: 'none', wetCellar: 1 } as const;
const isDugInMill = (plan: FloorPlan) => millWallOf(new Storeys(plan))!.room.cells.includes(plan.wetCellar!.from);
/** The first two castles whose cellar is gone down to from the mill's own room, and the first where that is from another beside it. */
const found = { mill: [], beside: [] } as Record<'mill' | 'beside', { seed: number; plan: FloorPlan }[]>;
for (const [from, least] of [['mill', 2], ['beside', 1]] as const) {
  firstCastleInHooks({ what: `a wet cellar gone down to from ${from === 'mill' ? 'the mill' : 'a room beside the mill'}`, id: 'bearbridge', wish: WISH, least, among: 40, has: ({ plan }, seed) => (plan.wetCellar && isDugInMill(plan) === (from === 'mill') ? { seed, plan } : undefined) }, (_, __, all) => { found[from] = [...all]; });
}

describe.each([['mill', 0], ['mill', 1], ['beside', 0]] as const)('the wet cellar of a Bearbridge, gone down to from the %s: %i', (from, nth) => {
  let [plan, without, dressed, level, run] = [] as unknown as [FloorPlan, FloorPlan, DressedCastle, Level, MachineRun];
  beforeAll(() => {
    const own = found[from][nth];
    ({ plan } = own);
    without = planFor(settle({ ...castleNamed('bearbridge')!.recipe, ...WISH, wetCellar: 0 }, own.seed), own.seed, true).plan;
  }, 60_000);
  beforeAll(() => { dressed = dressCastle(plan); }, 60_000);
  beforeAll(() => {
    run = startMachine(dressed.machines.find(({ name }) => name === 'mill')!);
    setMachinesInPlay(dressed, [run]);
    level = withGateWorks(withPieces(createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -9, 0), ...castleSolids(dressed)]), piecesOf(dressed)), dressed, plan);
  }, 60_000);
  afterAll(() => setMachinesInPlay(dressed, undefined));

  /** So far down the stair from its head, in grid units, and so high. */
  const down = (far: number, y: number) => {
    const { at, to } = run.part(STANDING_WATER);
    const long = Math.hypot(at.x - to!.x, at.z - to!.z);
    return { x: to!.x + ((at.x - to!.x) / long) * far, y, z: to!.z + ((at.z - to!.z) / long) * far };
  };
  const waterline = () => run.part(STANDING_WATER).at.y + run.movedOf(STANDING_WATER) * run.part(STANDING_WATER).size;
  /** Whether a body gets by there. */
  const isShut = (far: number) => { const { x, z } = down(far, 0); const y = level.surfaceBelow(x, z, 0.4, -2.5)!; return level.nearest(x, z, y + 0.3, y + 0.8, 0.12) !== undefined; };

  it('is dug by the mill, which keeps its wall and its works, and changes nothing else over the ground', () => {
    const { stair, room } = plan.wetCellar!;
    expect(without.wetCellar).toBeUndefined();
    const own = (id: string) => plan.rooms.find((one) => one.id === id)!;
    expect([own(stair), own(room)].map(({ kind, floor, cells }) => [kind, floor, cells.length])).toEqual([['straightStair', 0, 2], ['cellar', 0, 2]]);
    const [mine, before] = [plan, without].map((one) => millWallOf(new Storeys(one))!);
    expect([mine.middle, mine.hasHoist, mine.handSides]).toEqual([before.middle, before.hasHoist, before.handSides]);
    // One room gives the stair its two cells, and every other is as it was.
    const changed = without.rooms.filter((one) => own(one.id)?.cells.join() !== one.cells.join());
    expect(changed.map((one) => one.cells.length - own(one.id).cells.length)).toEqual([2]);
    expect(plan.critical).toEqual(without.critical);
  });

  it('has nothing in it that would stand in water, and a torch over the way down', () => {
    const { stair, room } = plan.wetCellar!;
    expect(dressed.furnishings.pieces.filter((piece) => piece.room === room)).toEqual([]);
    expect(dressed.lamps.filter((lamp) => lamp.room === room)).toEqual([]);
    expect(dressed.lamps.filter((lamp) => lamp.room === stair && lamp.light[2] > STANDS.high + 0.4).length).toBeGreaterThan(0);
  });

  it('stands as high as the river while the mill goes, in sight from the stair’s head, and nobody goes down into it', () => {
    expect(waterline()).toBeCloseTo(STANDS.high);
    expect(sightFrom(level, down(0.25, 0.85))(down(2.2, STANDS.high + 0.03))).toBe(true);
    expect([isShut(0.6), isShut(1.7)]).toEqual([false, true]);
  });

  it('runs off once the sluice is shut, in ten to twenty seconds, and then one can go down; and comes in again with the river', () => {
    run.fail(HAND_WHEEL, 'shut');
    let took = 0;
    let before = waterline();
    for (; !isDry(run.movedOf(STANDING_WATER)) && took < 60; took += 0.1) {
      expect(isShut(1.7)).toBe(true);
      run.tick(0.1);
      // Never faster than a hand's breadth in half a second.
      expect(before - waterline()).toBeLessThan(0.02);
      before = waterline();
    }
    expect(took).toBeGreaterThan(10);
    expect(took).toBeLessThan(20);
    expect([1.2, 1.7, 2.4, 3].map(isShut)).toEqual([false, false, false, false]);
    run.mend(HAND_WHEEL);
    run.tick(20);
    expect([run.movedOf(STANDING_WATER), isShut(1.7)]).toEqual([1, true]);
  });

  it('is what the picture goes on to as Dog stops the mill', () => {
    const playing = sluice.begin({ dressed, level } as OpenCastle, 1, 5)!;
    const { run: tug, place } = playing as unknown as { run: TugRun; place: SluicePlace };
    expect(place.down).toBeDefined();
    let isHeld = false;
    let [told, high] = [0, 0];
    for (let t = 0; t < 90 && !playing.result; t += 1 / 60) {
      isHeld = tug.phase === 'heaves all' ? tug.through < 0.2 : tug.phase !== 'rests' || !(isHeld && tug.charge > 0.8);
      playing.tick(1 / 60, { ...NOTHING_ASKED, isHeld });
      run.tick(1 / 60);
      if (playing.says.now !== RUNS_OFF) continue;
      if (!told) high = waterline();
      told += 1 / 60;
      expect(playing.camera(1 / 60)).toMatchObject({ x: place.down!.x, z: place.down!.z });
    }
    expect(playing.leaves?.fact).toBe('mill stopped');
    // It is seen to go down by more than half a metre.
    expect(told).toBeGreaterThan(5);
    expect(high - waterline()).toBeGreaterThan(0.25);
  });
});
