// Owlscar's lift found stuck, and set going by Mouse for whoever waits at its foot (src/heist/liftLink.ts).
import { anyTurn } from './helpers/anyTurn';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { withCarriers } from '../src/castle/carriers';
import { castleSolids, type OpenCastle } from '../src/castle/createCastle';
import { type DressedCastle } from '../src/castle/dressCastle';
import { carriersIn, isDriven, LIFT_DRIVE, moveCarriers } from '../src/castle/machines/lift';
import { liftPlaceOf } from '../src/castle/machines/liftPlace';
import { putTogether, trainIn, trainOf } from '../src/castle/machines/clockTrain';
import { MAKERS } from '../src/castle/machines/makers';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import type { HeistStop } from '../src/heist/ask';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { isLiftStuck, LIFT_GOES, lineAtClock, lineAtLift, riderIn, standForHeist, withLift } from '../src/heist/liftLink';
import { everyLiftLine, LIFT_LINES, liftWords } from '../src/heist/liftWords';
import { withLinks } from '../src/heist/links';
import { marksOf, nameRooms } from '../src/heist/places';
import { isVault } from '../src/heist/vault';
import type { Beat, Plan } from '../src/heist/plan';
import { toldOf } from './helpers/told';
import { beginsAt, withScenes } from '../src/heist/watches';
import { heistRecipe } from '../src/heist/writeAsk';
import { setMachinesInPlay } from '../src/machines/live';
import { startMachine, type MachineRun } from '../src/machines/run';
import { cogs, type LaidCogs } from '../src/minigames/cogs/onPage';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { fits } from '../src/play/body';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, STAND_STILL, tick, type Player } from '../src/player/movement';
import { dressedInHooks } from './helpers/castleInHooks';

const { recipe } = castleNamed('owlscar')!;
const TICK = 1 / 60;

it('is asked for so that Dog or Fox goes up the lift’s stairwell, after another scene of that round, and never Mouse', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const { stops, places } = heistRecipe(settle(recipe, seed), seed).criticalRoute!;
    const use = places!.find(({ is }) => is === 'stairwell')!.by[0] as { who: string; to: string };
    expect(['dachshund', 'fox'], `seed ${seed}`).toContain(use.who);
    const at = stops.findIndex(({ id }) => id === use.to);
    expect((stops[at - 1] as HeistStop).round, `seed ${seed}`).toBe((stops[at] as HeistStop).round);
  }
});

it('says who rides, and has every such line to be recorded', () => {
  expect(liftWords('mouse', 'dachshund')).toBe('The mouse sets the lift going, so that our dog can ride up.');
  expect(liftWords('mouse', 'fox')).toBe('The mouse sets the lift going, so that I can ride up.');
  expect(everyLiftLine()).toEqual(expect.arrayContaining([liftWords('mouse', 'dachshund'), ...Object.values(LIFT_LINES)]));
});

