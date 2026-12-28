import { beforeAll, describe, expect, it } from 'vitest';
import { dealLoot, prizeOf } from '../src/heist/loot';
import { castleSolids, DEMO_RECIPE, firstHeistPlan, firstPlan, planFor } from '../src/castle/createCastle';
import { walksOf } from '../src/castle/askedRooms';
import { settle } from '../src/castle/wish';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { createFloorPlan } from '../src/floorplan/createFloorPlan';
import { buildNavGraph, clearJoins, reachable, type NavGraph } from '../src/guards/navigation';
import { CREW_NAMES, type HeistStop } from '../src/heist/ask';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer, type ToldPlan } from '../src/heist/fromAnswer';
import { HEIST, ROUNDS } from '../src/heist/measures';
import type { PlanRoute } from '../src/heist/plan';
import { gatePlace } from '../src/heist/route';
import { roomsOf } from '../src/heist/stages';
import { linesAlong } from '../src/heist/guide';
import { kindOf } from '../src/heist/beats';
import { marksOf, nameRooms } from '../src/heist/places';
import { leavingBeats } from '../src/heist/rounds';
import { heistRecipe, writeAsk } from '../src/heist/writeAsk';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Level } from '../src/player/level';
import { TICKS_PER_SECOND } from '../src/player/measures';
import { placePlayer, tick as step, type Player } from '../src/player/movement';
import { criticalRefusals } from '../src/recipe/criticalRoute';
import { readRecipe, type RecipeRequest, type Symmetry } from '../src/recipe/recipe';
import { flatGround } from './helpers/castleChecks';

const SEEDS = Array.from({ length: 300 }, (_, i) => i);

