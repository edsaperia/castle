// A high bridge that is let down at night, the rope that Bat leaves over it, and Fox's walk (docs/WAYS.md, *Bat's rope*).
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids } from '../src/castle/createCastle';
import { bridgeWorks, fromBehind, isTimber, LEVERS, leverSpots, overIt, POST, postsOf, ropeOver, WINCH, type DrawnBridge } from '../src/castle/drawnBridges';
import { doorFootprint } from '../src/castle/doors';
import { propsOf } from '../src/castle/features';
import { overlaps, strip } from '../src/castle/footprint';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { withGateWorks } from '../src/castle/machines/gateWorks';
import { settle } from '../src/castle/wish';
import { buildNavGraph, type NavGraph } from '../src/guards/navigation';
import { offBridges } from '../src/guards/play';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { byRope } from '../src/clatter/play';
import { withRopeKept, type BatRope } from '../src/heist/batRope';
import { withRopeWalk } from '../src/heist/games/balance';
import type { Plan } from '../src/heist/plan';
import { routeTo } from '../src/heist/route';
import { createLevers, LEVER_REACH } from '../src/machines/levers';
import { setMachinesInPlay } from '../src/machines/live';
import { machineRefusals } from '../src/machines/machine';
import { startMachine } from '../src/machines/run';
import type { Course } from '../src/minigames/balance/place';
import { fits } from '../src/play/body';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { lieOf } from '../src/ropes/ropes';
import { metres } from '../src/scale';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { planInHooks } from './helpers/castleInHooks';

/** The page's own castle: which of the campaign's have such a bridge changes with how they are laid out. */
const SEED = 22;
let dressed: DressedCastle;
let level: Level;
let graph: NavGraph;
let told: Plan;
let plan: Plan;
// A step in each hook, so that each has a hook's own time: CI took over 10 s to plan and dress it in one.
let floors: FloorPlan;
planInHooks(settle({}, SEED), SEED, true, ({ plan: own }) => { floors = own; });
beforeAll(() => { dressed = dressCastle(floors); });
beforeAll(() => { level = createMeshLevel(castleSolids(dressed)); });
beforeAll(() => { graph = buildNavGraph(dressed.storeys); });
beforeAll(() => { told = planFromAnswer(dressed, graph, level)!.plan; });
beforeAll(() => { plan = withRopeWalk(told, dressed, graph); });
const nodesOver = (bridge: DrawnBridge) => new Set(graph.cell.flatMap((cell, id) => (graph.kind[id] === 'cell' && isTimber([bridge], graph.floor[id], cell ?? undefined) ? [id] : [])));
const middleOf = ({ near, far }: DrawnBridge) => [(near[0] + far[0]) / 2, (near[1] + far[1]) / 2] as const;