describe.each([[1, 'fox'], [2, 'dachshund'], [3, 'dachshund'], [13, 'fox'], [22, 'dachshund']] as const)('the lift found stuck, Owlscar %i', (seed, rides) => {
  let [dressed, stone, level, graph, before, plan] = [] as unknown as [DressedCastle, Level, Level, NavGraph, Plan, Plan];
  let runs: MachineRun[];
  let tends: ((seconds: number) => void)[];
  dressedInHooks(settle(recipe, seed), seed, true, (own) => { dressed = own; });
  beforeAll(() => {
    stone = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
    level = withCarriers(stone, carriersIn(dressed));
  }, 60_000);
  beforeAll(() => {
    graph = buildNavGraph(dressed.storeys);
    while (!clearJoins(graph, stone)(1000));
    const told = planFromAnswer(dressed, graph, stone)!.plan;
    const guide = { graph, storeys: dressed.storeys, names: nameRooms(dressed), marks: marksOf(dressed, told.signs) };
    before = withLinks(told, guide, dressed.doors);
    plan = withLift(before, guide, dressed, stone);
  }, 60_000);
  // All the other minigames placed as well, which with a crossing has Dog's work looked for too.
  let whole: Plan;
  beforeAll(() => { whole = withScenes(plan, dressed, stone, nameRooms(dressed), graph); }, 60_000);
  const at = () => plan.beats.findIndex(({ kind }) => kind === 'mend');
  const mend = (): Beat => plan.beats[at()];
  /** The one who rides it, before and after her scene is put in. */
  const rides0 = () => plan.beats.findIndex(({ needs }) => needs.includes(LIFT_GOES)) - 1;
  const rider = () => plan.beats[rides0() + 1];
  const laid = () => mend().game!.laid as LaidCogs;

  /** As the heist begins: its machines going, and the lift as the plan has it. */
  function begin(own: Plan) {
    putTogether(trainIn(dressed.machines)!);
    runs = dressed.machines.map(startMachine);
    tends = runs.flatMap((run) => MAKERS.find(({ name }) => name === run.machine.name)?.tends?.(run) ?? []);
    setMachinesInPlay(dressed, runs);
    standForHeist(own, dressed);
    for (const { game } of own.beats) if (game?.name === 'cogs') cogs.stand!(game.laid, { dressed });
  }
  const nobody = { x: 999, y: 0, z: 999 };
  function pass(player: Player | undefined, seconds: number, to?: { x: number; z: number }): Player | undefined {
    for (let t = 0; t < seconds; t += TICK) {
      if (player && to && Math.hypot(to.x - player.x, to.z - player.z) < 0.08) break;
      for (const run of runs) run.tick(TICK);
      for (const tend of tends) tend(TICK);
      moveCarriers(dressed, player ?? nobody, TICK);
      if (player) player = tick(level, to ? { ...player, yaw: Math.atan2(player.x - to.x, player.z - to.z) } : player, to ? { right: 0, forward: 1, fast: false } : STAND_STILL);
    }
    return player;
  }
  const lift = () => carriersIn(dressed)[0].ride;
  /** Somebody at its foot, before its door. */
  function atFoot(): Player {
    const { foot, shaft, well } = liftPlaceOf(dressed.storeys.plan)!;
    const [from, to] = [shaft, foot].map((cell) => { const [x, y] = dressed.storeys.cells.get(cell)!.centre; return { x, z: -y }; });
    return placePlayer(from.x + (to.x - from.x) * 0.55, (well.from - 1) * 2 + 0.02, from.z + (to.z - from.z) * 0.55);
  }
  const inShaft = () => { const [x, y] = dressed.storeys.cells.get(liftPlaceOf(dressed.storeys.plan)!.shaft)!.centre; return { x, z: -y }; };

  it('has a scene of Mouse’s to set it going, before the one who goes up its stairwell, and tells what for', () => {
    expect(plan.beats).toHaveLength(before.beats.length + 1);
    const [own, next] = [mend(), rider()];
    expect(at()).toBeLessThanOrEqual(rides0());
    expect([own.who, next.who, own.round]).toEqual(['mouse', rides, plan.beats[at() + 1].round]);
    expect(next.route).toEqual(before.beats[rides0()].route);
    expect([own.leaves, next.needs]).toEqual([[LIFT_GOES], expect.arrayContaining([LIFT_GOES])]);
    expect(own.links).toEqual([expect.objectContaining({ words: anyTurn((turn) => liftWords('mouse', rides, turn)), kind: 'lift', for: rides, beat: rides0() + 1 })]);
    // Owlscar's clock opens its vault too, wherever that scene comes before the vault's.
    const isVaults = plan.doors?.some(({ lock, by }) => lock === 'strongroom' && by === at());
    const { words } = toldOf(plan, at(), nameRooms(dressed), graph);
    expect(words).toMatch(rides === 'fox' ? / She sets it going, so that I can ride up in the lift\./ : / She sets it going, so that (?:the|our) dog(?: friend)? can ride up in the lift\./);
    expect(/it opens the vault\.$/.test(words)).toBe(isVaults === true);
    expect(toldOf(plan, rides0() + 1, nameRooms(dressed), graph).words).toMatch(/ rides? up in the lift/);
    // On from where she was, or where that is far, from 40 m short of its end: never a long walk after a cut. Up to the topmost landing.
    const { well } = liftPlaceOf(dressed.storeys.plan)!;
    const last = plan.beats.slice(0, at()).filter(({ who }) => who === 'mouse').at(-1);
    if (plan.beats[at() - 1].who !== 'mouse') expect(own.route.length).toBeLessThanOrEqual(20);
    else expect(own.route.path[0]).toBe(last!.route.path.at(-1));
    expect(Number.isNaN(graph.height[own.route.path[0]])).toBe(false);
    expect([graph.room[own.route.path.at(-1)!], graph.floor[own.route.path.at(-1)!]]).toEqual([own.where.room, well.to]);
    own.route.path.slice(1).forEach((id, i) => expect(graph.next[own.route.path[i]]).toContain(id));
  });

  it('leaves everything else that the plan says of a beat with that beat', () => {
    const moved = (i: number) => (i >= at() ? i + 1 : i);
    before.beats.forEach((beat, i) => {
      const own = plan.beats[moved(i)];
      expect([own.kind, own.who, own.where, own.item]).toEqual([beat.kind, beat.who, beat.where, beat.item]);
      beat.links?.forEach((link, k) => expect(own.links![k].beat).toBe(moved(link.beat)));
    });
    // But the vault's door, which the clock that she sets going opens (vault.ts).
    before.doors?.forEach((door, k) => expect([plan.doors![k].by, plan.doors![k].for]).toEqual([isVault(door) && moved(door.for) > at() ? at() : moved(door.by), moved(door.for)]));
    before.places?.forEach((place, k) => place.by.forEach((use, j) => expect(plan.places![k].by[j].beat).toBe(moved(use.beat))));
    // Her next beat goes on from the clock, by no longer a way than it had, or 40 m.
    const next = plan.beats.findIndex(({ who }, i) => i > at() && who === 'mouse');
    if (next > 0 && plan.beats[next].round === plan.beats[next - 1].round) {
      const was = before.beats[next - 1].route;
      expect(plan.beats[next].route.path.at(-1)).toBe(was.path.at(-1));
      expect(plan.beats[next].route.length).toBeLessThanOrEqual(Math.max(20, was.length) + 2);
    }
  });

  it('keeps her clockwork when the other minigames are placed, and has no bench of cogs besides', () => {
    expect(whole.beats.flatMap(({ game }, i) => (game?.name === 'cogs' ? [i] : []))).toEqual([at()]);
    expect(whole.beats[at()].game!.laid).toBe(laid());
  });

  it('has the clock’s train within reach on the deck’s wall, begun by whoever comes up to it, and not from the foot of the stairs', () => {
    const { place } = laid();
    expect(fits(stone, place.stand)).toBe(true);
    const { game } = mend();
    expect(beginsAt(game!, game!.room, place.stand)).toBe(true);
    // From the landing, where her way ends, it is a few steps, and she is told where to.
    const end = mend().route.path.at(-1)!;
    const landing = { x: graph.x[end], y: place.stand.y, z: -graph.y[end] };
    expect(Math.hypot(landing.x - place.stand.x, landing.z - place.stand.z)).toBeLessThan(2);
    const facing = Math.atan2(landing.x - place.at.x, landing.z - place.at.z);
    expect(lineAtClock(mend(), game!.room, { ...landing, yaw: facing })).toMatch(/^The star clock, .*ahead/);
    expect(lineAtClock(mend(), game!.room, { ...atFoot(), yaw: facing })).toBeUndefined();
    expect(beginsAt(game!, game!.room, { ...atFoot(), yaw: place.stand.yaw })).toBe(false);
  });

  it('meets no stone with the shafts from the clock to the lift’s wheel', () => {
    for (const { id, kind, what, at: { x, y, z }, yaw, size } of dressed.machines.find(({ name }) => name === 'star clock')!.parts) {
      if (kind !== 'shaft') continue;
      const [dx, dy, dz] = what === 'upright' ? [0, 1, 0] : [Math.sin(yaw), 0, Math.cos(yaw)];
      expect(stone.cast!(x - (dx * size) / 2, y - (dy * size) / 2, z - (dz * size) / 2, dx, dy, dz, size), id).toBeUndefined();
    }
  });

  it('stands at its head and comes to nobody, until she has mended it: then it comes down by itself, and takes whoever steps on up', () => {
    begin(plan);
    const { well } = liftPlaceOf(dressed.storeys.plan)!;
    let player = pass(atFoot(), 6)!;
    expect([lift().moved, isDriven(dressed)]).toEqual([1, false]);
    const room = mend().where.room;
    expect(lineAtLift(rider(), dressed, room, player)).toBeUndefined();

    const playing = cogs.beginLaid!({ dressed, level: stone } as OpenCastle, laid())!;
    for (let i = 0; i < 60 * 240 && !playing.result; i++) { playing.tick(TICK, NOTHING_ASKED); pass(undefined, TICK / 2); }
    expect(playing.result).toBeDefined();
    // It has begun to come, and the picture is on it.
    expect(lift().moved).toBeLessThan(0.95);
    playing.dispose();
    // Whoever stands under it as it comes has stopped it, and is told so; it comes on once they are out.
    expect(lineAtLift(rider(), dressed, room, atFoot())).toBe(LIFT_LINES.comes);
    const under = { ...atFoot(), ...inShaft() };
    pass(under, 20);
    expect([lift().moved > 0.1, lineAtLift(rider(), dressed, room, under)]).toEqual([true, LIFT_LINES.under]);
    pass(undefined, 20);
    expect([lift().moved, isDriven(dressed)]).toEqual([0, true]);

    player = atFoot();
    expect(lineAtLift(rider(), dressed, room, player)).toBe(LIFT_LINES.here);
    player = pass(player, 6, inShaft())!;
    player = pass(player, 3)!;
    expect(lineAtLift(rider(), dressed, room, player)).toBe(LIFT_LINES.rides);
    const clock = runs.find(({ machine }) => machine.name === 'star clock')!;
    expect(clock.rungAgo('small bell')).toBeGreaterThan(3);
    // Up past the guard on a landing, he is spoken of while he is near, and only then.
    const landing = player.y + 2;
    const met = { ...rider(), onStairs: { watch: { guards: [{ posts: [{ y: landing }] }] } } } as unknown as Beat;
    const said: [number, string | undefined][] = [];
    for (let t = 0; t < 25 && lift().moved < 1; t += 0.1) {
      player = pass(player, 0.1)!;
      if (lift().moved < 1) said.push([player.y - landing, lineAtLift(met, dressed, room, player)]);
    }
    expect(new Set(said.filter(([up]) => Math.abs(up) < 0.5).map(([, line]) => line))).toEqual(new Set([LIFT_LINES.past]));
    expect(new Set(said.filter(([up]) => Math.abs(up) > 0.9).map(([, line]) => line))).toEqual(new Set([LIFT_LINES.rides]));
    // The clock strikes as they come up.
    player = pass(player, 1)!;
    expect(clock.rungAgo('small bell')).toBeLessThan(1);
    expect(player.y).toBeCloseTo((well.to - 1) * 2, 2);
    // And nothing is said of it to anybody else.
    expect(lineAtLift(mend(), dressed, room, atFoot())).toBeUndefined();
  });

  it('is still stuck if she leaves it, and goes as ever in a castle whose plan has nobody to set it going', () => {
    begin(plan);
    const playing = cogs.beginLaid!({ dressed, level: stone } as OpenCastle, laid())!;
    playing.dispose();
    pass(atFoot(), 6);
    expect([lift().moved, runs.find(({ machine }) => machine.name === 'star clock')!.stateOf(LIFT_DRIVE)]).toEqual([1, 'still']);

    begin(before);
    expect([isLiftStuck(before), isLiftStuck(plan), trainOf(trainIn(dressed.machines)!).isMissing, lift().moved]).toEqual([false, true, false, 0]);
    const player = pass(pass(atFoot(), 6, inShaft())!, 25)!;
    expect([player.y > 1, lift().moved]).toEqual([true, 1]);
  });

  it('finds whoever goes up its stairwell from foot to head', () => {
    const { well } = liftPlaceOf(dressed.storeys.plan)!;
    expect(riderIn(plan, graph, mend().where.room, well)).toBe(rides0() + 1);
  });
});