describe('a heist written before its castle', () => {
  it('has three rounds of two or three beats, the first of them the fox’s and the last the crown, dealt round all four', () => {
    for (const seed of SEEDS) {
      const { stops } = writeAsk(seed);
      const beats = stops.filter(({ wayIn }) => !wayIn);
      const counts = [1, 2, 3].map((round) => beats.filter((stop) => stop.round === round).length);
      expect(counts.every((count) => count === 2 || count === 3), `${seed}: ${counts}`).toBe(true);
      expect(beats.map(({ round }) => round)).toEqual(beats.map(({ round }) => round).sort());
      expect([beats[0].who, beats.at(-1)!.purpose, beats.at(-1)!.thing]).toEqual(['fox', 'crown room', 'Crown']);
      // Whoever's turn it is has to wait for all the others before the next: the picture cuts at every beat.
      beats.forEach(({ who }, i) => { if (i >= 4) expect(who).toBe(beats[i - 4].who); });
      expect(new Set(beats.slice(0, 4).map(({ who }) => who)).size).toBe(4);
    }
  });

  it('gives each of the crew a way in of their own, before any beat', () => {
    expect(writeAsk(1).stops.slice(0, 4).map(({ who, wayIn, round }) => [who, wayIn, round])).toEqual([
      ['fox', 'by a window', undefined], ['mouse', 'in a chest', undefined], ['bat', 'from above', undefined], ['dachshund', 'underneath', undefined],
    ]);
  });

  it('goes deeper each round, and nobody goes back towards the outside', () => {
    const LEVEL = { ground: 0, low: 1, high: 2, top: 3 };
    for (const seed of SEEDS) {
      const { stops } = writeAsk(seed);
      for (const who of CREW_NAMES) {
        const own = stops.filter((stop) => stop.who === who).map(({ where }) => LEVEL[where.height]);
        expect(own, `${seed} ${who}`).toEqual([...own].sort());
      }
    }
  });

  it('asks for no room twice, and only for what a castle can read', () => {
    for (const seed of SEEDS) {
      const ask = writeAsk(seed);
      expect(criticalRefusals(ask)).toEqual([]);
      const named = ask.stops.filter(({ wayIn, purpose }) => !wayIn && purpose !== 'way').map(({ purpose }) => purpose);
      expect(new Set(named).size).toBe(named.length);
    }
  });

  it('has as many rounds as it is asked for, the crown last', () => {
    for (const rounds of [1, 2]) for (const seed of SEEDS) {
      const beats = writeAsk(seed, { crew: 2, rounds }).stops.filter(({ wayIn }) => !wayIn);
      expect([...new Set(beats.map(({ round }) => round))]).toEqual([1, 2].slice(0, rounds));
      expect(beats.filter(({ purpose }) => purpose === 'crown room')).toEqual([beats.at(-1)]);
    }
  });

  it('puts something to take in every round', () => {
    const empty = (rounds: number) => SEEDS.flatMap((seed) => [1, 2, 3, 4].flatMap((crew) => {
      const { stops } = writeAsk(seed, { crew, rounds });
      return Array.from({ length: rounds }, (_, i) => stops.filter(({ round }) => round === i + 1)).filter((own) => !own.some(({ thing }) => thing));
    }));
    expect(empty(1)).toEqual([]);
    expect(empty(2)).toEqual([]);
    expect(SEEDS.flatMap((seed) => [1, 2, 3, 4].flatMap((crew) => [1, 2, 3].filter((round) => !writeAsk(seed, { crew, rounds: 3, loot: 'everyRound' }).stops.some((stop) => stop.round === round && stop.thing))))).toEqual([]);
    // With all three, a round of rooms that can have nothing is left as it was, for the castles built round them to stay the same.
    for (const round of empty(3)) expect(round.map(({ purpose }) => purpose).sort()).toEqual(['guard room', 'stables']);
  });

  it('is the same for the same seed, and another for another', () => {
    expect(writeAsk(5)).toEqual(writeAsk(5));
    expect(new Set(SEEDS.slice(0, 50).map((seed) => JSON.stringify(writeAsk(seed)))).size).toBe(50);
  });

  it('has no more of the crew than the castle has paths to its top room', () => {
    const who = (paths: number) => new Set((heistRecipe({ ...DEMO_RECIPE, pathsToTopRoom: paths }, 3).criticalRoute!.stops).map((stop) => stop.who));
    expect([1, 2, 4, 6].map((paths) => who(paths).size)).toEqual([1, 2, 4, 4]);
    expect([...who(1)]).toEqual(['fox']);
  });

  it('leaves a castle with any symmetry its outline, and all else that was asked for', () => {
    for (const symmetry of ['mirror', 'axisMirror', 'halfTurn', 'quarterTurn', 'twoMirrors', 'fourMirrors'] as Symmetry[]) {
      const recipe = heistRecipe({ ...DEMO_RECIPE, symmetry }, 3);
      expect(readRecipe(recipe).ok).toBe(true);
      expect(recipe).toEqual({ ...DEMO_RECIPE, symmetry, symmetryDegree: 'outline', criticalRoute: recipe.criticalRoute });
    }
    expect(heistRecipe(DEMO_RECIPE, 3)).toEqual({ ...DEMO_RECIPE, criticalRoute: dealLoot(writeAsk(3), 'mixed', 3) });
  });

  it('gives up great towers inside two rings of walls, and great arches too over a river, but no more', () => {
    const grand = (recipe: RecipeRequest) => { const { greatTowers, greatArches, magic } = heistRecipe({ ...DEMO_RECIPE, magic: 2, ...recipe }, 3); return [greatTowers, greatArches, magic]; };
    expect(grand({ curtainWall: 'concentric' })).toEqual([0, 2, 2]);
    expect(grand({ siteKind: 'river' })).toEqual([0, 0, 2]);
    // Magic has nothing left to hold up without the stairwell.
    expect(grand({ siteKind: 'river', stairwells: 0 })).toEqual([0, 0, 0]);
    expect(grand({ curtainWall: 'octagonal' })).toEqual([2, 2, 2]);
  });
});