describe('a high bridge with a timber middle', () => {
  it('has open air under it, stone at both ends, and a way on from each', () => {
    expect(dressed.drawnBridges.length).toBeGreaterThan(0);
    for (const bridge of dressed.drawnBridges) {
      const { floor, near, far, cells, nearRoom, farRoom } = bridge;
      const { way: [wx, wy], long } = overIt(bridge);
      expect(long).toBeCloseTo(cells.length * (1 + Math.SQRT1_2), 5);
      for (const cell of cells) expect(dressed.storeys.at(floor - 1, cell) === 'solid').toBe(false);
      for (const [[x, y], on, room] of [[near, -0.4, nearRoom], [far, 0.4, farRoom]] as const) {
        const there = dressed.storeys.at(floor, dressed.storeys.cellAt(x + wx * on, y + wy * on));
        expect(typeof there === 'object' && there.id).toBe(room);
      }
    }
  });

  it('has no door leaf where the lever is on either side', () => {
    for (const bridge of dressed.drawnBridges) for (const [x, y] of postsOf(bridge)) for (const piece of dressed.doors.pieces) {
      const leaf = Math.round(piece.at[2] / 2) + 1 === bridge.floor ? doorFootprint(piece) : undefined;
      if (leaf) expect(overlaps(leaf, strip([x - 0.15, y], [x + 0.15, y], 0.15))).toBe(false);
    }
  });

  it('has nothing standing where one hangs on a lever, on either side', () => {
    for (const { room, own } of dressed.drawnBridges.flatMap(leverSpots)) for (const { props } of propsOf(dressed)) for (const { room: at, at: [x, y, z], block, isLoose } of props.pieces) {
      const floor = dressed.plan.rooms.find(({ id }) => id === room)!.floor;
      if (at !== room || Math.abs(z - (floor - 1) * 2) > 0.5 || (!block && !isLoose)) continue;
      expect(overlaps(own, strip([x - 0.1, y], [x + 0.1, y], 0.1)), `${room}: ${x}, ${y}`).toBe(false);
    }
  });

  it('has each lever aside from every way on, where the way turns too', () => {
    let turns = 0;
    for (const bridge of dressed.drawnBridges) postsOf(bridge).forEach(([x, y], i) => {
      const [edge, out] = [[bridge.near, bridge.far][i], i ? 1 : -1];
      const { way: [wx, wy] } = overIt(bridge);
      const beyond = dressed.storeys.cellAt(edge[0] + wx * out * 0.4, edge[1] + wy * out * 0.4)!;
      const ways = dressed.plan.openings.filter(({ floor, between }) => floor === bridge.floor && between.includes(beyond)).map(({ edge: [a, b] }) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
      const mid = [edge[0] + wx * out * POST.past, edge[1] + wy * out * POST.past];
      const roomBy = ([px, py]: readonly number[]) => Math.min(...ways.flatMap(([ax, ay]) => [0, 0.25, 0.5, 0.75, 1].map((k) => Math.hypot(edge[0] + (ax - edge[0]) * k - px, edge[1] + (ay - edge[1]) * k - py))));
      const [here, there] = [roomBy([x, y]), roomBy([2 * mid[0] - x, 2 * mid[1] - y])];
      expect(here).toBeGreaterThan(there - 0.02);
      if (here > there + 0.02) turns++;
    });
    expect(turns).toBeGreaterThan(0);
  });

  it('is walked over when it is up, and by nobody while it is down', () => {
    const run = dressed.machines.map(startMachine);
    const gated = withGateWorks(level, dressed, dressed.plan);
    setMachinesInPlay(dressed, run);
    try {
      for (const bridge of dressed.drawnBridges) {
        const own = run.find(({ machine }) => machine.name === bridge.name)!;
        const up = (bridge.floor - 1) * 2;
        const { way: [wx, wy], long } = overIt(bridge);
        const isShut = () => Array.from({ length: Math.round(long / 0.05) }, (_, k) => [bridge.near[0] + wx * k * 0.05, bridge.near[1] + wy * k * 0.05]).some(([x, y]) => gated.nearest(x, -y, up + 0.21, up + 0.8, 0.1) !== undefined);
        const [x, y] = middleOf(bridge);
        expect(gated.surfaceBelow(x, -y, up + 0.3, up - 0.3)).toBeCloseTo(up - 0.01, 2);
        expect(isShut()).toBe(false);
        own.fail(WINCH, 'shut');
        own.tick(4);
        expect([own.movedOf('near leaf'), own.movedOf('far leaf')]).toEqual([0, 0]);
        expect(isShut()).toBe(true);
        own.mend(WINCH);
        own.tick(8);
        expect([own.movedOf('near leaf'), own.movedOf('far leaf')]).toEqual([1, 1]);
        expect(isShut()).toBe(false);
      }
    } finally { setMachinesInPlay(dressed, undefined); }
  });

  it('comes up for whoever throws a lever of it, but not for one that is stuck', () => {
    const [bridge] = dressed.drawnBridges;
    const machine = bridgeWorks(bridge, () => false);
    expect(machineRefusals(machine)).toEqual([]);
    const run = startMachine(machine);
    const levers = createLevers();
    const beside = (id: string) => { const { at } = run.part(id); return { ...at, y: (bridge.floor - 1) * 2 }; };
    expect(levers.come([run], { x: 999, y: 0, z: 0 }, true)).toBeUndefined();
    expect(run.movedOf('near leaf')).toBe(0);
    run.fail(LEVERS[0], 'jammed');
    expect(levers.come([run], beside(LEVERS[0]), true)).toBeUndefined();
    levers.come([run], beside(LEVERS[1]), true)!.throws();
    run.tick(8);
    expect(run.movedOf('far leaf')).toBe(1);
  });

  it('is no way for the guards, whether it is up or down', () => {
    const { next } = offBridges(graph, dressed.drawnBridges);
    for (const bridge of dressed.drawnBridges) for (const id of nodesOver(bridge)) {
      expect(next[id]).toEqual([]);
      expect(next.some((all) => all.includes(id))).toBe(false);
    }
  });
});

describe('Bat’s rope over it, and Fox’s walk', () => {
  it('is left by a scene of Bat’s, for a later one of Fox’s, with nobody over it between the two, and with a way round', () => {
    const { rope } = plan;
    expect(rope).toBeDefined();
    const bridge = dressed.drawnBridges.find(({ name }) => name === rope!.bridge)!;
    const over = nodesOver(bridge);
    expect([plan.beats[rope!.by].who, plan.beats[rope!.for].who]).toEqual(['bat', 'fox']);
    expect(rope!.by).toBeLessThan(rope!.for);
    expect(plan.beats.findIndex(({ route }, i) => i >= rope!.by && route.path.some((id) => over.has(id)))).toBe(rope!.for);
    const { path } = plan.beats[rope!.for].route;
    expect(routeTo(graph, path[0], [path.at(-1)!], over, true)).toBeDefined();
    expect(plan.beats[rope!.by].links?.map(({ kind, for: who, beat }) => [kind, who, beat])).toEqual([['rope', 'fox', rope!.for]]);
    expect(checkPlan(plan, dressed, graph)).toEqual(checkPlan(told, dressed, graph));
  });

  it('lies level over the gap, from stone to stone, with a floor to stand on at each end', () => {
    const { rope, beats } = plan;
    const bridge = dressed.drawnBridges.find(({ name }) => name === rope!.bridge)!;
    expect(lieOf(rope!.strung)).toBe('level');
    const { top, foot } = rope!.strung.stands!;
    expect([fits(level, top), fits(level, foot)]).toEqual([true, true]);
    const { laid, from } = beats[rope!.for].game!;
    const [stretch] = (laid as Course).stretches;
    expect([stretch.kind, stretch.strung]).toEqual(['rope', rope!.strung]);
    expect(Math.hypot(stretch.to.x - stretch.from.x, stretch.to.z - stretch.from.z)).toBeCloseTo(overIt(bridge).long + metres(2), 5);
    // Begun turned to it, from the side that Fox comes from; and the lever is on the other.
    const turned = [-Math.sin(from!.yaw), -Math.cos(from!.yaw)];
    expect((stretch.to.x - stretch.from.x) * turned[0] + (stretch.to.z - stretch.from.z) * turned[1]).toBeGreaterThan(1);
    const lever = dressed.machines.find(({ name }) => name === rope!.bridge)!.parts.find(({ id }) => id === rope!.lever)!;
    // Whoever comes off the rope has it in reach.
    expect(Math.hypot(lever.at.x - stretch.lands.x, lever.at.z - stretch.lands.z)).toBeLessThan(LEVER_REACH - 0.05);
  });

  it('has places kept clear of what can be knocked over: at either end of the rope, and by its levers', () => {
    const { rope } = plan;
    const levers = dressed.machines.find(({ name }) => name === rope!.bridge)!.parts.filter(({ kind }) => kind === 'lever');
    const { top, foot } = rope!.strung.stands!;
    expect(byRope(rope!, dressed.machines)).toEqual([top, foot, ...levers.map(({ at }) => at)]);
    expect(levers).toHaveLength(2);
  });

  it('is the same bridge from its other side', () => {
    const [bridge] = dressed.drawnBridges;
    expect(fromBehind(fromBehind(bridge))).toEqual(bridge);
    const [one, other] = [bridge, fromBehind(bridge)].map(ropeOver);
    expect(one.ends.map(({ at }) => at.x)).toEqual([...other.ends].reverse().map(({ at }) => expect.closeTo(at.x, 9)));
  });

  /** The plan with the way of one of its scenes the one that Fox has over the bridge. */
  const withFoxsWay = (at: number): Plan => ({ ...told, beats: told.beats.map((beat, i) => (i === at ? { ...beat, route: told.beats[plan.rope!.for].route } : beat)) });

  it('is up until the scene that Bat strings it in: whoever comes before that walks over it', () => {
    const { rope } = plan;
    expect(rope!.by).toBeGreaterThan(0);
    expect(withRopeWalk(withFoxsWay(0), dressed, graph).rope).toEqual(rope);
  });

  it('stays up in a plan where Bat has no scene before, or somebody else comes over it between the two', () => {
    const { rope } = plan;
    const others = { ...told, beats: told.beats.map((beat) => (beat.who === 'bat' ? { ...beat, who: 'mouse' as const } : beat)) };
    expect(withRopeWalk(others, dressed, graph)).toBe(others);
    const between = withRopeWalk(withFoxsWay(rope!.by), dressed, graph);
    expect(between.rope?.by).not.toBe(rope!.by);
  });

  it('keeps the rope that Bat comes in to string, whatever else the plan would put in before Fox', () => {
    const { rope } = plan;
    const way = { bridge: rope!.bridge, over: {}, seed: 1, node: undefined } as unknown as BatRope;
    expect(withRopeKept(told, { ...told }, way, dressed, graph)).not.toBe(told);
    const early = withFoxsWay(rope!.by);
    expect(withRopeKept(told, early, way, dressed, graph)).toBe(told);
    // With no rope of his over a bridge it is as it is told.
    expect(withRopeKept(told, early, undefined, dressed, graph)).toBe(early);
  });
});
