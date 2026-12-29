// Mouse's clockwork on the clock of Belfry Crag (src/castle/machines/clockTrain.ts, src/heist/clockwork.ts): the heist has
// her mend it before anybody goes past the guards, and nothing arrives for it or vanishes after it.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids, type OpenCastle } from '../src/castle/createCastle';
import { type DressedCastle } from '../src/castle/dressCastle';
import { putTogether, trainIn, trainOf } from '../src/castle/machines/clockTrain';
import { MAKERS } from '../src/castle/machines/makers';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { cogs as inHeist } from '../src/heist/games/cogs';
import type { HeistStop } from '../src/heist/ask';
import { nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import { withScenes } from '../src/heist/watches';
import { heistRecipe } from '../src/heist/writeAsk';
import { hastenTo } from '../src/machines/clock';
import { setMachinesInPlay } from '../src/machines/live';
import type { Part } from '../src/machines/machine';
import { startMachine, type MachineRun } from '../src/machines/run';
import { GOES } from '../src/minigames/cogs/measures';
import { cogs, type LaidCogs } from '../src/minigames/cogs/onPage';
import { isRight, turningOf } from '../src/minigames/cogs/works';
import { onBench } from '../src/minigames/bench';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { fits } from '../src/play/body';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { dressedInHooks } from './helpers/castleInHooks';

const { recipe } = castleNamed('belfry-crag')!;

describe('the heist of a castle with a clock', () => {
  it('has Mouse stop in the bell tower in the first round, before she goes to the jail, at any seed', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const stops = heistRecipe(settle(recipe, seed), seed).criticalRoute!.stops.filter(({ wayIn }) => !wayIn) as readonly HeistStop[];
      const at = stops.findIndex(({ purpose }) => purpose === 'bell tower');
      expect([stops[at].who, stops[at].round], `seed ${seed}`).toEqual(['mouse', 1]);
      expect(at, `seed ${seed}`).toBeLessThan(stops.findIndex(({ purpose }) => purpose === 'dungeon'));
    }
  });

  it('has the round it would have had anyway where there is none', () => {
    const lengths = (machine: 'clock' | 'none') => new Set(Array.from({ length: 40 }, (_, seed) => (heistRecipe(settle({ ...recipe, machine }, seed), seed).criticalRoute!.stops as readonly HeistStop[]).filter(({ round, wayIn }) => !wayIn && round === 1).length));
    expect([lengths('clock'), lengths('none')]).toEqual([new Set([3]), new Set([2, 3])]);
  });
});

describe.each([1, 2, 6, 14, 20])('Mouse’s train on the clock of Belfry Crag, seed %i', (seed) => {
  let [dressed, level, graph, plan, run, part] = [] as unknown as [DressedCastle, Level, NavGraph, Plan, MachineRun, Part];
  dressedInHooks(settle(recipe, seed), seed, true, (own) => { dressed = own; });
  beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); }, 60_000);
  beforeAll(() => {
    graph = buildNavGraph(dressed.storeys);
    while (!clearJoins(graph, level)(1000));
    plan = planFromAnswer(dressed, graph, level)!.plan;
  }, 60_000);
  beforeAll(() => { plan = withScenes(plan, dressed, level, nameRooms(dressed), graph); }, 60_000);
  beforeAll(() => {
    part = trainIn(dressed.machines)!;
    putTogether(part);
    run = startMachine(dressed.machines[0]);
    setMachinesInPlay(dressed, [run]);
  });
  const laidOf = () => plan.beats.find(({ game }) => game?.name === 'cogs')!.game!.laid as LaidCogs;

  it('is hers to mend, once, before the first scene past the guards', () => {
    const at = plan.beats.flatMap(({ game }, i) => (game?.name === 'cogs' ? [i] : []));
    expect(at).toHaveLength(1);
    expect(plan.beats[at[0]]).toMatchObject({ who: 'mouse', round: 1, game: { isRough: true, room: part.room } });
    const watches = plan.beats.flatMap(({ game }, i) => (game?.watch ? [i] : []));
    expect(watches.length).toBeGreaterThan(0);
    expect(Math.min(...watches)).toBeGreaterThan(at[0]);
  });

  it('is there and nowhere else: no bench of cogs is found in a castle with a clock', () => {
    const beat = plan.beats.find(({ who }) => who === 'mouse')!;
    expect(inHeist.place({ dressed, level }, { room: beat.where.room, round: 2, seed, beat }).next()).toEqual({ done: true, value: undefined });
  });

  it('has room for her before the plate, whose middle is under the finger in the middle of it', () => {
    const { place } = laidOf();
    expect(fits(level, place.stand)).toBe(true);
    expect([place.at.x, place.at.z]).toEqual([part.at.x, part.at.z]);
    // Out from the wall, as the frame faces.
    expect(place.away.x * Math.sin(part.yaw) + place.away.z * Math.cos(part.yaw)).toBeCloseTo(-1, 6);
    expect(onBench(place, { top: part.at.y - place.at.y, clear: 0, stands: 0, eye: { far: 0, tip: 0, beyond: 0 } }, { x: 0, y: 0 })!.x).toBeCloseTo(0, 6);
  });

  it('stands still from the heist’s start, and goes and strikes once she has mended it', () => {
    const tend = MAKERS.find(({ name }) => name === 'clock')!.tends!(run);
    const pass = (seconds: number) => { for (let t = 0; t < seconds; t += 1 / 30) { run.tick(1 / 30); tend(1 / 30); } };
    run.put('hands', 17.4);
    pass(1);
    expect(run.stateOf('hands')).toBe('going');

    const laid = laidOf();
    expect(cogs.stand!(laid, { dressed })).toBeUndefined();
    pass(6);
    expect(['pendulum', 'first wheel', part.id, 'shaft', 'hands'].map(run.stateOf)).toEqual(['going', 'going', 'broken', 'still', 'still']);
    // Stopped, it has no quarter to be put on to.
    const stopped = run.movedOf('hands');
    hastenTo(run, 14);
    expect(run.movedOf('hands')).toBe(stopped);

    const playing = cogs.beginLaid!({ dressed, level } as OpenCastle, laid)! as ReturnType<typeof import('../src/minigames/cogs/onPage').starting>;
    expect(trainOf(part).isPlayed).toBe(true);
    for (let i = 0; i < 100; i++) playing.tick(1 / 60, NOTHING_ASKED);
    // Each cog to its own peg by the help that comes to whoever does nothing.
    let rang: number | undefined;
    for (let i = 0; i < 60 * 200 && !playing.result; i++) {
      playing.tick(1 / 60, NOTHING_ASKED);
      run.tick(1 / 60);
      tend(1 / 60);
      if (rang === undefined && run.happenings.some(({ kind }) => kind === 'rings')) rang = playing.run.since;
    }
    expect(playing.result).toBeDefined();
    expect(rang).toBeGreaterThan(GOES.looks);
    expect(rang).toBeLessThan(GOES.over);
    expect(run.stateOf('hands')).toBe('going');
    playing.dispose();
    const { works, placed, isPlayed } = trainOf(part);
    expect([isPlayed, isRight(works, turningOf(works, placed))]).toEqual([false, true]);
    // The picture ends looking up from where she stands, at what it drives.
    expect(playing.camera(0).pitch).toBeGreaterThan(0.4);
  });

  it('is whole again for a heist that begins anew without it', () => {
    cogs.stand!(laidOf(), { dressed });
    expect(trainOf(part).isMissing).toBe(true);
    putTogether(part);
    expect(trainOf(part)).toMatchObject({ isMissing: false, placed: trainOf(part).works.answer });
  });
});