describe('a castle for a heist', () => {
  // Each of these gave one beat of seven or eight while its great towers, or its great arches, had the space.
  it.each([1, 32, 34])('has most of its beats, whatever the page rolls: castle %i', (seed) => {
    const plan = firstPlan((own) => heistRecipe(settle({}, seed), own), seed);
    expect(plan.seed).toBe(seed);
    const beats = plan.critical!.stops.filter(({ asked }) => !asked.wayIn);
    expect(beats.filter(({ given }) => given).length).toBeGreaterThan(beats.length / 2);
  });

  // The smallest there is; and one whose bat comes in to a room that cannot be walked to.
  describe.each([[12, { floors: 2, pathsToTopRoom: 1, otherDestinationRooms: 1 }], [88, { floors: 2, pathsToTopRoom: 3, otherDestinationRooms: 5 }]] as [number, RecipeRequest][])('however small: castle %i', (seed, recipe) => {
    let dressed: DressedCastle;
    let level: Level;
    let graph: NavGraph;
    beforeAll(() => { dressed = dressCastle(firstHeistPlan(recipe, seed)); });
    beforeAll(() => { level = createMeshLevel([flatGround(dressed.storeys), ...castleSolids(dressed)]); });
    beforeAll(() => {
      graph = buildNavGraph(dressed.storeys);
      while (!clearJoins(graph, level)(1000));
    });

    it('has somewhere for each of the crew to start and something to take', () => {
      const { plan } = planFromAnswer(dressed, graph, level)!;
      expect(plan.crew).toEqual(CREW_NAMES.slice(0, recipe.pathsToTopRoom));
      expect(plan.beats.at(-1)!.item?.kind).toBe(prizeOf(dressed.storeys.plan));
      expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
    });
  });

  // Each makes a castle or two, so each has its own time.
  it('is another than the seed’s own', () => expect(planFor(DEMO_RECIPE, 3, true).plan.critical).toBeDefined());

  it('leaves the seed’s own as it was', () => {
    const own = planFor(DEMO_RECIPE, 3).plan;
    expect([own.critical, own.recipe.criticalRoute]).toEqual([undefined, null]);
    expect(own).toEqual(createFloorPlan(DEMO_RECIPE, 3));
  });

  it('is the same again for the seed it says it has', () => {
    // Seed 102, with four mirrors, has space for only two of its nine beats, so the next seed's is made.
    const recipe: RecipeRequest = { ...DEMO_RECIPE, symmetry: 'fourMirrors', magic: 2 };
    const plan = firstHeistPlan(recipe, 102);
    expect(plan.seed).toBeGreaterThan(102);
    const beats = plan.critical!.stops.filter(({ asked }) => !asked.wayIn);
    expect(beats.filter(({ given }) => given).length).toBeGreaterThanOrEqual(beats.length / 2);
    expect(firstHeistPlan(recipe, plan.seed)).toEqual(plan);
  });
});

/** The demo's castles, and one with an open stairwell on two of the ways, whose rooms the dressing makes one. */
const CASTLES: [string, RecipeRequest, number][] = [
  ['of the demo', DEMO_RECIPE, 3], ['whose furniture stood in the fox’s way', DEMO_RECIPE, 9],
  ['with a symmetric outline', { ...DEMO_RECIPE, symmetry: 'quarterTurn', magic: 2 }, 13],
  ['where two ways pass an open stairwell', { ...DEMO_RECIPE, pathsToTopRoom: 5 }, 18],
];

function walkTo(level: Level, player: Player, x: number, z: number, near: number, name: string): { player: Player; ticks: number } {
  let ticks = 0;
  while (Math.hypot(x - player.x, z - player.z) > near) {
    if (++ticks > 60 * 60) throw new Error(`stuck at ${player.x.toFixed(2)}, ${player.y.toFixed(2)}, ${player.z.toFixed(2)} on the way to ${name}`);
    player = step(level, { ...player, yaw: Math.atan2(player.x - x, player.z - z) }, { right: 0, forward: 1, fast: false });
  }
  return { player, ticks };
}

describe.each(CASTLES)('the heist in a castle %s', (_, recipe, seed) => {
  let [dressed, graph, level, told] = [] as unknown as [DressedCastle, NavGraph, Level, ToldPlan];
  beforeAll(() => {
    dressed = dressCastle(firstHeistPlan(recipe, seed));
    level = createMeshLevel([flatGround(dressed.storeys), ...castleSolids(dressed)]);
    graph = buildNavGraph(dressed.storeys);
    while (!clearJoins(graph, level)(1000));
    told = planFromAnswer(dressed, graph, level)!;
  }, 60_000);

  it('passes every check, with the great prize last', () => {
    expect(checkPlan(told.plan, dressed, graph, level)).toEqual([]);
    expect(told.plan.beats.at(-1)!.item?.kind).toBe(prizeOf(dressed.storeys.plan));
    expect(new Set(told.plan.beats.map(({ round }) => round))).toEqual(new Set([1, 2, 3]));
  });

  it('goes only through rooms that the dressed castle has', () => {
    const { critical, rooms } = dressed.storeys.plan;
    const known = new Set(rooms.map(({ id }) => id));
    const named = [...critical!.ways.flatMap((way) => (way.given ? way.rooms : [])), ...critical!.waysOut.flatMap((one) => one.rooms), ...critical!.forks.flatMap(({ room, take, not }) => [room, take.room, ...not.map((one) => one.room)])];
    expect(named.filter((id) => !known.has(id))).toEqual([]);
  });

  it('has a beat for each stop the castle gave, in its room, by its owner, or says why not', () => {
    const { stops } = dressed.storeys.plan.critical!;
    const asked = stops.filter((one) => !one.asked.wayIn);
    expect(told.plan.beats.length + told.dropped.length).toBe(asked.length);
    const expected = asked.flatMap((one) => (one.given ? [`${(one.asked as HeistStop).who} ${one.asked.round} ${one.room}`] : []));
    const played = told.plan.beats.map(({ who, round, where }) => `${who} ${round} ${where.room}`);
    expect(expected.filter((one) => played.includes(one))).toEqual(played);
    expect(expected.length - played.length).toBeLessThanOrEqual(told.dropped.length);
  });

  it('starts each of the crew inside, in the room of their way in, and the fox behind the open window facing in', () => {
    const { critical, rooms } = dressed.storeys.plan;
    const { starts, crew } = told.plan;
    expect(starts!.map(({ who }) => who)).toEqual(crew);
    for (const { who, where } of starts!) {
      const one = critical!.stops.find(({ asked }) => asked.who === who && asked.wayIn)!;
      if (who === 'fox') expect(where).toEqual({ room: dressed.climbTo!.room, floor: dressed.climbTo!.floor });
      else if (one.given) expect(where.room).toBe(one.room);
      else expect(where.floor).toBe(1);
    }
    const fox = starts![0];
    expect(fox.by).toBe('by a window');
    expect(rooms.find(({ id }) => id === fox.where.room)!.floor).toBeGreaterThan(3);
    // Forward is (-sin yaw, -cos yaw) in the drawing: from the open air outside, to where the fox stands.
    const [x, y] = dressed.storeys.cells.get(dressed.climbTo!.way[0].cell)!.centre;
    const [dx, dz] = [fox.at.x - x, fox.at.z + y];
    expect((-Math.sin(fox.yaw) * dx - Math.cos(fox.yaw) * dz) / Math.hypot(dx, dz)).toBeCloseTo(1);
  });

  it('keeps every room that was asked for in reach, whatever stands in the rooms between', () => {
    const inside = reachable(graph, gatePlace(graph, dressed.plan.gate));
    for (const one of dressed.storeys.plan.critical!.stops) if (one.given) expect(graph.room.some((room, id) => room === one.room && inside.has(id)), one.asked.id).toBe(true);
  });

  /** Walks along a way of the graph as the player does, and says how many seconds it took. */
  function follow({ path, stretches = [] }: PlanRoute, name: string, last: readonly { x: number; y: number }[] = []): number {
    const [first] = path;
    const high = Number.isNaN(graph.height[first]) ? (graph.floor[first] - 1) * 2 : graph.height[first];
    let player = placePlayer(graph.x[first], high + 0.05, -graph.y[first], 0);
    let ticks = 0;
    const go = (x: number, z: number, near: number) => {
      const done = walkTo(level, player, x, z, near, name);
      player = done.player;
      ticks += done.ticks;
    };
    path.forEach((id, i) => {
      // Along a passage one goes by its own minigame, and is put down at its other end.
      const by = stretches.find(({ passage, from, to }) => passage !== undefined && i > from && i <= to);
      if (by && i === by.to) player = placePlayer(graph.x[id], graph.height[id] + 0.05, -graph.y[id], 0);
      if (!by) go(graph.x[id], -graph.y[id], 0.15);
    });
    // Round a table if need be, to where the thing is in reach.
    for (const { x, y } of last) go(x, -y, 0.06);
    return ticks / TICKS_PER_SECOND;
  }

  it('can be played by one who never runs, each beat within its target', () => {
    for (const { route, target, item, who, where } of told.plan.beats) expect(follow(route, `${who} to ${where.room}`, item?.stand && [...item.bends ?? [], item.stand]), `${who} to ${where.room}`).toBeLessThanOrEqual(target);
  });

  it('can be left after every round, by each of the crew', () => {
    const { waysOut, crew } = told.plan;
    expect(waysOut!.map(({ who, round }) => `${who} ${round}`)).toEqual([1, 2, 3].flatMap((round) => crew.map((who) => `${who} ${round}`)));
    const gate = gatePlace(graph, dressed.plan.gate);
    for (const { who, by, round, route } of waysOut!) {
      follow(route, `${who} out after round ${round}`);
      if (by === 'gate') expect(route.path.at(-1)).toBe(gate);
      else expect(told.plan.starts!.map(({ node }) => node)).toContain(route.path.at(-1));
    }
  });

  it('can be left after any round by each of the crew once, the one played first, each by a way that can be walked', () => {
    const guide = { graph, storeys: dressed.storeys, names: nameRooms(dressed), marks: marksOf(dressed) };
    let ways = 0;
    for (const round of [1, 2, 3]) {
      const last = told.plan.beats.filter((one) => one.round === round).at(-1)!;
      const outs = leavingBeats(told.plan, round, last.who, guide, 23);
      // Each who has left their way out; one who stands at it still is out with no beat.
      const moved = (who: string) => told.plan.waysOut!.filter((one) => one.who === who && one.round <= round).at(-1)!.route.length >= 1;
      expect(outs.map(({ who }) => who)).toEqual([...new Set([last.who, ...told.plan.crew])].filter(moved));
      // None at all where what they came for was in the room of the very window: then they are out at once.
      ways += outs.length;
      for (const out of outs) {
        expect(out.kind).toBe('out');
        expect(out.round).toBe(round + 1);
        expect(kindOf('out').isDone(out, { room: out.where.room, hasItem: false })).toBe(true);
        expect(follow(out.route, `${out.who} out after round ${round}`), `${out.who} out after round ${round}`).toBeLessThanOrEqual(out.target);
      }
    }
    expect(ways).toBeGreaterThan(0);
  });

  it('is left, blown before anyone has gone anywhere, by each from where they started: none who came in the way they leave', () => {
    const guide = { graph, storeys: dressed.storeys, names: nameRooms(dressed), marks: marksOf(dressed) };
    const from = new Map(told.plan.starts!.map(({ who, node }) => [who, node]));
    const outs = leavingBeats(told.plan, 1, 'fox', guide, 23, from);
    for (const out of outs) {
      expect(out.route.path[0], out.who).toBe(from.get(out.who));
      expect(out.route.length, out.who).toBeGreaterThanOrEqual(1);
    }
    const stays = told.plan.waysOut!.filter(({ round, who, route }) => round === 1 && route.path.at(-1) === from.get(who));
    for (const { who } of stays) expect(outs.map((out) => out.who)).not.toContain(who);
  });

  it('allows less for the same kind of beat in a later round, but never less than the walk takes', () => {
    for (const { target, route, kind, round } of told.plan.beats) expect(target).toBe(Math.round(route.length / HEIST.pace + HEIST.allowance[kind] * ROUNDS[round! - 1].allowance));
  });

  it('has the dressing keep clear every way that the castle gave', () => {
    const { critical, routes } = dressed.storeys.plan;
    const walked = walksOf(dressed.storeys.plan).slice(routes.length).map((walk) => walk.map(({ floor, cell }) => {
      const here = dressed.storeys.at(floor, cell);
      return typeof here === 'object' ? here.id : '';
    }));
    // From the one stop to the other, through its rooms alone.
    for (const way of critical!.ways) {
      if (!way.given || way.rooms.length < 2) continue;
      expect(walked.some((rooms) => rooms[0] === way.rooms[0] && rooms.at(-1) === way.rooms.at(-1) && rooms.every((room) => way.rooms.includes(room))), `${way.asked.from} to ${way.asked.to}`).toBe(true);
    }
  });

  // An instrument, as the coordinator asked: a walker who follows the lines, coming into each room the way it walks,
  // guesses wherever a line does not pick out one way out (guide.ts).
  it('lets a walker who follows the lines never guess', () => {
    const names = nameRooms(dressed);
    const lines = told.plan.beats.flatMap((beat) => linesAlong({ graph, storeys: dressed.storeys, names }, beat.route, kindOf(beat.kind).act(names.get(beat.where.room)!, beat.item)));
    console.log(`guesses in ${told.plan.beats.length} beats: ${lines.filter(({ isOne }) => !isOne).length} of ${lines.length} lines; rooms passed: ${told.plan.beats.reduce((sum, { route }) => sum + roomsOf(graph, route).length - 1, 0)}`);
    expect(lines.length).toBeGreaterThan(told.plan.beats.length);
    expect(lines.filter(({ isOne }) => !isOne)).toEqual([]);
  });
});
